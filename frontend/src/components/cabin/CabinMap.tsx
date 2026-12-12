import React, { useState } from 'react';
import {
  Briefcase,
  DoorOpen,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import {
  CabinCell,
  CabinTheme,
  DriverSeatCell,
  EnrichedCabinCell,
  SeatColor,
  SeatFeature,
  SeatStyle,
  VehicleAmenity,
  VehicleType,
} from '../../types';
import {
  getSeatColorLabel,
  resolveColorHex,
  resolveEffectiveSeatDesign,
  SEAT_FEATURE_META,
  SEAT_STYLE_META,
} from '../../utils/seatCustomization';
import { VEHICLE_TYPE_LABELS } from '../../utils/vehiclePresets';
import { AmenitiesBadges } from '../ui/AmenitiesBadges';
import { SeatFeatureBadges } from '../ui/SeatFeatureBadges';
import { SeatTile, SeatTileVisualState } from '../ui/SeatTile';

export const SteeringWheelIcon: React.FC<{ className?: string }> = ({
  className = 'h-4 w-4',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="2.2" />
    <path d="M12 14.2V21" />
    <path d="M3.5 10.5L9.8 11.7" />
    <path d="M20.5 10.5L14.2 11.7" />
  </svg>
);

interface CabinMapProps {
  rows: number;
  cols: number;
  cells: Array<EnrichedCabinCell | DriverSeatCell | CabinCell>;
  mode: 'passenger' | 'dispatcher' | 'driver' | 'preview';
  cabinTheme?: CabinTheme;
  vehicleType?: VehicleType;
  amenities?: VehicleAmenity[];
  seatStyle?: SeatStyle;
  seatColor?: SeatColor;
  seatFeatures?: SeatFeature[];
  selectedSeatNumber?: number | null;
  onSeatClick?: (cell: EnrichedCabinCell | DriverSeatCell | CabinCell) => void;
  onSeatHover?: (cell: (EnrichedCabinCell | DriverSeatCell | CabinCell) | null) => void;
}

const THEME_STYLES: Record<
  CabinTheme,
  {
    chassis: string;
    windshield: string;
    windshieldText: string;
    mirror: string;
    interior: string;
    aisle: string;
    table: string;
    luggage: string;
    wc: string;
    door: string;
    driverCell: string;
    bumper: string;
    legendText: string;
    inspectorBox: string;
  }
> = {
  classic: {
    chassis: 'border-slate-300 bg-gradient-to-b from-slate-100 via-white to-slate-100',
    windshield: 'bg-gradient-to-b from-sky-200/80 to-sky-100/50 border-sky-300/80',
    windshieldText: 'text-slate-700',
    mirror: 'bg-slate-300 border-slate-400',
    interior: 'bg-slate-100/70 border-slate-200',
    aisle: 'bg-slate-200/50 text-slate-400',
    table: 'border-amber-300 bg-amber-50 text-amber-800',
    luggage: 'border-slate-300 bg-slate-200/75 text-slate-700',
    wc: 'border-cyan-300 bg-cyan-50 text-cyan-800',
    door: 'border-dashed border-sky-300 bg-sky-50/80 text-sky-700',
    driverCell: 'border-slate-300 bg-slate-200 text-slate-700',
    bumper: 'bg-slate-200/80 border-slate-300 text-slate-500',
    legendText: 'text-slate-600',
    inspectorBox: 'border-slate-200 bg-white/95 text-slate-800',
  },
  vip_dark: {
    chassis: 'border-amber-500/50 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 shadow-xl',
    windshield: 'bg-gradient-to-b from-slate-700/90 to-slate-800/80 border-amber-400/40',
    windshieldText: 'text-amber-200',
    mirror: 'bg-slate-800 border-amber-500/50',
    interior: 'bg-slate-900/90 border-slate-800',
    aisle: 'bg-slate-950/60 text-slate-600',
    table: 'border-amber-500/40 bg-amber-950/60 text-amber-300',
    luggage: 'border-slate-700 bg-slate-800/90 text-slate-300',
    wc: 'border-cyan-500/40 bg-cyan-950/60 text-cyan-300',
    door: 'border-dashed border-amber-400/50 bg-slate-800/80 text-amber-300',
    driverCell: 'border-amber-500/40 bg-slate-800 text-amber-300',
    bumper: 'bg-slate-800 border-slate-700 text-amber-200/80',
    legendText: 'text-slate-300',
    inspectorBox: 'border-amber-500/35 bg-slate-900/95 text-slate-100',
  },
  comfort_blue: {
    chassis: 'border-sky-400 bg-gradient-to-b from-sky-100 via-sky-50/70 to-blue-100/90 shadow-md',
    windshield: 'bg-gradient-to-b from-sky-600 to-blue-700 border-sky-300',
    windshieldText: 'text-white',
    mirror: 'bg-sky-600 border-sky-700',
    interior: 'bg-sky-50/70 border-sky-200',
    aisle: 'bg-sky-100/70 text-sky-400',
    table: 'border-amber-300 bg-amber-50 text-amber-800',
    luggage: 'border-sky-300 bg-sky-100/90 text-sky-800',
    wc: 'border-cyan-300 bg-cyan-50 text-cyan-800',
    door: 'border-dashed border-sky-400 bg-sky-100/80 text-sky-800',
    driverCell: 'border-sky-400 bg-sky-600 text-white',
    bumper: 'bg-sky-200/80 border-sky-300 text-sky-800',
    legendText: 'text-sky-900',
    inspectorBox: 'border-sky-200 bg-white/95 text-slate-800',
  },
};

function resolveSeatState(
  cell: EnrichedCabinCell | DriverSeatCell | CabinCell,
  mode: 'passenger' | 'dispatcher' | 'driver' | 'preview',
  selectedSeatNumber?: number | null
): SeatTileVisualState {
  if (cell.disabled) return 'disabled';
  if (mode === 'preview') return 'available';

  if (mode === 'driver') {
    const dc = cell as DriverSeatCell;
    if (selectedSeatNumber === cell.seatNumber) return 'selected';
    return dc.boardingState ?? 'empty';
  }

  const ec = cell as EnrichedCabinCell;
  if (selectedSeatNumber === cell.seatNumber && ec.availability === 'available') {
    return 'selected';
  }
  if (ec.availability === 'locked_by_me') return 'locked_by_me';
  if (ec.availability === 'locked_by_other') return 'locked_by_other';
  if (ec.availability === 'occupied') return 'occupied';
  if (ec.availability === 'available' && ec.isRecommended && mode === 'passenger') {
    return 'recommended';
  }
  return ec.availability ?? 'available';
}

function buildSeatTooltip(
  cell: EnrichedCabinCell | DriverSeatCell | CabinCell,
  mode: 'passenger' | 'dispatcher' | 'driver' | 'preview',
  design: { seatStyle: SeatStyle; seatColor: SeatColor; seatFeatures: SeatFeature[] }
): string {
  const styleLabel = SEAT_STYLE_META[design.seatStyle]?.label ?? design.seatStyle;
  const colorLabel = getSeatColorLabel(design.seatColor);
  const featuresStr =
    design.seatFeatures.length > 0
      ? design.seatFeatures.map((f) => SEAT_FEATURE_META[f].shortLabel).join(' • ')
      : null;

  if (cell.disabled) {
    return `Крісло №${cell.seatNumber} — Несправне${
      cell.disabledReason ? `: ${cell.disabledReason}` : ''
    }`;
  }
  if (mode === 'preview') {
    return [
      `Місце №${cell.seatNumber}`,
      styleLabel,
      colorLabel,
      featuresStr,
    ]
      .filter(Boolean)
      .join(' | ');
  }
  if (mode === 'driver') {
    const dc = cell as DriverSeatCell;
    if (dc.activeTicket) {
      return `Крісло №${cell.seatNumber}: ${dc.activeTicket.passengerName} (${dc.activeTicket.bookingCode}) — ${dc.activeTicket.fromCity} → ${dc.activeTicket.toCity}`;
    }
    if (dc.alightingTicket) {
      return `Крісло №${cell.seatNumber}: висадка ${dc.alightingTicket.passengerName} (${dc.alightingTicket.bookingCode})`;
    }
    return `Крісло №${cell.seatNumber} — вільне на цій зупинці`;
  }

  const ec = cell as EnrichedCabinCell;
  const parts: string[] = [
    `Крісло №${cell.seatNumber} (${styleLabel}, ${colorLabel})`,
  ];
  if (featuresStr) parts.push(featuresStr);
  if (ec.optimizationReasons && ec.optimizationReasons.length > 0) {
    parts.push(`Best-Fit: ${ec.optimizationReasons[0]}`);
  }
  if (ec.occupiedIntervals && ec.occupiedIntervals.length > 0) {
    const segs = ec.occupiedIntervals
      .map((iv) => `${iv.fromCity}→${iv.toCity}${iv.type === 'lock' ? ' (блок)' : ''}`)
      .join(', ');
    parts.push(`Зайняті відрізки: ${segs}`);
  }
  return parts.join(' • ');
}

export const CabinMap: React.FC<CabinMapProps> = ({
  rows,
  cols,
  cells,
  mode,
  cabinTheme = 'classic',
  vehicleType = 'coach',
  amenities,
  seatStyle,
  seatColor,
  seatFeatures,
  selectedSeatNumber,
  onSeatClick,
  onSeatHover,
}) => {
  const [hoveredCell, setHoveredCell] = useState<
    (EnrichedCabinCell | DriverSeatCell | CabinCell) | null
  >(null);

  const theme = THEME_STYLES[cabinTheme] ?? THEME_STYLES.classic;
  const isCompactVehicle = vehicleType !== 'coach' || cols <= 3;
  const hasExplicitDriverCell = cells.some((c) => c.type === 'driver');
  const hasRearLuggage = cells.some((c) => c.type === 'luggage');

  const layoutDefaults = {
    vehicleType,
    seatStyle,
    seatColor,
    seatFeatures,
  };

  const cellMap = new Map<string, EnrichedCabinCell | DriverSeatCell | CabinCell>();
  for (const c of cells) {
    cellMap.set(`${c.row}:${c.col}`, c);
  }

  const gridItems: Array<{
    key: string;
    cell: EnrichedCabinCell | DriverSeatCell | CabinCell | null;
  }> = [];

  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      gridItems.push({
        key: `${r}:${c}`,
        cell: cellMap.get(`${r}:${c}`) ?? null,
      });
    }
  }

  const hoveredDesign =
    hoveredCell && hoveredCell.type === 'seat'
      ? resolveEffectiveSeatDesign(hoveredCell, layoutDefaults)
      : null;

  return (
    <div
      className={`relative mx-auto w-full ${
        isCompactVehicle ? 'max-w-[355px]' : 'max-w-[450px]'
      }`}
    >
      {/* Decorative Side Mirrors */}
      <div
        className={`pointer-events-none absolute top-14 -left-2.5 h-8 w-2.5 rounded-l-lg border ${theme.mirror}`}
      />
      <div
        className={`pointer-events-none absolute top-14 -right-2.5 h-8 w-2.5 rounded-r-lg border ${theme.mirror}`}
      />

      {/* Stylized Vehicle Body Shell */}
      <div
        className={`relative overflow-hidden rounded-t-[3rem] rounded-b-[2rem] border-2 px-4 pt-3 pb-4 shadow-sm sm:px-5 ${theme.chassis}`}
      >
        {/* Headlight accents */}
        <div className="mb-2 flex items-center justify-between px-6">
          <span className="h-1.5 w-8 rounded-full bg-amber-300/90 shadow-sm" />
          <span
            className={`text-[10px] font-bold uppercase tracking-wider ${
              cabinTheme === 'vip_dark' ? 'text-amber-300/80' : 'text-slate-400'
            }`}
          >
            {VEHICLE_TYPE_LABELS[vehicleType] ?? 'Транспорт'}
          </span>
          <span className="h-1.5 w-8 rounded-full bg-amber-300/90 shadow-sm" />
        </div>

        {/* Panoramic Front Windshield */}
        <div
          className={`mb-3 flex items-center justify-between rounded-t-[2rem] rounded-b-xl border px-4 py-2.5 text-xs font-semibold ${theme.windshield} ${theme.windshieldText}`}
        >
          <span className="inline-flex items-center gap-1.5">
            <SteeringWheelIcon className="h-4 w-4" />
            {hasExplicitDriverCell ? 'Лобове скло' : 'Водій · Кабіна'}
          </span>
          <span className="rounded-full bg-black/10 px-2 py-0.5 font-mono text-[10px]">
            {rows}×{cols}
          </span>
        </div>

        {/* Amenities Strip */}
        {amenities && amenities.length > 0 && (
          <div className="mb-3 flex justify-center">
            <AmenitiesBadges
              amenities={amenities}
              dark={cabinTheme === 'vip_dark'}
              compact
            />
          </div>
        )}

        {/* Cabin Interior Grid */}
        <div className={`rounded-2xl border p-3 ${theme.interior}`}>
          <div
            className="grid gap-2.5"
            style={{
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            }}
          >
            {gridItems.map(({ key, cell }) => {
              if (!cell || cell.type === 'empty') {
                return <div key={key} className="h-[68px]" />;
              }

              if (cell.type === 'aisle') {
                return (
                  <div
                    key={key}
                    className={`flex h-[68px] items-center justify-center rounded-lg text-[9px] font-semibold uppercase tracking-wider select-none ${theme.aisle}`}
                  >
                    {cell.row === 1 || cell.row === 2 ? 'прохід' : '·'}
                  </div>
                );
              }

              if (cell.type === 'table') {
                return (
                  <div
                    key={key}
                    title="Столик у салоні"
                    className={`flex h-[68px] flex-col items-center justify-center rounded-xl border ${theme.table}`}
                  >
                    <UtensilsCrossed className="h-4 w-4" />
                    <span className="mt-0.5 text-[10px] font-semibold">
                      {cell.label || 'Столик'}
                    </span>
                  </div>
                );
              }

              if (cell.type === 'luggage') {
                return (
                  <div
                    key={key}
                    title="Багажна зона"
                    className={`flex h-[68px] flex-col items-center justify-center rounded-xl border ${theme.luggage}`}
                  >
                    <Briefcase className="h-4 w-4" />
                    <span className="mt-0.5 text-[10px] font-semibold">
                      {cell.label || 'Багаж'}
                    </span>
                  </div>
                );
              }

              if (cell.type === 'wc') {
                return (
                  <div
                    key={key}
                    title="Санвузол (WC)"
                    className={`flex h-[68px] flex-col items-center justify-center rounded-xl border ${theme.wc}`}
                  >
                    <span className="text-xs font-extrabold">WC</span>
                  </div>
                );
              }

              if (cell.type === 'door') {
                return (
                  <div
                    key={key}
                    title={cell.label || 'Зсувні / вхідні двері'}
                    className={`flex h-[68px] flex-col items-center justify-center rounded-xl border px-1 text-center ${theme.door}`}
                  >
                    <DoorOpen className="h-4 w-4" />
                    <span className="mt-0.5 text-[9px] font-semibold leading-tight">
                      {cell.label || 'Двері'}
                    </span>
                  </div>
                );
              }

              if (cell.type === 'driver') {
                return (
                  <div
                    key={key}
                    title="Місце водія"
                    className={`flex h-[68px] flex-col items-center justify-center rounded-xl border ${theme.driverCell}`}
                  >
                    <SteeringWheelIcon className="h-5 w-5" />
                    <span className="mt-0.5 text-[9px] font-bold">Водій</span>
                  </div>
                );
              }

              // type === 'seat'
              const state = resolveSeatState(cell, mode, selectedSeatNumber);
              const design = resolveEffectiveSeatDesign(cell, layoutDefaults);
              const ec = cell as EnrichedCabinCell;
              const dc = cell as DriverSeatCell;

              const canClick =
                mode !== 'preview' &&
                Boolean(onSeatClick) &&
                (mode === 'dispatcher' ||
                  mode === 'driver' ||
                  state === 'available' ||
                  state === 'recommended' ||
                  state === 'selected' ||
                  state === 'locked_by_me');

              const subtitle =
                mode === 'driver' && dc.activeTicket
                  ? dc.activeTicket.bookingCode.replace('INT-', '#')
                  : mode === 'dispatcher' &&
                    ec.occupiedIntervals &&
                    ec.occupiedIntervals.length > 0
                  ? `${ec.occupiedIntervals.length} сегм.`
                  : undefined;

              return (
                <SeatTile
                  key={key}
                  seatNumber={cell.seatNumber ?? 0}
                  state={state}
                  theme={cabinTheme}
                  seatStyle={design.seatStyle}
                  seatColor={design.seatColor}
                  seatFeatures={design.seatFeatures}
                  extraLegroom={cell.extraLegroom}
                  isPartiallyBookedElsewhere={ec.isPartiallyBookedElsewhere}
                  subtitle={subtitle}
                  tooltip={buildSeatTooltip(cell, mode, design)}
                  interactive={canClick || mode === 'preview'}
                  onClick={
                    canClick && onSeatClick ? () => onSeatClick(cell) : undefined
                  }
                  onMouseEnter={() => {
                    setHoveredCell(cell);
                    onSeatHover?.(cell);
                  }}
                  onMouseLeave={() => {
                    setHoveredCell(null);
                    onSeatHover?.(null);
                  }}
                />
              );
            })}
          </div>
        </div>

        {/* Live Hovered Seat Details Card */}
        {hoveredCell && hoveredCell.type === 'seat' && hoveredDesign && (
          <div
            className={`mt-3 rounded-2xl border p-3 text-xs shadow-sm transition-all ${theme.inspectorBox}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold">
                <span
                  className="h-3.5 w-3.5 rounded-full border border-white/40 shadow-sm"
                  style={{ backgroundColor: resolveColorHex(hoveredDesign.seatColor) }}
                />
                <span>
                  Крісло №{hoveredCell.seatNumber} ·{' '}
                  {SEAT_STYLE_META[hoveredDesign.seatStyle].label}
                </span>
              </div>
              <span className="text-[10px] opacity-75">
                {getSeatColorLabel(hoveredDesign.seatColor)}
              </span>
            </div>
            {hoveredDesign.seatFeatures.length > 0 ? (
              <div className="mt-2">
                <SeatFeatureBadges
                  features={hoveredDesign.seatFeatures}
                  dark={cabinTheme === 'vip_dark'}
                  compact
                />
              </div>
            ) : (
              <div className="mt-1 text-[11px] opacity-70">
                Базова комплектація крісла
              </div>
            )}
          </div>
        )}

        {/* Rear Bumper / Trunk Indicator */}
        <div
          className={`mt-3 flex items-center justify-center gap-1.5 rounded-b-2xl rounded-t-lg border px-3 py-1.5 text-[10px] font-semibold ${theme.bumper}`}
        >
          <Briefcase className="h-3 w-3" />
          {hasRearLuggage
            ? 'Задній багажний відсік'
            : 'Задня частина салону'}
        </div>

        {/* LED Contour Status Legend */}
        {mode !== 'preview' ? (
          <div className="mt-3.5 border-t border-slate-500/15 pt-3">
            {mode === 'driver' ? (
              <div
                className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[11px] ${theme.legendText}`}
              >
                <LegendLed color="#3b82f6" label="Сідає тут" />
                <LegendLed color="#10b981" label="У салоні" />
                <LegendLed color="#a855f7" label="Виходить" />
                <LegendLed color="#38bdf8" label="Наступні зуп." />
                <LegendLed color="#ef4444" label="Несправне" />
              </div>
            ) : (
              <div
                className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[11px] ${theme.legendText}`}
              >
                <LegendLed
                  color={cabinTheme === 'vip_dark' ? '#22d3ee' : '#10b981'}
                  label="Вільне"
                />
                {mode === 'passenger' && (
                  <LegendLed color="#f59e0b" label="Best-Fit" />
                )}
                <LegendLed
                  color={cabinTheme === 'vip_dark' ? '#fbbf24' : '#6366f1'}
                  label="Моє / обране"
                />
                <LegendLed color="#d97706" label="TTL-блок" />
                <LegendLed color="#94a3b8" label="Зайняте" />
                <LegendLed color="#ef4444" label="Несправне" />
              </div>
            )}
          </div>
        ) : (
          <div
            className={`mt-2.5 flex items-center justify-center gap-1.5 text-[11px] ${theme.legendText}`}
          >
            <Sparkles className="h-3 w-3 text-amber-400" />
            Наведіть на крісло, щоб переглянути його опції комфорту
          </div>
        )}
      </div>
    </div>
  );
};

const LegendLed: React.FC<{ color: string; label: string }> = ({
  color,
  label,
}) => (
  <span className="inline-flex items-center gap-1.5">
    <span
      className="h-2.5 w-2.5 rounded-full"
      style={{ backgroundColor: color, boxShadow: `0 0 6px ${color}` }}
    />
    {label}
  </span>
);
