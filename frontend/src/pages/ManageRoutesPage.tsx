import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Bus,
  CheckCircle2,
  Grid3X3,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react';
import { api } from '../api/endpoints';
import { RouteSegmentPill } from '../components/ui/RouteSegmentPill';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import {
  CabinTheme,
  Currency,
  Route,
  Trip,
  VehicleAmenity,
  VehiclePresetKey,
} from '../types';
import { formatDateTime, formatPrice } from '../utils/format';
import {
  ALL_AMENITIES,
  AMENITY_META,
  CABIN_THEME_META,
  VEHICLE_PRESETS,
} from '../utils/vehiclePresets';

interface StopDraft {
  city: string;
  country: string;
  station: string;
  offsetMinutes: number;
  priceFromStart: number;
}

const DEFAULT_STOPS: StopDraft[] = [
  {
    city: 'Київ',
    country: 'UA',
    station: 'АС Київ (Центральний ж/д вокзал)',
    offsetMinutes: 0,
    priceFromStart: 0,
  },
  {
    city: 'Львів',
    country: 'UA',
    station: 'Автовокзал «Стрийський»',
    offsetMinutes: 420,
    priceFromStart: 20,
  },
  {
    city: 'Прага',
    country: 'CZ',
    station: 'ÚAN Florenc Praha',
    offsetMinutes: 1080,
    priceFromStart: 75,
  },
];

