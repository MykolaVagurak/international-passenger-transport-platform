import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  QrCode,
  UserCheck,
} from 'lucide-react';
import { api } from '../api/endpoints';
import { CabinMap } from '../components/cabin/CabinMap';
import { RouteSegmentPill } from '../components/ui/RouteSegmentPill';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import {
  BoardingManifestResponse,
  CabinCell,
  DriverSeatCell,
  TripSearchResult,
} from '../types';

export const DriverBoardingPage: React.FC = () => {
  const { currentUser } = useAuth();
  const [trips, setTrips] = useState<TripSearchResult[]>([]);
  const [selectedTripId, setSelectedTripId] = useState('');
  const [stopIndex, setStopIndex] = useState<number>(0);
  const [manifest, setManifest] = useState<BoardingManifestResponse | null>(null);

  const [qrInput, setQrInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadManifest = useCallback(async (tripId: string, sIdx?: number) => {
    try {
      const res = await api.getBoardingManifest(tripId, sIdx);
      setManifest(res);
      setStopIndex(res.stopIndex);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Не вдалося завантажити посадкову відомість'
      );
    }
  }, []);

  useEffect(() => {
    if (currentUser?.role !== 'driver' && currentUser?.role !== 'dispatcher') return;
    setLoading(true);
    api
      .searchTrips({ includeAll: false })
      .then(async (res) => {
        setTrips(res.trips);
        const firstId = res.trips[0]?.trip.id;
        if (firstId) {
          setSelectedTripId(firstId);
          await loadManifest(firstId);
        }
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Помилка завантаження рейсів')
      )
      .finally(() => setLoading(false));
  }, [currentUser?.id, currentUser?.role, loadManifest]);

  const handleCheckInByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrInput.trim() || !selectedTripId) return;
    setError(null);
    setNotice(null);
    try {
      const res = await api.checkInByCode(qrInput.trim(), selectedTripId);
      setNotice(
        res.alreadyBoarded
          ? `Пасажир ${res.ticket.passengerName} (${res.ticket.bookingCode}, крісло №${res.ticket.seatNumber}) вже відмічений у салоні.`
          : `Посадку підтверджено: ${res.ticket.passengerName} (${res.ticket.bookingCode}) → Крісло №${res.ticket.seatNumber}!`
      );
      setQrInput('');
      await loadManifest(selectedTripId, stopIndex);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Помилка перевірки коду');
    }
  };

  const handleCheckInTicket = async (ticketId: string) => {
    setError(null);
    setNotice(null);
    try {
      const res = await api.checkInTicket(ticketId);
      setNotice(
        `Посадку підтверджено: ${res.ticket.passengerName} → Крісло №${res.ticket.seatNumber}`
      );
      await loadManifest(selectedTripId, stopIndex);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Помилка відмітки посадки');
    }
  };

  const handleSeatClick = (cell: DriverSeatCell | CabinCell) => {
    const dc = cell as DriverSeatCell;
    if (dc.activeTicket && dc.activeTicket.status === 'confirmed') {
      handleCheckInTicket(dc.activeTicket.id);
    }
  };

  if (currentUser?.role !== 'driver' && currentUser?.role !== 'dispatcher') {
    return (
      <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center text-sm text-amber-900">
        Перемкніться на роль <strong>«Водій»</strong> у верхньому меню для роботи з
        посадковою відомістю.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Посадка пасажирів (інтерфейс водія)
          </h1>
          <p className="text-sm text-slate-500">
            Перевірка квитків за QR-кодом / bookingCode та контроль посадки по зупинках
          </p>
        </div>
      </div>

      {/* Trip & Stop selectors + Quick QR Check-In */}
      <section className="grid grid-cols-1 gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm lg:grid-cols-12">
        <div className="lg:col-span-4">
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            Активний рейс
          </label>
          <select
            value={selectedTripId}
            onChange={(e) => {
              setSelectedTripId(e.target.value);
              loadManifest(e.target.value, 0);
            }}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium"
          >
            {trips.map((t) => (
              <option key={t.trip.id} value={t.trip.id}>
                {t.route.code}: {t.route.name} ({t.trip.busPlate})
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3">
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            Поточна зупинка
          </label>
          <select
            value={stopIndex}
            onChange={(e) => {
              const idx = Number(e.target.value);
              setStopIndex(idx);
              if (selectedTripId) loadManifest(selectedTripId, idx);
            }}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium"
          >
            {manifest?.route.stops.map((s) => (
              <option key={s.index} value={s.index}>
                [{s.index}] {s.city} ({s.country})
              </option>
            ))}
          </select>
        </div>

        <form
          onSubmit={handleCheckInByCode}
          className="flex items-end gap-2 lg:col-span-5"
        >
          <div className="flex-1">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Швидка перевірка QR / bookingCode
            </label>
            <div className="relative">
              <QrCode className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="Напр. INT-31507"
                className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 font-mono text-sm uppercase focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            className="inline-flex h-[38px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white hover:bg-indigo-700"
          >
            <UserCheck className="h-4 w-4" />
            Посадити
          </button>
        </form>
      </section>

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          {notice}
        </div>
      )}

      {loading || !manifest ? (
        <div className="h-64 animate-pulse rounded-3xl border border-slate-200 bg-white" />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Driver Cabin Map */}
          <div className="lg:col-span-5">
            <CabinMap
              rows={manifest.cabin.rows}
              cols={manifest.cabin.cols}
              cells={manifest.cabin.cells}
              mode="driver"
              cabinTheme={manifest.cabin.cabinTheme ?? manifest.trip.seatLayout.cabinTheme}
              vehicleType={manifest.trip.vehicleType}
              amenities={manifest.trip.amenities}
              seatStyle={manifest.cabin.seatStyle ?? manifest.trip.seatLayout.seatStyle}
              seatColor={manifest.cabin.seatColor ?? manifest.trip.seatLayout.seatColor}
              seatFeatures={manifest.cabin.seatFeatures ?? manifest.trip.seatLayout.seatFeatures}
              onSeatClick={handleSeatClick}
            />
          </div>

          {/* Right: Boarding & Alighting Lists */}
          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  Посадка на зупинці «{manifest.currentStop.city}» (
                  {manifest.counts.boardingNowCheckedIn}/
                  {manifest.counts.boardingNowTotal})
                </h2>
                <StatusBadge variant="boarding_here" label={manifest.currentStop.station} />
              </div>

              {manifest.boardingNow.length === 0 ? (
                <p className="text-sm text-slate-500">
                  На цій зупинці нових посадок немає.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {manifest.boardingNow.map((ticket) => (
                    <div
                      key={ticket.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 p-3.5"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-extrabold text-white">
                            {ticket.seatNumber}
                          </span>
                          <span className="text-sm font-bold text-slate-900">
                            {ticket.passengerName}
                          </span>
                          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-700">
                            {ticket.bookingCode}
                          </code>
                        </div>
                        <RouteSegmentPill
                          fromCity={ticket.fromCity}
                          toCity={ticket.toCity}
                          fromIndex={ticket.fromIndex}
                          toIndex={ticket.toIndex}
                          compact
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <StatusBadge variant={ticket.status} />
                        {ticket.status === 'confirmed' && (
                          <button
                            type="button"
                            onClick={() => handleCheckInTicket(ticket.id)}
                            className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            Відмітити посадку
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {manifest.alightingNow.length > 0 && (
              <div className="rounded-3xl border border-purple-200 bg-purple-50/40 p-5 shadow-sm">
                <h2 className="mb-3 text-sm font-bold text-purple-950">
                  Висадка на цій зупинці ({manifest.alightingNow.length})
                </h2>
                <div className="space-y-2">
                  {manifest.alightingNow.map((ticket) => (
                    <div
                      key={ticket.id}
                      className="flex items-center justify-between rounded-xl border border-purple-200 bg-white px-3.5 py-2 text-xs"
                    >
                      <span>
                        <strong>Крісло №{ticket.seatNumber}</strong> ·{' '}
                        {ticket.passengerName} ({ticket.bookingCode})
                      </span>
                      <StatusBadge variant="alighting_here" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
