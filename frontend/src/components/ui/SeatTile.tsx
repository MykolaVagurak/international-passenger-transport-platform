import React from 'react';
import {
  ArrowDownCircle,
  Check,
  Clock,
  Lock,
  Sparkles,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { CabinTheme, SeatColor, SeatFeature, SeatStyle } from '../../types';
import {
  buildLeatherPalette,
  getSeatColorLabel,
  SEAT_FEATURE_META,
  SEAT_STYLE_META,
} from '../../utils/seatCustomization';
import { SEAT_FEATURE_MINI_ICONS } from './SeatFeatureBadges';

export type SeatTileVisualState =
  | 'available'
  | 'recommended'
  | 'selected'
  | 'locked_by_me'
  | 'locked_by_other'
  | 'occupied'
  | 'disabled'
  | 'boarding_here'
  | 'boarded'
  | 'alighting_here'
  | 'upcoming'
  | 'empty';

export interface SeatTileProps {
  seatNumber: number;
  state: SeatTileVisualState;
  theme?: CabinTheme;
  seatStyle?: SeatStyle;
  seatColor?: SeatColor;
  seatFeatures?: SeatFeature[];
  extraLegroom?: boolean;
  isPartiallyBookedElsewhere?: boolean;
  subtitle?: string;
  tooltip?: string;
  interactive?: boolean;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

interface LedGlowSpec {
  borderColor: string;
  glowShadow: string;
  ledBarColor: string;
  muted?: boolean;
  elevated?: boolean;
}

function resolveLedGlow(
  state: SeatTileVisualState,
  theme: CabinTheme
): LedGlowSpec {
  const isDark = theme === 'vip_dark';

  switch (state) {
    case 'available':
      return {
        borderColor: isDark ? 'rgba(45, 212, 191, 0.78)' : 'rgba(16, 185, 129, 0.72)',
        glowShadow: isDark
          ? '0 0 14px rgba(34, 211, 238, 0.32), 0 6px 10px rgba(0, 0, 0, 0.55)'
          : '0 0 10px rgba(16, 185, 129, 0.28), 0 5px 8px rgba(15, 23, 42, 0.16)',
        ledBarColor: isDark ? '#22d3ee' : '#10b981',
      };
    case 'recommended':
      return {
        borderColor: '#f59e0b',
        glowShadow:
          '0 0 16px rgba(245, 158, 11, 0.65), 0 6px 12px rgba(245, 158, 11, 0.28)',
        ledBarColor: '#fbbf24',
        elevated: true,
      };
    case 'selected':
    case 'locked_by_me':
      return {
        borderColor: isDark ? '#fbbf24' : '#6366f1',
        glowShadow: isDark
          ? '0 0 20px rgba(251, 191, 36, 0.75), 0 8px 14px rgba(0, 0, 0, 0.6)'
          : '0 0 18px rgba(99, 102, 241, 0.72), 0 8px 14px rgba(79, 70, 229, 0.35)',
        ledBarColor: isDark ? '#fde047' : '#818cf8',
        elevated: true,
      };
    case 'locked_by_other':
      return {
        borderColor: '#f59e0b',
        glowShadow: '0 0 12px rgba(245, 158, 11, 0.45)',
        ledBarColor: '#f59e0b',
        muted: true,
      };
    case 'occupied':
      return {
        borderColor: isDark ? 'rgba(71, 85, 105, 0.6)' : 'rgba(148, 163, 184, 0.7)',
        glowShadow: '0 2px 4px rgba(15, 23, 42, 0.12)',
        ledBarColor: 'rgba(148, 163, 184, 0.4)',
        muted: true,
      };
    case 'disabled':
      return {
        borderColor: 'rgba(239, 68, 68, 0.85)',
        glowShadow: '0 0 14px rgba(239, 68, 68, 0.45)',
        ledBarColor: '#ef4444',
        muted: true,
      };
    case 'boarding_here':
      return {
        borderColor: '#3b82f6',
        glowShadow: '0 0 14px rgba(59, 130, 246, 0.55)',
        ledBarColor: '#60a5fa',
        elevated: true,
      };
    case 'boarded':
      return {
        borderColor: '#10b981',
        glowShadow: '0 0 14px rgba(16, 185, 129, 0.55)',
        ledBarColor: '#34d399',
      };
    case 'alighting_here':
      return {
        borderColor: '#a855f7',
        glowShadow: '0 0 12px rgba(168, 85, 247, 0.5)',
        ledBarColor: '#c084fc',
      };
    case 'upcoming':
      return {
        borderColor: '#38bdf8',
        glowShadow: '0 0 8px rgba(56, 189, 248, 0.35)',
        ledBarColor: '#38bdf8',
      };
    default:
      return {
        borderColor: 'rgba(148, 163, 184, 0.45)',
        glowShadow: 'none',
        ledBarColor: 'transparent',
      };
  }
}

export const SeatTile: React.FC<SeatTileProps> = ({
  seatNumber,
  state,
  theme = 'classic',
  seatStyle = 'standard',
  seatColor = 'navy',
  seatFeatures = [],
  extraLegroom = false,
  isPartiallyBookedElsewhere = false,
  subtitle,
  tooltip,
  interactive = true,
  size = 'md',
  onClick,
  onMouseEnter,
  onMouseLeave,
}) => {
  const isBlocked =
    !interactive ||
    state === 'occupied' ||
    state === 'locked_by_other' ||
    state === 'disabled';

  const is3D =
    seatStyle === 'futuristic_3d' ||
    seatStyle === 'vip_captain' ||
    seatStyle === 'ergo_sport';

  const leather = buildLeatherPalette(seatColor);
  const led = resolveLedGlow(state, theme);

  const hasFootrest = seatFeatures.includes('footrest');
  const visibleFeatures = seatFeatures.slice(0, 3);
  const overflowFeatures = Math.max(0, seatFeatures.length - 3);

  const sizeClass =
    size === 'sm'
      ? 'h-14 min-w-[48px]'
      : size === 'lg'
      ? 'h-[82px] min-w-[74px]'
      : is3D
      ? 'h-[72px] min-w-[60px]'
      : 'h-[62px] min-w-[54px]';

  // Rich default tooltip combining style, upholstery color, and comfort features
  const computedTooltip =
    tooltip ??
    [
      `Крісло №${seatNumber}`,
      SEAT_STYLE_META[seatStyle]?.label,
      getSeatColorLabel(seatColor),
      seatFeatures.length > 0
        ? seatFeatures.map((f) => SEAT_FEATURE_META[f].shortLabel).join(' • ')
        : null,
    ]
      .filter(Boolean)
      .join(' | ');

  const backrestGradient =
    seatStyle === 'futuristic_3d'
      ? `radial-gradient(ellipse at 50% 18%, ${leather.light} 0%, ${leather.mid} 55%, ${leather.dark} 100%)`
      : seatStyle === 'vip_captain'
      ? `linear-gradient(160deg, ${leather.light} 0%, ${leather.mid} 48%, ${leather.dark} 100%)`
      : seatStyle === 'ergo_sport'
      ? `linear-gradient(90deg, ${leather.dark} 0%, ${leather.light} 28%, ${leather.mid} 50%, ${leather.light} 72%, ${leather.dark} 100%)`
      : `linear-gradient(180deg, ${leather.light} 0%, ${leather.mid} 65%, ${leather.dark} 100%)`;

  const cushionLipGradient = `linear-gradient(180deg, ${leather.dark} 0%, ${leather.deepShadow} 100%)`;

  return (
    <div className={`seat-3d-stage relative flex items-center justify-center ${sizeClass}`}>
      <button
        type="button"
        onClick={onClick}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        disabled={isBlocked && !onClick}
        title={computedTooltip}
        className={`seat-3d-shell group relative flex h-full w-full flex-col items-center justify-between pt-2 pb-1 transition-all select-none ${
          interactive && onClick ? 'seat-3d-interactive cursor-pointer' : ''
        } ${led.elevated ? 'seat-3d-elevated' : ''}`}
        style={{
          filter:
            state === 'occupied'
              ? 'saturate(0.28) brightness(0.76) opacity(0.62)'
              : state === 'disabled'
              ? 'saturate(0.35) brightness(0.8)'
              : state === 'locked_by_other'
              ? 'saturate(0.65) opacity(0.85)'
              : undefined,
        }}
      >
        {/* Sculpted Headrest (Winged for 3D / Captain / Sport) */}
        <span
          className={`absolute top-0 z-20 border transition-all ${
            seatStyle === 'futuristic_3d'
              ? 'h-2.5 w-9 rounded-t-xl rounded-b-sm'
              : seatStyle === 'vip_captain'
              ? 'h-2.5 w-10 rounded-t-lg rounded-b-md'
              : seatStyle === 'ergo_sport'
              ? 'h-2.5 w-7 rounded-t-full'
              : 'h-2 w-7 rounded-t-full'
          }`}
          style={{
            background: `linear-gradient(180deg, ${leather.light} 0%, ${leather.dark} 100%)`,
            borderColor: led.borderColor,
            boxShadow: `inset 0 1px 1px rgba(255,255,255,0.35)`,
          }}
        />

        {/* Relief Armrests (thicker for VIP Captain & Futuristic 3D) */}
        <span
          className={`absolute bottom-2.5 left-0 z-10 rounded-l-md border ${
            seatStyle === 'vip_captain' || seatStyle === 'futuristic_3d'
              ? 'h-8 w-2'
              : 'h-6 w-1.5'
          }`}
          style={{
            background: `linear-gradient(180deg, ${leather.light} 0%, ${leather.deepShadow} 100%)`,
            borderColor: leather.border,
          }}
        />
        <span
          className={`absolute bottom-2.5 right-0 z-10 rounded-r-md border ${
            seatStyle === 'vip_captain' || seatStyle === 'futuristic_3d'
              ? 'h-8 w-2'
              : 'h-6 w-1.5'
          }`}
          style={{
            background: `linear-gradient(180deg, ${leather.light} 0%, ${leather.deepShadow} 100%)`,
            borderColor: leather.border,
          }}
        />

        {/* Main 3D Contoured Seat Body */}
        <div
          className={`relative z-10 flex h-full w-[calc(100%-8px)] flex-col items-center justify-between overflow-hidden border-2 px-1 pt-1 pb-1 ${
            seatStyle === 'futuristic_3d'
              ? 'rounded-t-2xl rounded-b-xl'
              : seatStyle === 'vip_captain'
              ? 'rounded-t-xl rounded-b-xl'
              : seatStyle === 'ergo_sport'
              ? 'rounded-t-[1.25rem] rounded-b-lg'
              : 'rounded-t-xl rounded-b-lg'
          }`}
          style={{
            background: backrestGradient,
            borderColor: led.borderColor,
            borderStyle: state === 'disabled' ? 'dashed' : 'solid',
            boxShadow: `${led.glowShadow}, inset 0 2px 4px rgba(255,255,255,0.22), inset 0 -6px 8px rgba(0,0,0,0.28)`,
            color: leather.textColor,
          }}
        >
          {/* SVG Silhouette Details: Bolsters, Quilted Stitching, Sport Cutouts */}
          <svg
            viewBox="0 0 60 60"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {seatStyle === 'futuristic_3d' && (
              <>
                <path
                  d="M9 8 Q14 30 9 50 M51 8 Q46 30 51 50"
                  fill="none"
                  stroke={leather.stitch}
                  strokeWidth="1.5"
                />
                <path
                  d="M16 14 H44 M14 44 H46"
                  fill="none"
                  stroke={leather.stitch}
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
              </>
            )}
            {seatStyle === 'vip_captain' && (
              <path
                d="M12 10 L48 46 M48 10 L12 46 M30 6 L52 28 L30 50 L8 28 Z"
                fill="none"
                stroke={leather.stitch}
                strokeWidth="0.9"
              />
            )}
            {seatStyle === 'ergo_sport' && (
              <>
                <rect
                  x="16"
                  y="7"
                  width="9"
                  height="4"
                  rx="2"
                  fill="rgba(0,0,0,0.35)"
                />
                <rect
                  x="35"
                  y="7"
                  width="9"
                  height="4"
                  rx="2"
                  fill="rgba(0,0,0,0.35)"
                />
                <path
                  d="M8 12 L13 52 M52 12 L47 52"
                  fill="none"
                  stroke={leather.stitch}
                  strokeWidth="1.6"
                />
              </>
            )}
          </svg>

          {/* Top Row: XL Tag */}
          <div className="relative z-10 flex w-full items-center justify-between px-0.5 leading-none">
            {extraLegroom && state !== 'disabled' ? (
              <span
                className="rounded bg-black/25 px-1 py-0.5 text-[7px] font-black tracking-tight text-amber-200"
                title="Додатковий простір для ніг"
              >
                XL
              </span>
            ) : (
              <span />
            )}
            {isPartiallyBookedElsewhere &&
              (state === 'available' || state === 'recommended') && (
                <span
                  className="h-1.5 w-1.5 rounded-full bg-cyan-300 shadow"
                  title="Доступне для стиковки сегментів"
                />
              )}
          </div>

          {/* Center: Seat Number */}
          <div className="relative z-10 flex flex-col items-center">
            <span className="text-sm font-black leading-none drop-shadow-sm">
              {seatNumber}
            </span>
            {subtitle && (
              <span
                className="mt-0.5 max-w-[46px] truncate text-[8px] font-bold leading-none"
                style={{ color: leather.mutedTextColor }}
              >
                {subtitle}
              </span>
            )}
          </div>

          {/* Bottom Row: Micro Comfort Feature Icons */}
          <div className="relative z-10 flex items-center justify-center gap-0.5">
            {visibleFeatures.map((feat) => (
              <span
                key={feat}
                title={SEAT_FEATURE_META[feat].label}
                className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-black/25 text-white/95"
              >
                {SEAT_FEATURE_MINI_ICONS[feat]}
              </span>
            ))}
            {overflowFeatures > 0 && (
              <span className="rounded-full bg-black/30 px-1 text-[7px] font-bold text-white">
                +{overflowFeatures}
              </span>
            )}
          </div>

          {/* Subtle LED Ambient Strip along front cushion edge */}
          <span
            className="pointer-events-none absolute inset-x-2 bottom-0 h-[2.5px] rounded-full opacity-90"
            style={{ backgroundColor: led.ledBarColor }}
          />
        </div>

        {/* 3D Extruded Cushion Lip / Retractable Footrest (Ottoman) */}
        <div
          className={`relative z-0 -mt-1 rounded-b-lg border-x border-b transition-all ${
            hasFootrest ? 'h-2.5 w-[78%]' : 'h-1.5 w-[72%]'
          }`}
          style={{
            background: cushionLipGradient,
            borderColor: leather.border,
            boxShadow: '0 3px 5px rgba(0, 0, 0, 0.25)',
          }}
        />

        {/* Corner Status Badges (Outside overflow-hidden for crisp elevation) */}
        {state === 'recommended' && (
          <span
            className="absolute -top-1 -right-1 z-30 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-white shadow-md"
            title="Рекомендовано алгоритмом Best-Fit"
          >
            <Sparkles className="h-2.5 w-2.5" />
          </span>
        )}

        {(state === 'locked_by_me' || state === 'locked_by_other') && (
          <span className="absolute -top-1 -right-1 z-30 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900 text-amber-300 shadow-md">
            <Lock className="h-2.5 w-2.5" />
          </span>
        )}

        {state === 'disabled' && (
          <span className="absolute -top-1 -right-1 z-30 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-white shadow-md">
            <Wrench className="h-2.5 w-2.5" />
          </span>
        )}

        {state === 'boarded' && (
          <span className="absolute -top-1 -right-1 z-30 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-white shadow">
            <Check className="h-2.5 w-2.5" />
          </span>
        )}

        {state === 'boarding_here' && (
          <span className="absolute -top-1 -right-1 z-30 flex h-4 w-4 items-center justify-center rounded-full bg-blue-600 text-white shadow">
            <UserCheck className="h-2.5 w-2.5" />
          </span>
        )}

        {state === 'alighting_here' && (
          <span className="absolute -top-1 -right-1 z-30 flex h-4 w-4 items-center justify-center rounded-full bg-purple-600 text-white shadow">
            <ArrowDownCircle className="h-2.5 w-2.5" />
          </span>
        )}

        {state === 'upcoming' && (
          <span className="absolute -top-1 -right-1 z-30 flex h-4 w-4 items-center justify-center rounded-full bg-sky-500 text-white shadow">
            <Clock className="h-2.5 w-2.5" />
          </span>
        )}
      </button>
    </div>
  );
};
