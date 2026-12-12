import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Bus,
  Calendar,
  FileText,
  QrCode,
  Ticket as TicketIcon,
  XCircle,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '../api/endpoints';
import { RouteSegmentPill } from '../components/ui/RouteSegmentPill';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { Ticket } from '../types';
import { formatDateTime, formatPrice } from '../utils/format';

export const MyTicketsPage: React.FC = () => {
  const { currentUser } = useAuth();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [submittingCancel, setSubmittingCancel] = useState(false);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getMyTickets();
      setTickets(res.tickets);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося завантажити квитки');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTickets();
  }, [loadTickets, currentUser?.id]);

  const handleConfirmCancel = async (ticketId: string) => {
    setSubmittingCancel(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.cancelTicket(
        ticketId,
        cancelReason.trim() || 'Скасовано пасажиром в особистому кабінеті'
      );
      setNotice(
        `Квиток ${res.ticket.bookingCode} скасовано. Місце №${res.ticket.seatNumber} на сегменті [${res.ticket.fromIndex}→${res.ticket.toIndex}) миттєво повернуто у продаж, запис додано до CancellationLog.`
      );
      setCancellingId(null);
      setCancelReason('');
      await loadTickets();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Помилка скасування квитка');
    } finally {
      setSubmittingCancel(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Мої квитки</h1>
          <p className="text-sm text-slate-500">
            Активний акаунт: <strong>{currentUser?.name}</strong> · Покажіть QR-код водієві
            для швидкої посадки
          </p>
        </div>
        <Link
          to="/"
          className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          + Знайти новий рейс
        </Link>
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

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-3xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : tickets.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <TicketIcon className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="mt-3 text-base font-bold text-slate-800">
            У вас поки немає оформлених квитків
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Перейдіть до пошуку міжнародних рейсів і оберіть зручне місце на карті салону.
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Знайти рейс
          </Link>
        </div>
      ) : (
        <div className="grid gap-5">
          {tickets.map((ticket) => {
            const isCancelled = ticket.status === 'cancelled';
            return (
              <article
                key={ticket.id}
                className={`overflow-hidden rounded-3xl border bg-white shadow-sm transition ${
                  isCancelled
                    ? 'border-slate-200 opacity-75'
                    : 'border-slate-200 hover:border-indigo-200 hover:shadow-md'
                }`}
              >
                <div className="flex flex-col justify-between gap-6 p-5 sm:p-6 md:flex-row">
                  {/* Left: Boarding Pass Info */}
                  <div className="flex-1 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge variant={ticket.status} size="md" />
                      <RouteSegmentPill
                        fromCity={ticket.fromCity}
                        toCity={ticket.toCity}
                        fromIndex={ticket.fromIndex}
                        toIndex={ticket.toIndex}
                        highlight={!isCancelled}
                      />
                      {ticket.routeCode && (
                        <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                          {ticket.routeCode}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-3.5 text-sm sm:grid-cols-4">
                      <div>
                        <div className="text-[11px] font-medium text-slate-500">
                          Пасажир
                        </div>
                        <div className="font-semibold text-slate-900">
                          {ticket.passengerName}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-medium text-slate-500">
                          Документ
                        </div>
                        <div className="font-mono font-semibold text-slate-800">
                          {ticket.passengerDocument}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-medium text-slate-500">
                          Крісло
                        </div>
                        <div className="text-base font-extrabold text-indigo-700">
                          №{ticket.seatNumber}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-medium text-slate-500">
                          Вартість
                        </div>
                        <div className="font-bold text-slate-900">
                          {formatPrice(ticket.price, ticket.currency)}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5" />
                        Посадка: {formatDateTime(ticket.departureAtFromStop)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Bus className="h-3.5 w-3.5" />
                        {ticket.busModel || 'Автобус'} ({ticket.busPlate || '—'})
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5" />
                        Оформлено: {formatDateTime(ticket.createdAt)}
                      </span>
                    </div>

                    {/* Cancel Flow */}
                    {ticket.status === 'confirmed' && (
                      <div className="pt-1">
                        {cancellingId === ticket.id ? (
                          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50/70 p-3">
                            <input
                              type="text"
                              value={cancelReason}
                              onChange={(e) => setCancelReason(e.target.value)}
                              placeholder="Причина скасування (опціонально)..."
                              className="flex-1 min-w-[200px] rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs focus:border-rose-400 focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={submittingCancel}
                              onClick={() => handleConfirmCancel(ticket.id)}
                              className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                            >
                              {submittingCancel
                                ? 'Скасування...'
                                : 'Підтвердити скасування'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setCancellingId(null);
                                setCancelReason('');
                              }}
                              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                            >
                              Відміна
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setCancellingId(ticket.id)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Скасувати квиток
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Right: QR Code Boarding Stub */}
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 p-4 md:w-48">
                    <div className="mb-2 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      <QrCode className="h-3.5 w-3.5 text-indigo-600" />
                      QR-посадка
                    </div>
                    <div
                      className={`rounded-xl bg-white p-2.5 shadow-sm ${
                        isCancelled ? 'opacity-40 grayscale' : ''
                      }`}
                    >
                      <QRCodeSVG
                        value={ticket.bookingCode}
                        size={110}
                        level="M"
                      />
                    </div>
                    <div className="mt-2 font-mono text-sm font-extrabold tracking-wider text-slate-900">
                      {ticket.bookingCode}
                    </div>
                    <div className="text-[10px] text-slate-500 text-center">
                      {isCancelled
                        ? 'Недійсний (скасовано)'
                        : 'Код для перевірки водієм'}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
