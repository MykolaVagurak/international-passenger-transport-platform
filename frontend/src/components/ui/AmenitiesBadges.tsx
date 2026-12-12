import React from 'react';
import {
  Armchair,
  Briefcase,
  PlugZap,
  Snowflake,
  UtensilsCrossed,
  Wifi,
} from 'lucide-react';
import { VehicleAmenity } from '../../types';
import { AMENITY_META } from '../../utils/vehiclePresets';

const AMENITY_ICONS: Record<VehicleAmenity, React.ReactNode> = {
  wifi: <Wifi className="h-3 w-3" />,
  ac: <Snowflake className="h-3 w-3" />,
  usb: <PlugZap className="h-3 w-3" />,
  reclining: <Armchair className="h-3 w-3" />,
  luggage: <Briefcase className="h-3 w-3" />,
  table: <UtensilsCrossed className="h-3 w-3" />,
};

interface AmenitiesBadgesProps {
  amenities?: VehicleAmenity[];
  dark?: boolean;
  compact?: boolean;
}

export const AmenitiesBadges: React.FC<AmenitiesBadgesProps> = ({
  amenities = [],
  dark = false,
  compact = false,
}) => {
  if (!amenities.length) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {amenities.map((a) => (
        <span
          key={a}
          title={AMENITY_META[a]?.label ?? a}
          className={`inline-flex items-center gap-1 rounded-lg border font-medium ${
            compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'
          } ${
            dark
              ? 'border-amber-400/25 bg-slate-800/90 text-amber-200'
              : 'border-slate-200 bg-slate-50 text-slate-600'
          }`}
        >
          {AMENITY_ICONS[a]}
          <span>{AMENITY_META[a]?.shortLabel ?? a}</span>
        </span>
      ))}
    </div>
  );
};
