import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  Bus,
  Calendar,
  Clock,
  RefreshCw,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { api } from '../api/endpoints';
import { AmenitiesBadges } from '../components/ui/AmenitiesBadges';
import { RouteSegmentPill } from '../components/ui/RouteSegmentPill';
import { StatusBadge } from '../components/ui/StatusBadge';
import { TripSearchResult } from '../types';
import {
  formatDateTime,
  formatDuration,
  formatPrice,
  formatTimeOnly,
} from '../utils/format';
import { VEHICLE_TYPE_LABELS } from '../utils/vehiclePresets';

const QUICK_SEGMENTS = [
  { from: 'Львів', to: 'Краків', tag: 'Sprinter 8+1' },
  { from: 'Львів', to: 'Варшава', tag: 'Master 8+1' },
  { from: 'Київ', to: 'Варшава', tag: 'Сегмент [0→2)' },
  { from: 'Варшава', to: 'Берлін', tag: 'Стиковка [2→4)' },
  { from: 'Київ', to: 'Берлін', tag: 'Наскрізний [0→4)' },
  { from: 'Львів', to: 'Відень', tag: 'Через Краків' },
];

export const SearchTripsPage: React.FC = () => {
  const navigate = useNavigate();

  const [cities, setCities] = useState<string[]>([]);
  const [fromCity, setFromCity] = useState('');
  const [toCity, setToCity] = useState('');
  const [date, setDate] = useState('');

  const [trips, setTrips] = useState<TripSearchResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTrips = async (f = fromCity, t = toCity, d = date) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.searchTrips({
        fromCity: f.trim() || undefined,
        toCity: t.trim() || undefined,
        date: d || undefined,
      });
      setTrips(res.trips);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося завантажити рейси');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api
      .getCities()
      .then((res) => setCities(res.cities))
      .catch(() => {});
    loadTrips('', '', '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadTrips(fromCity, toCity, date);
  };

  const handleQuickSegment = (from: string, to: string) => {
    setFromCity(from);
    setToCity(to);
    setDate('');
    loadTrips(from, to, '');
  };

  const handleSwap = () => {
    setFromCity(toCity);
    setToCity(fromCity);
  };

  const handleReset = () => {
    setFromCity('');
    setToCity('');
    setDate('');
    loadTrips('', '', '');
  };

  return (
    <div className="space-y-6">
      {/* Hero + Search Form */}
      <section className="rounded-3xl bg-gradient-to-br from-indigo-700 via-indigo-600 to-sky-600 p-6 text-white shadow-lg sm:p-8">
        <div className="mb-6 max-w-2xl">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            Багатосегментне бронювання + Best-Fit оптимізація салону
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Пошук міжнародних автобусних рейсів
          </h1>
          <p className="mt-1.5 text-sm text-indigo-100">
            Оберіть будь-який відрізок маршруту — система перевірить доступність місць на
            інтервалі <code className="rounded bg-white/15 px-1.5 py-0.5 text-xs">[fromIndex, toIndex)</code>{' '}
            та підбере оптимальне крісло без фрагментації салону.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-3 rounded-2xl bg-white p-3.5 text-slate-900 shadow-md sm:grid-cols-12"
        >
          <div className="sm:col-span-4">
            <label className="mb-1 block text-xs font-semibold text-slate-500">
              Звідки
            </label>
            <input
              type="text"
              list="cities-list"
              placeholder="Напр. Київ або Варшава"
              value={fromCity}
              onChange={(e) => setFromCity(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="flex items-end justify-center sm:col-span-1">
            <button
              type="button"
              onClick={handleSwap}
              title="Поміняти міста місцями"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-600"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
          </div>

          <div className="sm:col-span-4">
            <label className="mb-1 block text-xs font-semibold text-slate-500">
              Куди
            </label>
            <input
              type="text"
              list="cities-list"
              placeholder="Напр. Берлін або Відень"
              value={toCity}
              onChange={(e) => setToCity(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="sm:col-span-3 flex items-end gap-2">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Дата (опц.)
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex h-[42px] items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <Search className="h-4 w-4" />
              Знайти
            </button>
          </div>

          <datalist id="cities-list">
            {cities.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </form>

        {/* Quick multi-segment presets */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-indigo-100">
            Швидкі сегменти:
          </span>
          {QUICK_SEGMENTS.map((seg) => (
            <button
              key={`${seg.from}-${seg.to}`}
              type="button"
              onClick={() => handleQuickSegment(seg.from, seg.to)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white backdrop-blur transition hover:bg-white/25"
            >
              <span>
                {seg.from} → {seg.to}
              </span>
              <span className="rounded bg-black/15 px-1.5 py-0.5 text-[10px] text-indigo-100">
                {seg.tag}
              </span>
            </button>
          ))}
          {(fromCity || toCity || date) && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-xs text-indigo-100 hover:bg-white/20"
            >
              <RefreshCw className="h-3 w-3" />
              Показати всі
            </button>
          )}
        </div>
      </section>

      {/* Results Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Доступні рейси ({trips.length})
          </h2>
          <p className="text-xs text-slate-500">
            Кількість вільних місць та тариф розраховуються точно під обраний відрізок маршруту
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Results List */}
      {loading ? (
        <div className="grid gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : trips.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Bus className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-semibold text-slate-800">
            Рейсів за цим напрямком не знайдено
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Спробуйте іншу пару міст (у напрямку руху маршруту) або скиньте фільтр.
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Показати всі рейси
          </button>
        </div>
      ) : (
        <div className="grid gap-4">
          {trips.map((item) => {
            const { trip, route, fromIndex, toIndex, fromStop, toStop } = item;
            const lowSeats = item.availableSeats <= 5;
            return (
              <article
                key={`${trip.id}-${fromIndex}-${toIndex}`}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-200 hover:shadow-md lg:flex-row lg:items-center"
              >
                <div className="flex-1 space-y-3">
                  {/* Top row: RouteSegmentPill + StatusBadge + code */}
                  <div className="flex flex-wrap items-center gap-2">
                    <RouteSegmentPill
                      fromCity={fromStop.city}
                      toCity={toStop.city}
                      fromCountry={fromStop.country}
                      toCountry={toStop.country}
                      fromIndex={fromIndex}
                      toIndex={toIndex}
                      totalStops={route.stops.length}
                      highlight
                    />
                    <StatusBadge variant={trip.status} />
                    <StatusBadge
                      variant={trip.vehicleType === 'minibus_8plus1' ? 'recommended' : 'info'}
                      label={VEHICLE_TYPE_LABELS[trip.vehicleType ?? 'coach']}
                    />
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                      {route.code}
                    </span>
                  </div>

                  {/* Times & Stations */}
                  <div className="flex flex-wrap items-center gap-4 text-sm">
                    <div>
                      <div className="text-lg font-bold text-slate-900">
                        {formatTimeOnly(item.departureAtFromStop)}
                      </div>
                      <div className="text-xs text-slate-500">{fromStop.station}</div>
                    </div>

                    <div className="flex flex-col items-center px-2">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                        <Clock className="h-3.5 w-3.5" />
                        {formatDuration(item.durationMinutes)}
                      </span>
                      <div className="mt-1 h-0.5 w-20 rounded-full bg-indigo-200" />
                    </div>

                    <div>
                      <div className="text-lg font-bold text-slate-900">
                        {formatTimeOnly(item.arrivalAtToStop)}
                      </div>
                      <div className="text-xs text-slate-500">{toStop.station}</div>
                    </div>
                  </div>

                  {/* Mini stops progression */}
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {route.stops.map((stop, idx) => {
                      const inRange = idx >= fromIndex && idx <= toIndex;
                      return (
                        <React.Fragment key={stop.index}>
                          <span
                            className={`rounded-md px-2 py-0.5 ${
                              inRange
                                ? 'bg-indigo-50 font-semibold text-indigo-700'
                                : 'text-slate-400'
                            }`}
                          >
                            {stop.city}
                          </span>
                          {idx < route.stops.length - 1 && (
                            <span className="text-slate-300">→</span>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>

                  {/* Bus & Date meta */}
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatDateTime(item.departureAtFromStop)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Bus className="h-3.5 w-3.5" />
                      {trip.busModel} ({trip.busPlate})
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      Вільних місць на відрізку:{' '}
                      <strong className={lowSeats ? 'text-amber-700' : 'text-emerald-700'}>
                        {item.availableSeats}
                      </strong>{' '}
                      з {item.totalBookableSeats}
                    </span>
                  </div>

                  {trip.amenities && trip.amenities.length > 0 && (
                    <AmenitiesBadges amenities={trip.amenities} compact />
                  )}
                </div>

                {/* Price + CTA */}
                <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-4 lg:flex-col lg:items-end lg:border-t-0 lg:border-l lg:pl-6 lg:pt-0">
                  <div className="text-left lg:text-right">
                    <div className="text-xs text-slate-500">Тариф сегмента</div>
                    <div className="text-2xl font-extrabold text-slate-900">
                      {formatPrice(item.segmentPrice, item.currency)}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={item.availableSeats === 0}
                    onClick={() =>
                      navigate(
                        `/trips/${trip.id}?fromIndex=${fromIndex}&toIndex=${toIndex}`
                      )
                    }
                    className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    {item.availableSeats === 0
                      ? 'Немає місць'
                      : 'Обрати місце на карті'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
