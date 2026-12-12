import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Bus,
  CheckCircle2,
  Clock,
  CreditCard,
  Lock,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '../api/endpoints';
import { CabinMap } from '../components/cabin/CabinMap';
import { RouteSegmentPill } from '../components/ui/RouteSegmentPill';
import { SeatFeatureBadges } from '../components/ui/SeatFeatureBadges';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import {
  CabinCell,
  EnrichedCabinCell,
  Route,
  SeatLock,
  SeatPreference,
  Ticket,
  Trip,
  TripSeatMapResponse,
} from '../types';
import { formatCountdown, formatDateTime, formatPrice } from '../utils/format';
import {
  getSeatColorLabel,
  resolveColorHex,
  resolveEffectiveSeatDesign,
  SEAT_STYLE_META,
} from '../utils/seatCustomization';

export const TripBookingPage: React.FC = () => {
  const { tripId } = useParams<{ tripId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { currentUser } = useAuth();

  const [trip, setTrip] = useState<Trip | null>(null);
  const [route, setRoute] = useState<Route | null>(null);
  const [seatMap, setSeatMap] = useState<TripSeatMapResponse | null>(null);
  const [preference, setPreference] = useState<SeatPreference | ''>('');

  const [activeLock, setActiveLock] = useState<SeatLock | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);

  const [passengerName, setPassengerName] = useState('');
  const [passengerDocument, setPassengerDocument] = useState('FE452910');
  const [mockCardNumber, setMockCardNumber] = useState('4149 4991 •••• 8821');
  const [mockCardExpiry, setMockCardExpiry] = useState('09/28');
  const [mockCardCvv, setMockCardCvv] = useState('742');

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bookedTicket, setBookedTicket] = useState<Ticket | null>(null);

  const fromIndex = Number(searchParams.get('fromIndex') ?? 0);
  const toIndexParam = searchParams.get('toIndex');
  const toIndex =
    toIndexParam !== null
      ? Number(toIndexParam)
      : route
      ? route.stops.length - 1
      : 1;

  useEffect(() => {
    if (currentUser?.name) {
      setPassengerName(currentUser.name);
    }
  }, [currentUser?.id, currentUser?.name]);

  const fetchSeatMapAndLocks = useCallback(
    async (
      id: string,
      fIdx: number,
      tIdx: number,
      pref: SeatPreference | ''
    ) => {
      try {
        const [mapRes, locksRes] = await Promise.all([
          api.getTripSeats(id, fIdx, tIdx, pref || undefined),
          api.getMyLocks(id),
        ]);
        setSeatMap(mapRes);

        // Restore active lock matching current segment if user has one
        const matchingLock =
          locksRes.locks.find(
            (l) => l.fromIndex === fIdx && l.toIndex === tIdx
          ) ?? null;
        setActiveLock(matchingLock);
        if (matchingLock) {
          setRemainingSeconds(
            Math.max(0, Math.ceil((matchingLock.expiresAt - Date.now()) / 1000))
          );
        } else {
          setRemainingSeconds(0);
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Не вдалося завантажити карту салону'
        );
      }
    },
    []
  );

  // Initial load of trip + route
  useEffect(() => {
    if (!tripId) return;
    let mounted = true;
    setLoading(true);
    setError(null);

    api
      .getTripDetails(tripId)
      .then(async (details) => {
        if (!mounted) return;
        setTrip(details.trip);
        setRoute(details.route);

        const safeFrom = Math.max(
          0,
          Math.min(fromIndex, details.route.stops.length - 2)
        );
        const rawTo =
          toIndexParam !== null
            ? Number(toIndexParam)
            : details.route.stops.length - 1;
        const safeTo = Math.max(
          safeFrom + 1,
          Math.min(rawTo, details.route.stops.length - 1)
        );

        await fetchSeatMapAndLocks(tripId, safeFrom, safeTo, preference);
      })
      .catch((err) => {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Рейс не знайдено');
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripId, currentUser?.id]);

  // Reload seat map when segment or preference changes
  useEffect(() => {
    if (!tripId || !route || loading) return;
    if (fromIndex >= toIndex) return;
    fetchSeatMapAndLocks(tripId, fromIndex, toIndex, preference);
  }, [tripId, route, fromIndex, toIndex, preference, loading, fetchSeatMapAndLocks]);

  // Live 1-second TTL countdown timer
  useEffect(() => {
    if (!activeLock) return;

    const tick = () => {
      const secs = Math.max(
        0,
        Math.ceil((activeLock.expiresAt - Date.now()) / 1000)
      );
      setRemainingSeconds(secs);
      if (secs <= 0) {
        setActiveLock(null);
        if (tripId && route) {
          fetchSeatMapAndLocks(tripId, fromIndex, toIndex, preference);
        }
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [activeLock, tripId, route, fromIndex, toIndex, preference, fetchSeatMapAndLocks]);

  const handleSegmentChange = (newFrom: number, newTo: number) => {
    if (!route) return;
    const clampedFrom = Math.max(0, Math.min(newFrom, route.stops.length - 2));
    const clampedTo = Math.max(
      clampedFrom + 1,
      Math.min(newTo, route.stops.length - 1)
    );
    setSearchParams({
      fromIndex: String(clampedFrom),
      toIndex: String(clampedTo),
    });
    setError(null);
  };

  const lockSeat = async (seatNumber: number) => {
    if (!tripId || !route) return;
    setActionLoading(true);
    setError(null);
    try {
      // If user already holds another lock on this segment, release it first for clean 1-seat checkout UX
      if (activeLock && activeLock.seatNumber !== seatNumber) {
        await api.releaseLock(activeLock.id).catch(() => {});
      }

      const { lock } = await api.acquireLock({
        tripId,
        seatNumber,
        fromIndex,
        toIndex,
      });
      setActiveLock(lock);
      setRemainingSeconds(
        Math.max(0, Math.ceil((lock.expiresAt - Date.now()) / 1000))
      );
      await fetchSeatMapAndLocks(tripId, fromIndex, toIndex, preference);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Не вдалося заблокувати місце'
      );
      await fetchSeatMapAndLocks(tripId, fromIndex, toIndex, preference);
    } finally {
      setActionLoading(false);
    }
  };

  const handleReleaseLock = async () => {
    if (!activeLock || !tripId) return;
    setActionLoading(true);
    setError(null);
    try {
      await api.releaseLock(activeLock.id);
      setActiveLock(null);
      setRemainingSeconds(0);
      await fetchSeatMapAndLocks(tripId, fromIndex, toIndex, preference);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Не вдалося зняти блокування'
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleSeatClick = (cell: EnrichedCabinCell | CabinCell) => {
    if (cell.type !== 'seat' || cell.seatNumber === undefined) return;
    const ec = cell as EnrichedCabinCell;
    if (ec.availability === 'locked_by_me' && activeLock?.seatNumber === cell.seatNumber) {
      handleReleaseLock();
      return;
    }
    if (ec.availability === 'available') {
      lockSeat(cell.seatNumber);
    }
  };

  const handlePickBestSeat = () => {
    const top = seatMap?.recommendedSeats[0];
    if (!top) {
      setError('Немає вільних місць на обраному відрізку');
      return;
    }
    lockSeat(top.seatNumber);
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLock || !tripId) return;
    setActionLoading(true);
    setError(null);
    try {
      const { ticket } = await api.createTicket({
        lockId: activeLock.id,
        passengerName,
        passengerDocument,
      });
      setBookedTicket(ticket);
      setActiveLock(null);
      setRemainingSeconds(0);
      await fetchSeatMapAndLocks(tripId, fromIndex, toIndex, preference);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Помилка при оформленні квитка'
      );
    } finally {
      setActionLoading(false);
    }
  };

  const selectedCell = useMemo(() => {
    if (!activeLock || !seatMap) return null;
    return (
      seatMap.layout.cells.find(
        (c) => c.type === 'seat' && c.seatNumber === activeLock.seatNumber
      ) ?? null
    );
  }, [activeLock, seatMap]);

  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        Завантаження інтерактивної карти салону...
      </div>
    );
  }

  if (!trip || !route || !seatMap) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center">
        <p className="font-semibold text-rose-700">{error || 'Рейс не знайдено'}</p>
        <Link
          to="/"
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" /> До пошуку рейсів
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back + Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Назад до пошуку рейсів
        </button>
        <div className="flex items-center gap-2">
          <StatusBadge variant={trip.status} />
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs text-slate-600">
            {route.code}
          </span>
        </div>
      </div>

      {/* Trip & Dynamic Segment Selector Card */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-slate-900">{route.name}</h1>
            <div className="flex flex-wrap items-center gap-2">
              <RouteSegmentPill
                fromCity={seatMap.fromStop.city}
                toCity={seatMap.toStop.city}
                fromCountry={seatMap.fromStop.country}
                toCountry={seatMap.toStop.country}
                fromIndex={seatMap.fromIndex}
                toIndex={seatMap.toIndex}
                totalStops={route.stops.length}
                highlight
              />
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <Bus className="h-4 w-4" />
                {trip.busModel} ({trip.busPlate})
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <Clock className="h-4 w-4" />
                Відправлення рейсу: {formatDateTime(trip.departureTime)}
              </span>
            </div>
          </div>

          <div className="text-right">
            <div className="text-xs text-slate-500">Ціна обраного сегмента</div>
            <div className="text-2xl font-extrabold text-indigo-700">
              {formatPrice(seatMap.segmentPrice, seatMap.currency)}
            </div>
          </div>
        </div>

        {/* Interactive segment switcher to demonstrate multi-segment [fromIndex, toIndex) */}
        <div className="mt-4 grid grid-cols-1 gap-3 rounded-2xl bg-slate-50 p-3.5 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Зупинка посадки (fromIndex)
            </label>
            <select
              value={seatMap.fromIndex}
              onChange={(e) => {
                const nextFrom = Number(e.target.value);
                const nextTo =
                  nextFrom >= seatMap.toIndex ? nextFrom + 1 : seatMap.toIndex;
                handleSegmentChange(nextFrom, nextTo);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium focus:border-indigo-500 focus:outline-none"
            >
              {route.stops.slice(0, -1).map((stop) => (
                <option key={stop.index} value={stop.index}>
                  [{stop.index}] {stop.city} ({stop.country})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Зупинка висадки (toIndex)
            </label>
            <select
              value={seatMap.toIndex}
              onChange={(e) =>
                handleSegmentChange(seatMap.fromIndex, Number(e.target.value))
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium focus:border-indigo-500 focus:outline-none"
            >
              {route.stops
                .filter((s) => s.index > seatMap.fromIndex)
                .map((stop) => (
                  <option key={stop.index} value={stop.index}>
                    [{stop.index}] {stop.city} ({stop.country})
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Побажання для Best-Fit
            </label>
            <select
              value={preference}
              onChange={(e) =>
                setPreference(e.target.value as SeatPreference | '')
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Без обмежень (макс. ущільнення)</option>
              <option value="window">Біля вікна</option>
              <option value="aisle">Біля проходу</option>
              <option value="extraLegroom">Додатковий простір для ніг (XL)</option>
            </select>
          </div>
        </div>
      </section>

      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Booked Ticket Success Banner with QR */}
      {bookedTicket && (
        <section className="rounded-3xl border-2 border-emerald-300 bg-emerald-50/70 p-6 shadow-sm">
          <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-emerald-800">
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                <h2 className="text-lg font-bold">Квиток успішно оформлено!</h2>
              </div>
              <p className="text-sm text-emerald-900">
                Пасажир: <strong>{bookedTicket.passengerName}</strong> · Крісло{' '}
                <strong>№{bookedTicket.seatNumber}</strong> · Код посадки:{' '}
                <code className="rounded bg-white px-2 py-0.5 font-mono font-bold text-indigo-700">
                  {bookedTicket.bookingCode}
                </code>
              </p>
              <RouteSegmentPill
                fromCity={bookedTicket.fromCity}
                toCity={bookedTicket.toCity}
                fromIndex={bookedTicket.fromIndex}
                toIndex={bookedTicket.toIndex}
                compact
              />
              <div className="pt-2">
                <Link
                  to="/my-tickets"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  Перейти до «Мої квитки»
                </Link>
              </div>
            </div>

            <div className="flex flex-col items-center rounded-2xl border border-emerald-200 bg-white p-3 shadow-sm">
              <QRCodeSVG value={bookedTicket.bookingCode} size={112} level="M" />
              <span className="mt-1.5 font-mono text-xs font-bold text-slate-700">
                {bookedTicket.bookingCode}
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Main Two-Column Grid: Left = Cabin Map, Right = Best-Fit + TTL Lock + Mock Payment */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Cabin Map */}
        <div className="space-y-4 lg:col-span-6">
          {/* Quick stats strip */}
          <div className="grid grid-cols-4 gap-2 text-center">
            <MiniStat
              label="Вільні"
              value={seatMap.summary.availableCount}
              tone="text-emerald-700"
            />
            <MiniStat
              label="Зайняті"
              value={seatMap.summary.occupiedCount}
              tone="text-slate-700"
            />
            <MiniStat
              label="Блок (TTL)"
              value={seatMap.summary.lockedCount}
              tone="text-amber-700"
            />
            <MiniStat
              label="Наскрізні"
              value={seatMap.summary.preservedFullRouteSeats}
              tone="text-indigo-700"
            />
          </div>

          <CabinMap
            rows={seatMap.layout.rows}
            cols={seatMap.layout.cols}
            cells={seatMap.layout.cells}
            mode="passenger"
            cabinTheme={seatMap.layout.cabinTheme}
            vehicleType={seatMap.vehicleType}
            amenities={seatMap.amenities}
            seatStyle={seatMap.layout.seatStyle}
            seatColor={seatMap.layout.seatColor}
            seatFeatures={seatMap.layout.seatFeatures}
            selectedSeatNumber={activeLock?.seatNumber ?? null}
            onSeatClick={handleSeatClick}
          />
        </div>

        {/* Right: Best-Fit Optimizer & Checkout / 10-min TTL Lock */}
        <div className="space-y-5 lg:col-span-6">
          {/* Best-Fit Optimizer Card */}
          <section className="rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50/90 to-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500 text-white">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Оптимізатор розподілу місць (Best-Fit)
                  </h2>
                  <p className="text-xs text-slate-600">
                    Мінімізує фрагментацію та зберігає наскрізні крісла
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={actionLoading || seatMap.recommendedSeats.length === 0}
                onClick={handlePickBestSeat}
                className="rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-amber-600 disabled:opacity-50"
              >
                Підібрати оптимальне місце
              </button>
            </div>

            {seatMap.recommendedSeats.length > 0 ? (
              <div className="mt-4 space-y-2">
                {seatMap.recommendedSeats.map((rec, idx) => (
                  <div
                    key={rec.seatNumber}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200/80 bg-white px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-xs font-extrabold text-amber-800">
                          {rec.seatNumber}
                        </span>
                        <span className="text-xs font-semibold text-slate-800">
                          #{idx + 1} · Бал {rec.score}
                        </span>
                        {rec.position && (
                          <span className="text-[11px] text-slate-500">
                            ({rec.position === 'window' ? 'біля вікна' : 'біля проходу'})
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-600">
                        {rec.reasons.join(' · ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => lockSeat(rec.seatNumber)}
                      className="shrink-0 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      Обрати
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-500">
                Немає вільних місць для рекомендації на цьому відрізку.
              </p>
            )}
          </section>

          {/* Active 10-Min Lock & Mock Checkout Form */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            {!activeLock ? (
              <div className="py-8 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                  <Lock className="h-6 w-6" />
                </div>
                <h3 className="mt-3 text-base font-bold text-slate-900">
                  Оберіть крісло на карті салону
                </h3>
                <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
                  Після натискання на вільне крісло воно буде тимчасово заблоковане
                  за вами на <strong>10 хвилин (TTL)</strong> для спокійного оформлення квитка.
                </p>
              </div>
            ) : (
              <form onSubmit={handleConfirmPayment} className="space-y-4">
                {/* Live 10-min TTL countdown bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/90 px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 font-extrabold text-white">
                      {activeLock.seatNumber}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-indigo-950">
                        Крісло №{activeLock.seatNumber} заблоковано за вами
                      </div>
                      <div className="text-xs text-indigo-700">
                        {selectedCell?.position === 'window'
                          ? 'Біля вікна'
                          : 'Біля проходу'}
                        {selectedCell?.extraLegroom ? ' · XL простір для ніг' : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-mono text-sm font-bold ${
                        remainingSeconds < 120
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-white text-indigo-700 border border-indigo-200'
                      }`}
                    >
                      <Clock className="h-4 w-4" />
                      {formatCountdown(remainingSeconds)}
                    </div>
                    <button
                      type="button"
                      onClick={handleReleaseLock}
                      disabled={actionLoading}
                      title="Зняти блокування місця"
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-rose-300 hover:text-rose-600"
                    >
                      <Unlock className="h-3.5 w-3.5" />
                      Звільнити
                    </button>
                  </div>
                </div>

                {/* Selected Seat Comfort & Design Summary */}
                {selectedCell && (() => {
                  const eff = resolveEffectiveSeatDesign(selectedCell, {
                    vehicleType: seatMap.vehicleType,
                    seatStyle: seatMap.layout.seatStyle,
                    seatColor: seatMap.layout.seatColor,
                    seatFeatures: seatMap.layout.seatFeatures,
                  });
                  return (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-black/20 shadow-inner"
                            style={{ backgroundColor: resolveColorHex(eff.seatColor) }}
                          />
                          {SEAT_STYLE_META[eff.seatStyle].label} ·{' '}
                          {getSeatColorLabel(eff.seatColor)}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Опції комфорту крісла №{activeLock.seatNumber}
                        </span>
                      </div>
                      {eff.seatFeatures.length > 0 ? (
                        <SeatFeatureBadges features={eff.seatFeatures} compact />
                      ) : (
                        <p className="text-[11px] text-slate-500">
                          Стандартна комплектація крісла
                        </p>
                      )}
                    </div>
                  );
                })()}

                {/* Passenger Details */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Імʼя та прізвище пасажира *
                    </label>
                    <input
                      type="text"
                      required
                      value={passengerName}
                      onChange={(e) => setPassengerName(e.target.value)}
                      placeholder="Олена Коваленко"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Закордонний паспорт *
                    </label>
                    <input
                      type="text"
                      required
                      value={passengerDocument}
                      onChange={(e) => setPassengerDocument(e.target.value)}
                      placeholder="FE452910"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono uppercase focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Mock Payment Section */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                      <CreditCard className="h-4 w-4 text-indigo-600" />
                      Оплата квитка (Mock-шлюз)
                    </span>
                    <StatusBadge variant="info" label="Тестова оплата" />
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                    <div className="sm:col-span-6">
                      <label className="mb-1 block text-[11px] font-medium text-slate-500">
                        Номер картки
                      </label>
                      <input
                        type="text"
                        value={mockCardNumber}
                        onChange={(e) => setMockCardNumber(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[11px] font-medium text-slate-500">
                        Термін
                      </label>
                      <input
                        type="text"
                        value={mockCardExpiry}
                        onChange={(e) => setMockCardExpiry(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[11px] font-medium text-slate-500">
                        CVV
                      </label>
                      <input
                        type="password"
                        value={mockCardCvv}
                        onChange={(e) => setMockCardCvv(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* Submit */}
                <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                  <div>
                    <div className="text-xs text-slate-500">До сплати</div>
                    <div className="text-xl font-extrabold text-slate-900">
                      {formatPrice(seatMap.segmentPrice, seatMap.currency)}
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {actionLoading
                      ? 'Оформлення...'
                      : 'Оплатити та отримати QR-квиток'}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

const MiniStat: React.FC<{ label: string; value: number; tone: string }> = ({
  label,
  value,
  tone,
}) => (
  <div className="rounded-2xl border border-slate-200 bg-white px-2 py-2.5 shadow-sm">
    <div className={`text-lg font-extrabold leading-none ${tone}`}>{value}</div>
    <div className="mt-1 text-[11px] font-medium text-slate-500">{label}</div>
  </div>
);
