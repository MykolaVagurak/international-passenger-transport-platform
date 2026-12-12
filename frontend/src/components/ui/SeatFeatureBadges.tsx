import React from 'react';
import {
  Armchair,
  Flame,
  Footprints,
  Waves,
  Wind,
  Zap,
} from 'lucide-react';
import { SeatFeature } from '../../types';
import { SEAT_FEATURE_META } from '../../utils/seatCustomization';

export const SEAT_FEATURE_ICONS: Record<SeatFeature, React.ReactNode> = {
  heating: <Flame className="h-3 w-3" />,
  massage: <Waves className="h-3 w-3" />,
  ventilation: <Wind className="h-3 w-3" />,
  footrest: <Footprints className="h-3 w-3" />,
  recline: <Armchair className="h-3 w-3" />,
  usb_c: <Zap className="h-3 w-3" />,
};

export const SEAT_FEATURE_MINI_ICONS: Record<SeatFeature, React.ReactNode> = {
  heating: <Flame className="h-2.5 w-2.5" />,
  massage: <Waves className="h-2.5 w-2.5" />,
  ventilation: <Wind className="h-2.5 w-2.5" />,
  footrest: <Footprints className="h-2.5 w-2.5" />,
  recline: <Armchair className="h-2.5 w-2.5" />,
  usb_c: <Zap className="h-2.5 w-2.5" />,
};

interface SeatFeatureBadgesProps {
  features?: SeatFeature[];
  dark?: boolean;
  compact?: boolean;
}

export const SeatFeatureBadges: React.FC<SeatFeatureBadgesProps> = ({
  features = [],
  dark = false,
  compact = false,
}) => {
  if (!features.length) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {features.map((f) => (
        <span
          key={f}
          title={SEAT_FEATURE_META[f]?.label ?? f}
          className={`inline-flex items-center gap-1 rounded-lg border font-semibold ${
            compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'
          } ${
            dark
              ? 'border-amber-400/30 bg-slate-800/90 text-amber-200'
              : 'border-indigo-200/80 bg-indigo-50/70 text-indigo-800'
          }`}
        >
          {SEAT_FEATURE_ICONS[f]}
          <span>{SEAT_FEATURE_META[f]?.shortLabel ?? f}</span>
        </span>
      ))}
    </div>
  );
};