function defaultDepartureLocal(): string {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:00`;
}

export const ManageRoutesPage: React.FC = () => {
  const { currentUser, users } = useAuth();
  const drivers = users.filter((u) => u.role === 'driver');

  const [routes, setRoutes] = useState<Route[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [createdTrip, setCreatedTrip] = useState<Trip | null>(null);

  // Route form state
  const [routeCode, setRouteCode] = useState('INT-UA-CZ-04');
  const [routeName, setRouteName] = useState('');
  const [currency, setCurrency] = useState<Currency>('EUR');
  const [stops, setStops] = useState<StopDraft[]>(DEFAULT_STOPS);
  const [submittingRoute, setSubmittingRoute] = useState(false);

  // Trip form state
  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [driverId, setDriverId] = useState('');
  const [tripPreset, setTripPreset] = useState<VehiclePresetKey>('sprinter_8plus1');
  const [tripTheme, setTripTheme] = useState<CabinTheme>('vip_dark');
  const [tripAmenities, setTripAmenities] = useState<VehicleAmenity[]>([
    'wifi',
    'ac',
    'usb',
    'reclining',
    'luggage',
    'table',
  ]);
  const [busModel, setBusModel] = useState('Mercedes-Benz Sprinter 319 VIP (8+1)');
  const [busPlate, setBusPlate] = useState('BC 9920 VIP');
  const [departureLocal, setDepartureLocal] = useState(defaultDepartureLocal);
  const [rowsCount, setRowsCount] = useState(11);
  const [submittingTrip, setSubmittingTrip] = useState(false);

  const handleSelectTripPreset = (key: VehiclePresetKey) => {
    setTripPreset(key);
    const preset = VEHICLE_PRESETS.find((p) => p.key === key);
    if (preset) {
      setBusModel(preset.modelName);
      setTripTheme(preset.defaultTheme);
      setTripAmenities([...preset.defaultAmenities]);
    }
  };

  const toggleTripAmenity = (am: VehicleAmenity) => {
    setTripAmenities((prev) =>
      prev.includes(am) ? prev.filter((x) => x !== am) : [...prev, am]
    );
  };

  const loadRoutes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getRoutes();
      setRoutes(res.routes);
      if (!selectedRouteId && res.routes[0]) {
        setSelectedRouteId(res.routes[0].id);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Не вдалося завантажити маршрути'
      );
    } finally {
      setLoading(false);
    }
  }, [selectedRouteId]);

  useEffect(() => {
    if (currentUser?.role === 'dispatcher') {
      loadRoutes();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id, currentUser?.role]);

  useEffect(() => {
    if (!driverId && drivers[0]) {
      setDriverId(drivers[0].id);
    }
  }, [driverId, drivers]);

  const handleAddStop = () => {
    const last = stops[stops.length - 1];
    setStops([
      ...stops,
      {
        city: '',
        country: 'EU',
        station: '',
        offsetMinutes: (last?.offsetMinutes ?? 0) + 240,
        priceFromStart: (last?.priceFromStart ?? 0) + 25,
      },
    ]);
  };

  const handleRemoveStop = (index: number) => {
    if (stops.length <= 2) return;
    setStops(stops.filter((_, i) => i !== index));
  };

  const handleStopChange = (
    index: number,
    field: keyof StopDraft,
    value: string | number
  ) => {
    setStops(
      stops.map((s, i) => (i === index ? { ...s, [field]: value } : s))
    );
  };

  const handleCreateRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingRoute(true);
    setError(null);
    setNotice(null);
    setCreatedTrip(null);

    try {
      const computedName =
        routeName.trim() ||
        stops
          .map((s) => s.city.trim())
          .filter(Boolean)
          .join(' — ');

      const res = await api.createRoute({
        code: routeCode.trim(),
        name: computedName,
        currency,
        stops: stops.map((s) => ({
          city: s.city.trim(),
          country: s.country.trim().toUpperCase(),
          station: s.station.trim() || `Автовокзал ${s.city.trim()}`,
          offsetMinutes: Number(s.offsetMinutes),
          priceFromStart: Number(s.priceFromStart),
        })),
      });

      setNotice(
        `Міжнародний маршрут «${res.route.name}» (${res.route.code}) створено! Тепер ви можете створити рейс на його основі.`
      );
      setSelectedRouteId(res.route.id);
      setRouteCode(`INT-UA-EU-0${routes.length + 2}`);
      setRouteName('');
      await loadRoutes();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Помилка створення маршруту'
      );
    } finally {
      setSubmittingRoute(false);
    }
  };

  const handleToggleRouteActive = async (route: Route) => {
    setError(null);
    try {
      await api.updateRoute(route.id, { active: !route.active });
      await loadRoutes();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Помилка оновлення статусу маршруту'
      );
    }
  };

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingTrip(true);
    setError(null);
    setNotice(null);
    setCreatedTrip(null);

    try {
      const isoDeparture = new Date(departureLocal).toISOString();
      const presetObj = VEHICLE_PRESETS.find((p) => p.key === tripPreset);
      const res = await api.createTrip({
        routeId: selectedRouteId,
        driverId,
        vehicleType: presetObj?.vehicleType ?? 'coach',
        preset: tripPreset,
        cabinTheme: tripTheme,
        amenities: tripAmenities,
        busModel: busModel.trim(),
        busPlate: busPlate.trim(),
        departureTime: isoDeparture,
        rows: tripPreset === 'coach_40plus1' ? Number(rowsCount) : undefined,
      });

      setCreatedTrip(res.trip);
      setNotice(
        `Новий рейс ${res.trip.id} (${res.trip.busModel}, ${res.trip.busPlate}) успішно додано в розклад!`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Помилка створення рейсу');
    } finally {
      setSubmittingTrip(false);
    }
  };

  if (currentUser?.role !== 'dispatcher') {
    return (
      <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center text-sm text-amber-900">
        Перемкніться на роль <strong>«Диспетчер / Перевізник»</strong> у верхньому меню
        для керування маршрутами та рейсами.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Керування міжнародними маршрутами та рейсами
        </h1>
        <p className="text-sm text-slate-500">
          Створюйте багатосегментні маршрути з кумулятивними тарифами та додавайте нові
          рейси у розклад
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            {notice}
          </span>
          {createdTrip && (
            <Link
              to={`/dispatcher/layout?tripId=${createdTrip.id}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Grid3X3 className="h-3.5 w-3.5" />
              Налаштувати схему салону
            </Link>
          )}
        </div>
      )}

      {/* Two Creation Forms Side-by-Side */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form 1: Create Multi-Segment International Route */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
            <MapPin className="h-4 w-4 text-indigo-600" />
            Новий багатосегментний маршрут
          </h2>

          <form onSubmit={handleCreateRoute} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-4">
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Код маршруту *
                </label>
                <input
                  type="text"
                  required
                  value={routeCode}
                  onChange={(e) => setRouteCode(e.target.value)}
                  placeholder="INT-UA-CZ-04"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm uppercase focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Назва (авто з міст, якщо пусто)
                </label>
                <input
                  type="text"
                  value={routeName}
                  onChange={(e) => setRouteName(e.target.value)}
                  placeholder="Київ — Львів — Прага"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Валюта
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as Currency)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium"
                >
                  <option value="EUR">EUR (€)</option>
                  <option value="UAH">UAH (₴)</option>
                </select>
              </div>
            </div>

            {/* Dynamic Stops Builder */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">
                  Зупинки маршруту (індекси 0..{stops.length - 1})
                </span>
                <button
                  type="button"
                  onClick={handleAddStop}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Додати зупинку
                </button>
              </div>

              <div className="space-y-2">
                {stops.map((stop, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-2.5"
                  >
                    <div className="col-span-4 sm:col-span-3">
                      <label className="block text-[10px] font-semibold text-slate-500">
                        [{idx}] Місто *
                      </label>
                      <input
                        type="text"
                        required
                        value={stop.city}
                        onChange={(e) =>
                          handleStopChange(idx, 'city', e.target.value)
                        }
                        placeholder="Місто"
                        className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-2">
                      <label className="block text-[10px] font-semibold text-slate-500">
                        Країна
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={3}
                        value={stop.country}
                        onChange={(e) =>
                          handleStopChange(idx, 'country', e.target.value)
                        }
                        placeholder="PL"
                        className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs uppercase"
                      />
                    </div>
                    <div className="col-span-6 sm:col-span-3">
                      <label className="block text-[10px] font-semibold text-slate-500">
                        Автовокзал
                      </label>
                      <input
                        type="text"
                        value={stop.station}
                        onChange={(e) =>
                          handleStopChange(idx, 'station', e.target.value)
                        }
                        placeholder="Станція"
                        className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                      />
                    </div>
                    <div className="col-span-5 sm:col-span-2">
                      <label
                        className="block text-[10px] font-semibold text-slate-500"
                        title="Зсув у хвилинах від відправлення з зупинки 0"
                      >
                        +Хв
                      </label>
                      <input
                        type="number"
                        min={0}
                        required
                        value={stop.offsetMinutes}
                        onChange={(e) =>
                          handleStopChange(
                            idx,
                            'offsetMinutes',
                            Number(e.target.value)
                          )
                        }
                        className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                      />
                    </div>
                    <div className="col-span-5 sm:col-span-1">
                      <label
                        className="block text-[10px] font-semibold text-slate-500"
                        title="Кумулятивна ціна від зупинки 0"
                      >
                        Тариф
                      </label>
                      <input
                        type="number"
                        min={0}
                        required
                        value={stop.priceFromStart}
                        onChange={(e) =>
                          handleStopChange(
                            idx,
                            'priceFromStart',
                            Number(e.target.value)
                          )
                        }
                        className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        disabled={stops.length <= 2}
                        onClick={() => handleRemoveStop(idx)}
                        title="Видалити зупинку"
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Route Preview */}
            {stops.length >= 2 && stops[0].city && stops[stops.length - 1].city && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-indigo-50/70 px-3.5 py-2.5 text-xs">
                <RouteSegmentPill
                  fromCity={stops[0].city}
                  toCity={stops[stops.length - 1].city}
                  fromCountry={stops[0].country}
                  toCountry={stops[stops.length - 1].country}
                  fromIndex={0}
                  toIndex={stops.length - 1}
                  totalStops={stops.length}
                  compact
                  highlight
                />
                <span className="font-bold text-indigo-800">
                  Повний тариф:{' '}
                  {formatPrice(
                    stops[stops.length - 1].priceFromStart -
                      stops[0].priceFromStart,
                    currency
                  )}
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={submittingRoute}
              className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              {submittingRoute
                ? 'Створення маршруту...'
                : 'Створити міжнародний маршрут'}
            </button>
          </form>
        </section>

        {/* Form 2: Create Trip on Selected Route */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
            <Bus className="h-4 w-4 text-indigo-600" />
            Новий рейс у розкладі
          </h2>

          <form onSubmit={handleCreateTrip} className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Маршрут *
              </label>
              <select
                required
                value={selectedRouteId}
                onChange={(e) => setSelectedRouteId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium"
              >
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} · {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Водій рейсу *
              </label>
              <select
                required
                value={driverId}
                onChange={(e) => setDriverId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium"
              >
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.phone})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                Пресет транспорту *
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {VEHICLE_PRESETS.filter((p) => p.key !== 'minivan_6plus1').map(
                  (preset) => (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => handleSelectTripPreset(preset.key)}
                      className={`rounded-xl border px-2.5 py-2 text-left transition ${
                        tripPreset === preset.key
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-100'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-bold">{preset.title}</div>
                      <div className="text-[10px] text-slate-500">
                        до {preset.maxPassengers} місць
                      </div>
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Модель транспорту *
                </label>
                <input
                  type="text"
                  required
                  value={busModel}
                  onChange={(e) => setBusModel(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Держномер *
                </label>
                <input
                  type="text"
                  required
                  value={busPlate}
                  onChange={(e) => setBusPlate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm uppercase"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Дата та час відправлення *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={departureLocal}
                  onChange={(e) => setDepartureLocal(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-medium"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Тема салону
                </label>
                <select
                  value={tripTheme}
                  onChange={(e) => setTripTheme(e.target.value as CabinTheme)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium"
                >
                  {(['classic', 'vip_dark', 'comfort_blue'] as CabinTheme[]).map(
                    (tk) => (
                      <option key={tk} value={tk}>
                        {CABIN_THEME_META[tk].label}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            {tripPreset === 'coach_40plus1' && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Кількість рядів автобуса (4–15)
                </label>
                <input
                  type="number"
                  min={4}
                  max={15}
                  required
                  value={rowsCount}
                  onChange={(e) => setRowsCount(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Зручності в салоні
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ALL_AMENITIES.map((am) => {
                  const active = tripAmenities.includes(am);
                  return (
                    <button
                      key={am}
                      type="button"
                      onClick={() => toggleTripAmenity(am)}
                      className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                        active
                          ? 'border-indigo-400 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 bg-white text-slate-500'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {AMENITY_META[am].shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
              Схема салону формується автоматично за обраним пресетом (для 8+1 — 8 місць + 1 водій), а потім її можна тонко налаштувати у{' '}
              <Link
                to="/dispatcher/layout"
                className="font-semibold text-indigo-600 underline"
              >
                Конструкторі салону
              </Link>
              .
            </p>

            <button
              type="submit"
              disabled={submittingTrip || !selectedRouteId}
              className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
            >
              {submittingTrip ? 'Створення рейсу...' : 'Додати рейс у розклад'}
            </button>
          </form>
        </section>
      </div>

      {/* Existing Routes Table */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-base font-bold text-slate-900">
          Усі зареєстровані маршрути ({routes.length})
        </h2>

        {loading ? (
          <div className="h-32 animate-pulse rounded-2xl bg-slate-100" />
        ) : (
          <div className="space-y-3">
            {routes.map((route) => {
              const first = route.stops[0];
              const last = route.stops[route.stops.length - 1];
              return (
                <div
                  key={route.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 p-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-700">
                        {route.code}
                      </span>
                      <RouteSegmentPill
                        fromCity={first.city}
                        toCity={last.city}
                        fromCountry={first.country}
                        toCountry={last.country}
                        fromIndex={0}
                        toIndex={route.stops.length - 1}
                        totalStops={route.stops.length}
                        compact
                        highlight={route.active}
                      />
                      <StatusBadge
                        variant={route.active ? 'available' : 'cancelled'}
                        label={route.active ? 'Активний' : 'Архівний'}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                      {route.stops.map((s, idx) => (
                        <React.Fragment key={s.index}>
                          <span className="rounded-md bg-slate-50 px-2 py-0.5 border border-slate-200">
                            <strong>[{s.index}]</strong> {s.city} (
                            {formatPrice(s.priceFromStart, route.currency)})
                          </span>
                          {idx < route.stops.length - 1 && (
                            <span className="text-slate-300">→</span>
                          )}
                        </React.Fragment>
                      ))}
                    </div>

                    <div className="text-[11px] text-slate-400">
                      Створено: {formatDateTime(route.createdAt)}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleRouteActive(route)}
                    className="shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {route.active ? 'Деактивувати' : 'Активувати'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
