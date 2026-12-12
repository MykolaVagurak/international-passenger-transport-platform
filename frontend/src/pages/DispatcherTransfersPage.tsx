import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Baby,
  Briefcase,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  RefreshCw,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { api } from '../api/endpoints';
import { RouteSegmentPill } from '../components/ui/RouteSegmentPill';
import { SeatFeatureBadges } from '../components/ui/SeatFeatureBadges';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { TransferRequest, TransferStatus } from '../types';
import { formatDateTime, formatPrice } from '../utils/format';
import {
  getSeatColorLabel,
  resolveColorHex,
  SEAT_STYLE_META,
} from '../utils/seatCustomization';

const STATUS_FILTERS: Array<{ value: TransferStatus | ''; label: string }> = [
  { value: '', label: 'Усі' },
  { value: 'pending', label: 'Нові (очікують)' },
  { value: 'confirmed', label: 'Підтверджені' },
  { value: 'assigned', label: 'Водія призначено' },
  { value: 'completed', label: 'Завершені' },
  { value: 'cancelled', label: 'Скасовані' },
];

export const DispatcherTransfersPage: React.FC = () => {
  const { currentUser, users } = useAuth();
  const drivers = users.filter((u) => u.role === 'driver');

  const [transfers, setTransfers] = useState<TransferRequest[]>([]);
  const [statusFilter, setStatusFilter] = useState<TransferStatus | ''>('');
  const [driverDrafts, setDriverDrafts] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadTransfers = useCallback(async (filter: TransferStatus | '' = statusFilter) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAllTransfers(filter || undefined);
      setTransfers(res.transfers);
      const drafts: Record<string, string> = {};
      for (const tr of res.transfers) {
        drafts[tr.id] = tr.assignedDriverId || drivers[0]?.id || '';
      }
      setDriverDrafts((prev) => ({ ...drafts, ...prev }));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Не вдалося завантажити заявки'
      );
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, drivers.length]);

  useEffect(() => {
    if (currentUser?.role === 'dispatcher') {
      loadTransfers(statusFilter);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id, currentUser?.role, statusFilter]);

  const handleUpdateStatus = async (
    tr: TransferRequest,
    payload: { status?: TransferStatus; assignedDriverId?: string }
  ) => {
    setBusyId(tr.id);
    setError(null);
    setNotice(null);
    try {
      const res = await api.updateTransferStatus(tr.id, payload);
      setNotice(
        `Заявку ${res.transfer.code} оновлено (${res.transfer.status}${
          res.transfer.assignedDriverName
            ? ` · водій ${res.transfer.assignedDriverName}`
            : ''
        }).`
      );
      await loadTransfers(statusFilter);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Помилка оновлення заявки');
    } finally {
      setBusyId(null);
    }
  };

  if (currentUser?.role !== 'dispatcher') {
    return (
      <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center text-sm text-amber-900">
        Перемкніться на роль <strong>«Диспетчер / Перевізник»</strong> у верхньому меню
        для керування індивідуальними трансферами.
      </div>
    );
  }

  const pendingCount = transfers.filter((t) => t.status === 'pending').length;
  const assignedCount = transfers.filter((t) => t.status === 'assigned').length;
  const activeSum = transfers
    .filter((t) => t.status !== 'cancelled')
    .reduce((acc, t) => acc + t.estimatedPrice, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Індивідуальні трансфери (Door-to-Door)
          </h1>
          <p className="text-sm text-slate-500">
            Перегляд заявок на викуп усього авто, підтвердження, призначення водія або
            скасування
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadTransfers(statusFilter)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Оновити
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiBox label="Заявок у списку" value={String(transfers.length)} tone="text-slate-900" />
        <KpiBox label="Очікують підтвердження" value={String(pendingCount)} tone="text-amber-700" />
        <KpiBox label="Водія призначено" value={String(assignedCount)} tone="text-indigo-700" />
        <KpiBox
          label="Сума активних заявок"
          value={formatPrice(activeSum, 'EUR')}
          tone="text-emerald-700"
        />
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setStatusFilter(f.value)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              statusFilter === f.value
                ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-3xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : transfers.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          За обраним фільтром заявок на індивідуальний трансфер немає.
        </div>
      ) : (
        <div className="grid gap-4">
          {transfers.map((tr) => {
            const isBusy = busyId === tr.id;
            const selectedDriver =
              driverDrafts[tr.id] ?? tr.assignedDriverId ?? drivers[0]?.id ?? '';

            return (
              <article
                key={tr.id}
                className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-2 flex-1 min-w-[280px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                        {tr.code}
                      </span>
                      <StatusBadge variant={tr.status} size="md" />
                      <RouteSegmentPill
                        fromCity={tr.fromCity}
                        toCity={tr.toCity}
                        highlight={tr.status !== 'cancelled'}
                        compact
                      />
                      <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-800">
                        <Car className="h-3.5 w-3.5" />
                        {tr.vehiclePreset}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-2 rounded-2xl bg-slate-50 p-3 text-xs text-slate-700 sm:grid-cols-2">
                      <div className="flex items-start gap-1.5">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>
                          <strong>Подача:</strong> {tr.fromCity}, {tr.fromAddress}
                        </span>
                      </div>
                      <div className="flex items-start gap-1.5">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                        <span>
                          <strong>Прибуття:</strong> {tr.toCity}, {tr.toAddress}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                      <span className="font-semibold text-slate-900">
                        {tr.passengerName}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        {tr.phone}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        {tr.departureDate}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {tr.departureTime}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-slate-400" />
                        {tr.passengersCount} пас.
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                        {tr.luggageCount} валіз
                      </span>
                      {tr.childSeat && (
                        <span className="inline-flex items-center gap-1 font-semibold text-indigo-700">
                          <Baby className="h-3.5 w-3.5" />
                          Дитяче крісло
                        </span>
                      )}
                    </div>

                    {(tr.seatStyle || (tr.seatFeatures && tr.seatFeatures.length > 0)) && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {tr.seatStyle && (
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                            {tr.seatColor && (
                              <span
                                className="h-3 w-3 rounded-full border border-black/20"
                                style={{ backgroundColor: resolveColorHex(tr.seatColor) }}
                              />
                            )}
                            {SEAT_STYLE_META[tr.seatStyle].label}
                            {tr.seatColor ? ` · ${getSeatColorLabel(tr.seatColor)}` : ''}
                          </span>
                        )}
                        {tr.seatFeatures && tr.seatFeatures.length > 0 && (
                          <SeatFeatureBadges features={tr.seatFeatures} compact />
                        )}
                      </div>
                    )}

                    {tr.comment && (
                      <p className="text-xs italic text-slate-500">
                        Коментар: «{tr.comment}»
                      </p>
                    )}
                  </div>

                  <div className="text-right">
                    <div className="text-xs text-slate-500">Вартість</div>
                    <div className="text-2xl font-extrabold text-slate-900">
                      {formatPrice(tr.estimatedPrice, tr.currency)}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {formatDateTime(tr.createdAt)}
                    </div>
                  </div>
                </div>

                {/* Dispatcher Actions Bar */}
                {tr.status !== 'cancelled' && tr.status !== 'completed' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={selectedDriver}
                        onChange={(e) =>
                          setDriverDrafts((prev) => ({
                            ...prev,
                            [tr.id]: e.target.value,
                          }))
                        }
                        className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium"
                      >
                        {drivers.map((d) => (
                          <option key={d.id} value={d.id}>
                            Водій: {d.name} ({d.phone})
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        disabled={isBusy || !selectedDriver}
                        onClick={() =>
                          handleUpdateStatus(tr, {
                            assignedDriverId: selectedDriver,
                            status: 'assigned',
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        Призначити водія
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {tr.status === 'pending' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleUpdateStatus(tr, { status: 'confirmed' })
                          }
                          className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          Підтвердити
                        </button>
                      )}
                      {tr.status === 'assigned' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleUpdateStatus(tr, { status: 'completed' })
                          }
                          className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900 disabled:opacity-50"
                        >
                          Завершити
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handleUpdateStatus(tr, { status: 'cancelled' })
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Скасувати
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

const KpiBox: React.FC<{ label: string; value: string; tone: string }> = ({
  label,
  value,
  tone,
}) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
    <div className="text-xs font-medium text-slate-500">{label}</div>
    <div className={`mt-1 text-2xl font-extrabold ${tone}`}>{value}</div>
  </div>
);
