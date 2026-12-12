import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Baby,
  Briefcase,
  Calculator,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { api } from '../api/endpoints';
import { CabinMap } from '../components/cabin/CabinMap';
import { AmenitiesBadges } from '../components/ui/AmenitiesBadges';
import { RouteSegmentPill } from '../components/ui/RouteSegmentPill';
import {
  SEAT_FEATURE_ICONS,
  SeatFeatureBadges,
} from '../components/ui/SeatFeatureBadges';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import {
  SeatColor,
  SeatFeature,
  SeatStyle,
  TransferRequest,
  VehiclePresetKey,
} from '../types';
import { formatDateTime, formatPrice } from '../utils/format';
import {
  ALL_SEAT_FEATURES,
  ALL_SEAT_STYLES,
  getSeatColorLabel,
  resolveColorHex,
  SEAT_COLOR_PRESETS,
  SEAT_FEATURE_META,
  SEAT_STYLE_META,
} from '../utils/seatCustomization';
import {
  estimateTransferPriceClient,
  VEHICLE_PRESETS,
} from '../utils/vehiclePresets';

function defaultDateAhead(days = 2): string {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

export const IndividualTransferPage: React.FC = () => {
  const { currentUser } = useAuth();

  const [selectedPresetKey, setSelectedPresetKey] =
    useState<VehiclePresetKey>('sprinter_8plus1');

  const [fromCity, setFromCity] = useState('Львів');
  const [fromAddress, setFromAddress] = useState(
    'вул. Стрийська, 45 (підʼїзд 1)'
  );
  const [toCity, setToCity] = useState('Варшава');
  const [toAddress, setToAddress] = useState(
    'Аеропорт Шопена, Термінал A (виліт)'
  );
  const [departureDate, setDepartureDate] = useState(() => defaultDateAhead(2));
  const [departureTime, setDepartureTime] = useState('07:00');
  const [passengersCount, setPassengersCount] = useState(5);
  const [luggageCount, setLuggageCount] = useState(5);
  const [childSeat, setChildSeat] = useState(false);
  const [desiredSeatStyle, setDesiredSeatStyle] =
    useState<SeatStyle>('futuristic_3d');
  const [desiredSeatColor, setDesiredSeatColor] = useState<SeatColor>('cognac');
  const [desiredSeatFeatures, setDesiredSeatFeatures] = useState<SeatFeature[]>([
    'heating',
    'massage',
    'footrest',
    'recline',
    'usb_c',
  ]);
  const [passengerName, setPassengerName] = useState('');
  const [phone, setPhone] = useState('');
  const [comment, setComment] = useState('');

  const [myTransfers, setMyTransfers] = useState<TransferRequest[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const activePreset = useMemo(
    () =>
      VEHICLE_PRESETS.find((p) => p.key === selectedPresetKey) ??
      VEHICLE_PRESETS[0],
    [selectedPresetKey]
  );

  const previewLayout = useMemo(() => {
    const base = activePreset.buildLayout(activePreset.defaultTheme);
    return {
      ...base,
      seatStyle: desiredSeatStyle,
      seatColor: desiredSeatColor,
      seatFeatures: desiredSeatFeatures,
      cells: base.cells.map((c) =>
        c.type === 'seat'
          ? {
              ...c,
              seatStyle: desiredSeatStyle,
              seatColor: desiredSeatColor,
              seatFeatures: desiredSeatFeatures,
            }
          : c
      ),
    };
  }, [activePreset, desiredSeatStyle, desiredSeatColor, desiredSeatFeatures]);

  const handleSelectPreset = (key: VehiclePresetKey) => {
    setSelectedPresetKey(key);
    const preset = VEHICLE_PRESETS.find((p) => p.key === key);
    if (preset) {
      setDesiredSeatStyle(preset.defaultSeatStyle);
      setDesiredSeatColor(preset.defaultSeatColor);
      setDesiredSeatFeatures([...preset.defaultSeatFeatures]);
    }
  };

  const toggleDesiredFeature = (feat: SeatFeature) => {
    setDesiredSeatFeatures((prev) =>
      prev.includes(feat) ? prev.filter((f) => f !== feat) : [...prev, feat]
    );
  };

  useEffect(() => {
    if (currentUser) {
      setPassengerName(currentUser.name);
      setPhone(currentUser.phone);
    }
  }, [currentUser]);

  // Clamp passengersCount whenever vehicle changes
  useEffect(() => {
    setPassengersCount((prev) => Math.min(prev, activePreset.maxPassengers));
  }, [activePreset.maxPassengers]);

  const loadMyTransfers = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await api.getMyTransfers();
      setMyTransfers(res.transfers);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    loadMyTransfers();
  }, [loadMyTransfers, currentUser?.id]);

  const priceBreakdown = useMemo(
    () =>
      estimateTransferPriceClient({
        vehicleType: activePreset.vehicleType,
        vehiclePreset: activePreset.modelName,
        fromCity,
        toCity,
        luggageCount,
        childSeat,
      }),
    [activePreset, fromCity, toCity, luggageCount, childSeat]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      const res = await api.createTransfer({
        passengerName,
        phone,
        vehicleType: activePreset.vehicleType,
        vehiclePreset: activePreset.modelName,
        fromCity,
        fromAddress,
        toCity,
        toAddress,
        departureDate,
        departureTime,
        passengersCount,
        luggageCount,
        childSeat,
        seatStyle: desiredSeatStyle,
        seatColor: desiredSeatColor,
        seatFeatures: desiredSeatFeatures,
        comment,
      });
      setNotice(
        `Заявку на індивідуальний трансфер ${res.transfer.code} успішно створено! Орієнтовна вартість: ${formatPrice(
          res.transfer.estimatedPrice,
          res.transfer.currency
        )}. Диспетчер підтвердить подачу найближчим часом.`
      );
      setComment('');
      await loadMyTransfers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Помилка створення заявки на трансфер'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-6 text-white shadow-lg sm:p-8">
        <div className="max-w-3xl space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            Door-to-Door Charter · Повний викуп автомобіля
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Індивідуальний міжнародний трансфер «від дверей до дверей»
          </h1>
          <p className="text-sm text-slate-300">
            Замовте весь мікроавтобус 8+1 (Mercedes-Benz Sprinter VIP або Renault Master),
            бізнес-мінівен або туристичний автобус із подачею за точною адресою —
            для родин, бізнес-делегацій та трансферів до європейських аеропортів.
          </p>
        </div>
      </section>

      {/* Vehicle Preset Selector Cards */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-slate-900">
          1. Оберіть формат транспорту та перегляньте салон
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {VEHICLE_PRESETS.map((preset) => {
            const selected = preset.key === selectedPresetKey;
            return (
              <button
                key={preset.key}
                type="button"
                onClick={() => handleSelectPreset(preset.key)}
                className={`flex flex-col justify-between rounded-2xl border-2 p-4 text-left transition ${
                  selected
                    ? 'border-indigo-600 bg-indigo-50/60 shadow-md ring-2 ring-indigo-200'
                    : 'border-slate-200 bg-white hover:border-indigo-300'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                      <Car className="h-4 w-4 text-indigo-600" />
                      {preset.title}
                    </span>
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                      до {preset.maxPassengers} ос.
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{preset.subtitle}</p>
                </div>

                <div className="mt-3 space-y-2 border-t border-slate-100 pt-2.5">
                  <AmenitiesBadges amenities={preset.defaultAmenities} compact />
                  <div className="text-xs font-semibold text-indigo-700">
                    від {formatPrice(preset.baseTransferPriceEur, 'EUR')} / авто
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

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

      {/* Main Split: Left = Form & Price Calculator, Right = Live Stylized Cabin Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7"
        >
          <h2 className="text-base font-bold text-slate-900">
            2. Маршрут «від дверей до дверей» та параметри поїздки
          </h2>

          {/* Origin */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Місто подачі *
              </label>
              <input
                type="text"
                required
                value={fromCity}
                onChange={(e) => setFromCity(e.target.value)}
                placeholder="Львів"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-7">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Точна адреса подачі *
              </label>
              <input
                type="text"
                required
                value={fromAddress}
                onChange={(e) => setFromAddress(e.target.value)}
                placeholder="Вулиця, будинок, готель або вокзал"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Destination */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Місто прибуття *
              </label>
              <input
                type="text"
                required
                value={toCity}
                onChange={(e) => setToCity(e.target.value)}
                placeholder="Варшава"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-7">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Точна адреса прибуття *
              </label>
              <input
                type="text"
                required
                value={toAddress}
                onChange={(e) => setToAddress(e.target.value)}
                placeholder="Аеропорт, готель або адреса в ЄС"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Date, Time, Passengers, Luggage */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Дата *
              </label>
              <input
                type="date"
                required
                value={departureDate}
                onChange={(e) => setDepartureDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-medium"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Час подачі *
              </label>
              <input
                type="time"
                required
                value={departureTime}
                onChange={(e) => setDepartureTime(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-medium"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Пасажирів (1–{activePreset.maxPassengers})
              </label>
              <input
                type="number"
                min={1}
                max={activePreset.maxPassengers}
                required
                value={passengersCount}
                onChange={(e) => setPassengersCount(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Валіз (шт.)
              </label>
              <input
                type="number"
                min={0}
                max={40}
                required
                value={luggageCount}
                onChange={(e) => setLuggageCount(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
              />
            </div>
          </div>

          {/* Child Seat + Seat Style/Color/Comfort Customizer */}
          <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-950">
                <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                Бажаний стиль, колір та комфорт крісел (живе 3D-превʼю праворуч)
              </span>
              <span className="text-[11px] font-medium text-indigo-700">
                {getSeatColorLabel(desiredSeatColor)}
              </span>
            </div>

            {/* Style chips */}
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {ALL_SEAT_STYLES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setDesiredSeatStyle(st)}
                  className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                    desiredSeatStyle === st
                      ? 'border-indigo-500 bg-indigo-600 text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {SEAT_STYLE_META[st].shortLabel}
                </button>
              ))}
            </div>

            {/* Leather Color Swatches + Custom HEX */}
            <div className="flex flex-wrap items-center gap-1.5">
              {SEAT_COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.label}
                  onClick={() => setDesiredSeatColor(preset.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2 py-1 text-[11px] font-semibold transition ${
                    desiredSeatColor === preset.id
                      ? 'border-indigo-500 bg-white text-indigo-900 ring-2 ring-indigo-200'
                      : 'border-slate-200 bg-white/80 text-slate-600 hover:bg-white'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/20"
                    style={{ backgroundColor: preset.hex }}
                  />
                  {preset.label.split(' ')[0]}
                </button>
              ))}
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-dashed border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600">
                <input
                  type="color"
                  value={resolveColorHex(desiredSeatColor)}
                  onChange={(e) => setDesiredSeatColor(e.target.value)}
                  className="h-3.5 w-4 cursor-pointer border-0 bg-transparent p-0"
                />
                HEX
              </label>
            </div>

            {/* Desired Comfort Features */}
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {ALL_SEAT_FEATURES.map((feat) => {
                const active = desiredSeatFeatures.includes(feat);
                return (
                  <button
                    key={feat}
                    type="button"
                    onClick={() => toggleDesiredFeature(feat)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {SEAT_FEATURE_ICONS[feat]}
                    <span className="truncate">
                      {SEAT_FEATURE_META[feat].shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Child Seat + Contact Info */}
          <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm">
            <input
              type="checkbox"
              checked={childSeat}
              onChange={(e) => setChildSeat(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <Baby className="h-4 w-4 text-indigo-600" />
            <span className="font-medium text-slate-800">
              Потрібне дитяче автокрісло
            </span>
            <span className="ml-auto text-xs font-bold text-indigo-700">
              +15 €
            </span>
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Контактна особа *
              </label>
              <input
                type="text"
                required
                value={passengerName}
                onChange={(e) => setPassengerName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Телефон *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+380671234567"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Коментар (номер авіарейсу, побажання щодо зупинок)
            </label>
            <textarea
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Напр.: рейс LO764, просимо зустріти з табличкою..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {/* Dynamic Price Calculator */}
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900">
              <Calculator className="h-4 w-4 text-indigo-600" />
              Динамічний розрахунок орієнтовної вартості
            </div>
            <div className="grid grid-cols-2 gap-1 text-xs text-slate-700">
              <span>Базова подача ({activePreset.title}):</span>
              <span className="text-right font-semibold">
                {formatPrice(priceBreakdown.base, 'EUR')}
              </span>
              <span>Міжнародний маршрут ({fromCity || '—'} → {toCity || '—'}):</span>
              <span className="text-right font-semibold">
                +{formatPrice(priceBreakdown.distanceAddon, 'EUR')}
              </span>
              {priceBreakdown.vipAddon > 0 && (
                <>
                  <span>VIP-комплектація салону:</span>
                  <span className="text-right font-semibold">
                    +{formatPrice(priceBreakdown.vipAddon, 'EUR')}
                  </span>
                </>
              )}
              {priceBreakdown.extraLuggage > 0 && (
                <>
                  <span>Додатковий багаж (&gt;6 валіз):</span>
                  <span className="text-right font-semibold">
                    +{formatPrice(priceBreakdown.extraLuggage, 'EUR')}
                  </span>
                </>
              )}
              {priceBreakdown.childSeatFee > 0 && (
                <>
                  <span>Дитяче автокрісло:</span>
                  <span className="text-right font-semibold">
                    +{formatPrice(priceBreakdown.childSeatFee, 'EUR')}
                  </span>
                </>
              )}
            </div>
            <div className="flex items-center justify-between border-t border-indigo-200 pt-2">
              <span className="text-sm font-bold text-indigo-950">
                Разом за все авто (до {activePreset.maxPassengers} пас.):
              </span>
              <span className="text-2xl font-extrabold text-indigo-700">
                {formatPrice(priceBreakdown.total, 'EUR')}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
          >
            {submitting
              ? 'Відправлення заявки...'
              : `Оформити заявку на трансфер (${formatPrice(priceBreakdown.total, 'EUR')})`}
          </button>
        </form>

        {/* Right: Visual Cabin Preview */}
        <aside className="space-y-4 lg:col-span-5">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 text-center">
              <div className="text-sm font-bold text-slate-900">
                {activePreset.modelName}
              </div>
              <div className="text-xs text-slate-500">
                Попередній перегляд салону · {activePreset.maxPassengers} пасажирських місць + водій
              </div>
            </div>

            <CabinMap
              rows={previewLayout.rows}
              cols={previewLayout.cols}
              cells={previewLayout.cells}
              mode="preview"
              cabinTheme={activePreset.defaultTheme}
              vehicleType={activePreset.vehicleType}
              amenities={activePreset.defaultAmenities}
              seatStyle={desiredSeatStyle}
              seatColor={desiredSeatColor}
              seatFeatures={desiredSeatFeatures}
            />

            {desiredSeatFeatures.length > 0 && (
              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-3 space-y-1.5">
                <div className="text-[11px] font-bold text-slate-700">
                  Обрані опції комфорту крісел:
                </div>
                <SeatFeatureBadges features={desiredSeatFeatures} compact />
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* My Transfer Requests Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Мої заявки на індивідуальний трансфер ({myTransfers.length})
            </h2>
            <p className="text-xs text-slate-500">
              Активний акаунт: <strong>{currentUser?.name}</strong>
            </p>
          </div>
        </div>

        {loadingList ? (
          <div className="h-32 animate-pulse rounded-3xl border border-slate-200 bg-white" />
        ) : myTransfers.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            У вас поки немає заявок на індивідуальний трансфер. Заповніть форму вище, щоб
            забронювати авто «від дверей до дверей».
          </div>
        ) : (
          <div className="grid gap-4">
            {myTransfers.map((tr) => (
              <article
                key={tr.id}
                className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                        {tr.code}
                      </span>
                      <StatusBadge variant={tr.status} size="md" />
                      <RouteSegmentPill
                        fromCity={tr.fromCity}
                        toCity={tr.toCity}
                        highlight
                        compact
                      />
                      <span className="text-xs font-semibold text-slate-700">
                        {tr.vehiclePreset}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-2 text-xs text-slate-600 sm:grid-cols-2">
                      <div className="inline-flex items-start gap-1.5">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>
                          <strong>Подача:</strong> {tr.fromCity}, {tr.fromAddress}
                        </span>
                      </div>
                      <div className="inline-flex items-start gap-1.5">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                        <span>
                          <strong>Прибуття:</strong> {tr.toCity}, {tr.toAddress}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {tr.departureDate}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {tr.departureTime}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {tr.passengersCount} пас.
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Briefcase className="h-3.5 w-3.5" />
                        {tr.luggageCount} валіз
                      </span>
                      {tr.childSeat && (
                        <span className="inline-flex items-center gap-1 font-medium text-indigo-700">
                          <Baby className="h-3.5 w-3.5" />
                          Дитяче крісло
                        </span>
                      )}
                    </div>

                    {tr.seatFeatures && tr.seatFeatures.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        {tr.seatStyle && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                            {tr.seatColor && (
                              <span
                                className="h-2.5 w-2.5 rounded-full border border-black/20"
                                style={{ backgroundColor: resolveColorHex(tr.seatColor) }}
                              />
                            )}
                            {SEAT_STYLE_META[tr.seatStyle]?.label}
                          </span>
                        )}
                        <SeatFeatureBadges features={tr.seatFeatures} compact />
                      </div>
                    )}

                    {tr.assignedDriverName && (
                      <div className="inline-flex items-center gap-2 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800">
                        <UserCheck className="h-3.5 w-3.5" />
                        Призначений водій: {tr.assignedDriverName}
                        {tr.assignedDriverPhone && (
                          <span className="inline-flex items-center gap-1 font-normal">
                            <Phone className="h-3 w-3" />
                            {tr.assignedDriverPhone}
                          </span>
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
                    <div className="text-xs text-slate-500">Орієнтовна ціна</div>
                    <div className="text-xl font-extrabold text-slate-900">
                      {formatPrice(tr.estimatedPrice, tr.currency)}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-400">
                      {formatDateTime(tr.createdAt)}
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
