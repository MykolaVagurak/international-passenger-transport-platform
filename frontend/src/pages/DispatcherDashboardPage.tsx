import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  Grid3X3,
  RefreshCw,
  RotateCcw,
  Wrench,
} from 'lucide-react';
import { api } from '../api/endpoints';
import { CabinMap } from '../components/cabin/CabinMap';
import { RouteSegmentPill } from '../components/ui/RouteSegmentPill';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import {
  AnalyticsOverview,
  CabinCell,
  CancellationLog,
  EnrichedCabinCell,
  TripSeatMapResponse,
} from '../types';
import { formatDateTime, formatPrice } from '../utils/format';

export const DispatcherDashboardPage: React.FC = () => {
  const { currentUser } = useAuth();
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [cancellations, setCancellations] = useState<CancellationLog[]>([]);
  const [selectedTripId, setSelectedTripId] = useState<string>('');
  const [seatMap, setSeatMap] = useState<TripSeatMapResponse | null>(null);
  const [inspectedSeat, setInspectedSeat] = useState<EnrichedCabinCell | null>(
    null
  );
  const [disabledReason, setDisabledReason] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadDashboard = useCallback(async (preferredTripId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const [ov, cn] = await Promise.all([
        api.getAnalyticsOverview(),
        api.getCancellations(),
      ]);
      setOverview(ov);
      setCancellations(cn.cancellations);

      const targetTripId =
        preferredTripId || selectedTripId || ov.trips[0]?.tripId || '';
      if (targetTripId) {
        setSelectedTripId(targetTripId);
        const details = await api.getTripDetails(targetTripId);
        const map = await api.getTripSeats(
          targetTripId,
          0,
          details.route.stops.length - 1
        );
        setSeatMap(map);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Помилка завантаження аналітики'
      );
    } finally {
      setLoading(false);
    }
  }, [selectedTripId]);

  useEffect(() => {
    if (currentUser?.role === 'dispatcher') {
      loadDashboard();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id, currentUser?.role]);

  const handleSelectTrip = async (tripId: string) => {
    setSelectedTripId(tripId);
    setInspectedSeat(null);
    setError(null);
    try {
      const details = await api.getTripDetails(tripId);
      const map = await api.getTripSeats(
        tripId,
        0,
        details.route.stops.length - 1
      );
      setSeatMap(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося завантажити салон');
    }
  };

  const handleSeatClick = (cell: EnrichedCabinCell | CabinCell) => {
    if (cell.type !== 'seat') return;
    const ec = cell as EnrichedCabinCell;
    setInspectedSeat(ec);
    setDisabledReason(ec.disabledReason || 'Технічна несправність крісла');
    setError(null);
    setNotice(null);
  };

  const handleToggleSeatDisabled = async () => {
    if (!inspectedSeat || inspectedSeat.seatNumber === undefined || !selectedTripId)
      return;
    setError(null);
    setNotice(null);
    try {
      const nextDisabled = !inspectedSeat.disabled;
      await api.updateTripSeat(selectedTripId, inspectedSeat.seatNumber, {
        disabled: nextDisabled,
        disabledReason: nextDisabled ? disabledReason : undefined,
      });
      setNotice(
        nextDisabled
          ? `Крісло №${inspectedSeat.seatNumber} виведене з експлуатації (disabled).`
          : `Крісло №${inspectedSeat.seatNumber} повернуто у продаж.`
      );
      await loadDashboard(selectedTripId);
      setInspectedSeat(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Помилка оновлення крісла');
    }
  };

  const handleResetDemo = async () => {
    setError(null);
    setNotice(null);
    try {
      const res = await api.resetDemoData();
      setNotice(res.message);
      setInspectedSeat(null);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося скинути дані');
    }
  };

  if (currentUser?.role !== 'dispatcher') {
    return (
      <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center text-sm text-amber-900">
        Перемкніться на роль <strong>«Диспетчер / Перевізник»</strong> у верхньому меню
        для доступу до аналітики та керування салоном.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Панель перевізника / диспетчера
          </h1>
          <p className="text-sm text-slate-500">
            Моніторинг заповненості по сегментах, інспекція салону та журнал скасувань
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadDashboard(selectedTripId)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Оновити
          </button>
          <button
            type="button"
            onClick={handleResetDemo}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Скинути демо-дані
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {loading || !overview ? (
        <div className="h-48 animate-pulse rounded-3xl border border-slate-200 bg-white" />
      ) : (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <KpiCard
              label="Виручка"
              value={formatPrice(overview.totalRevenueEur, 'EUR')}
              accent="text-indigo-700"
            />
            <KpiCard
              label="Активні квитки"
              value={String(overview.activeTicketsCount)}
              accent="text-emerald-700"
            />
            <KpiCard
              label="Seat Reuse Ratio"
              value={`${overview.overallSeatReuseRatio}×`}
              accent="text-amber-700"
            />
            <KpiCard
              label="Середній Load Factor"
              value={`${overview.averageLoadFactor}%`}
              accent="text-sky-700"
            />
            <KpiCard
              label="TTL-блокування"
              value={String(overview.activeLocksCount)}
              accent="text-slate-800"
            />
          </div>

          {/* Trip selector & Cabin inspector */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Trips list & segment occupancy */}
            <section className="space-y-4 lg:col-span-6">
              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
                  <BarChart3 className="h-4 w-4 text-indigo-600" />
                  Рейси та заповненість по перегонах
                </h2>
                <div className="space-y-3">
                  {overview.trips.map((t) => {
                    const selected = t.tripId === selectedTripId;
                    return (
                      <div
                        key={t.tripId}
                        onClick={() => handleSelectTrip(t.tripId)}
                        className={`cursor-pointer rounded-2xl border p-4 transition ${
                          selected
                            ? 'border-indigo-400 bg-indigo-50/40 ring-2 ring-indigo-100'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-slate-900">
                              {t.routeName}
                            </div>
                            <div className="text-xs text-slate-500">
                              {t.routeCode} · {formatDateTime(t.departureTime)}
                            </div>
                          </div>
                          <StatusBadge variant={t.status} />
                        </div>

                        <div className="mt-2.5 flex flex-wrap gap-3 text-xs text-slate-600">
                          <span>
                            Квитків: <strong>{t.activeTickets}</strong>
                          </span>
                          <span>
                            Reuse: <strong>{t.seatReuseRatio}×</strong>
                          </span>
                          <span>
                            Наскрізних вільних:{' '}
                            <strong>{t.preservedFullRouteSeats}</strong>
                          </span>
                          <span>
                            Несправних: <strong>{t.disabledSeats}</strong>
                          </span>
                        </div>

                        {/* Elementary legs load bars */}
                        <div className="mt-3 space-y-1.5">
                          {t.segments.map((seg) => (
                            <div
                              key={`${seg.fromIndex}-${seg.toIndex}`}
                              className="flex items-center gap-2 text-[11px]"
                            >
                              <span className="w-36 truncate text-slate-600">
                                {seg.fromCity} → {seg.toCity}
                              </span>
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className="h-full rounded-full bg-indigo-500"
                                  style={{
                                    width: `${Math.min(100, seg.loadFactor)}%`,
                                  }}
                                />
                              </div>
                              <span className="w-16 text-right font-mono text-slate-600">
                                {seg.occupiedSeats}/{seg.bookableSeats}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Right: Cabin Map + Seat Inspector (toggle disabled) */}
            <section className="space-y-4 lg:col-span-6">
              {seatMap && (
                <>
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-semibold text-slate-500">
                      Клікніть по кріслу для інспекції сегментів або статусу
                    </span>
                    <Link
                      to={`/dispatcher/layout?tripId=${selectedTripId}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      <Grid3X3 className="h-3.5 w-3.5" />
                      Відкрити конструктор схеми
                    </Link>
                  </div>
                  <CabinMap
                    rows={seatMap.layout.rows}
                    cols={seatMap.layout.cols}
                    cells={seatMap.layout.cells}
                    mode="dispatcher"
                    cabinTheme={seatMap.layout.cabinTheme}
                    vehicleType={seatMap.vehicleType}
                    amenities={seatMap.amenities}
                    seatStyle={seatMap.layout.seatStyle}
                    seatColor={seatMap.layout.seatColor}
                    seatFeatures={seatMap.layout.seatFeatures}
                    selectedSeatNumber={inspectedSeat?.seatNumber ?? null}
                    onSeatClick={handleSeatClick}
                  />

                  {inspectedSeat && (
                    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-base font-bold text-slate-900">
                          Інспекція крісла №{inspectedSeat.seatNumber}
                        </h3>
                        <StatusBadge
                          variant={inspectedSeat.disabled ? 'disabled' : 'available'}
                          label={
                            inspectedSeat.disabled
                              ? 'Несправне (disabled)'
                              : 'Активне в системі'
                          }
                        />
                      </div>

                      {inspectedSeat.occupiedIntervals &&
                      inspectedSeat.occupiedIntervals.length > 0 ? (
                        <div className="space-y-1.5">
                          <div className="text-xs font-semibold text-slate-500">
                            Зайняті інтервали цього крісла:
                          </div>
                          {inspectedSeat.occupiedIntervals.map((iv, idx) => (
                            <div
                              key={idx}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs"
                            >
                              <RouteSegmentPill
                                fromCity={iv.fromCity}
                                toCity={iv.toCity}
                                fromIndex={iv.fromIndex}
                                toIndex={iv.toIndex}
                                compact
                              />
                              <span className="text-slate-700 font-medium">
                                {iv.passengerName || 'Тимчасовий блок'}
                                {iv.bookingCode ? ` (${iv.bookingCode})` : ''}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500">
                          На цьому кріслі немає активних квитків або блокувань.
                        </p>
                      )}

                      <div className="border-t border-slate-100 pt-3 space-y-2">
                        {!inspectedSeat.disabled && (
                          <input
                            type="text"
                            value={disabledReason}
                            onChange={(e) => setDisabledReason(e.target.value)}
                            placeholder="Причина виведення з експлуатації..."
                            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                          />
                        )}
                        <button
                          type="button"
                          onClick={handleToggleSeatDisabled}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white ${
                            inspectedSeat.disabled
                              ? 'bg-emerald-600 hover:bg-emerald-700'
                              : 'bg-zinc-700 hover:bg-zinc-800'
                          }`}
                        >
                          <Wrench className="h-3.5 w-3.5" />
                          {inspectedSeat.disabled
                            ? 'Повернути крісло в експлуатацію'
                            : 'Позначити крісло як несправне (disabled)'}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>
          </div>

          {/* CancellationLog */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-base font-bold text-slate-900">
              Журнал скасувань (CancellationLog · {cancellations.length})
            </h2>
            {cancellations.length === 0 ? (
              <p className="text-sm text-slate-500">Скасувань ще не було.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3">Код</th>
                      <th className="py-2 pr-3">Сегмент</th>
                      <th className="py-2 pr-3">Крісло</th>
                      <th className="py-2 pr-3">Причина</th>
                      <th className="py-2 pr-3">Повернення</th>
                      <th className="py-2">Дата</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {cancellations.map((c) => (
                      <tr key={c.id}>
                        <td className="py-2.5 pr-3 font-mono font-bold text-slate-800">
                          {c.bookingCode}
                        </td>
                        <td className="py-2.5 pr-3">
                          <RouteSegmentPill
                            fromCity={c.fromCity || `#${c.fromIndex}`}
                            toCity={c.toCity || `#${c.toIndex}`}
                            fromIndex={c.fromIndex}
                            toIndex={c.toIndex}
                            compact
                          />
                        </td>
                        <td className="py-2.5 pr-3 font-semibold">
                          №{c.seatNumber}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600">{c.reason}</td>
                        <td className="py-2.5 pr-3 font-semibold text-emerald-700">
                          {formatPrice(c.refundAmount, c.currency)}
                        </td>
                        <td className="py-2.5 text-slate-500">
                          {formatDateTime(c.cancelledAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};

const KpiCard: React.FC<{ label: string; value: string; accent: string }> = ({
  label,
  value,
  accent,
}) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
    <div className="text-xs font-medium text-slate-500">{label}</div>
    <div className={`mt-1 text-2xl font-extrabold ${accent}`}>{value}</div>
  </div>
);
