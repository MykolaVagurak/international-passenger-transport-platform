import React from 'react';
import { ArrowRight, MapPin } from 'lucide-react';

interface RouteSegmentPillProps {
  fromCity: string;
  toCity: string;
  fromCountry?: string;
  toCountry?: string;
  fromIndex?: number;
  toIndex?: number;
  totalStops?: number;
  compact?: boolean;
  highlight?: boolean;
  className?: string;
}

export const RouteSegmentPill: React.FC<RouteSegmentPillProps> = ({
  fromCity,
  toCity,
  fromCountry,
  toCountry,
  fromIndex,
  toIndex,
  totalStops,
  compact = false,
  highlight = false,
  className = '',
}) => {
  const hasIndices = fromIndex !== undefined && toIndex !== undefined;
  const segmentsCount = hasIndices ? toIndex - fromIndex : undefined;

  return (
    <div
      className={`inline-flex flex-wrap items-center gap-1.5 rounded-xl border ${
        highlight
          ? 'border-indigo-200 bg-indigo-50/80 text-indigo-950'
          : 'border-slate-200 bg-slate-50 text-slate-800'
      } ${compact ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm'} ${className}`}
    >
      <MapPin
        className={`${compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} shrink-0 text-indigo-600`}
      />
      <span className="font-semibold">
        {fromCity}
        {fromCountry && (
          <span className="ml-1 text-[10px] font-medium uppercase text-slate-400">
            {fromCountry}
          </span>
        )}
      </span>

      <ArrowRight
        className={`${compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} shrink-0 text-slate-400`}
      />

      <span className="font-semibold">
        {toCity}
        {toCountry && (
          <span className="ml-1 text-[10px] font-medium uppercase text-slate-400">
            {toCountry}
          </span>
        )}
      </span>

      {hasIndices && (
        <span
          className={`ml-1 rounded-md px-1.5 py-0.5 font-mono text-[11px] ${
            highlight
              ? 'bg-indigo-100 text-indigo-700'
              : 'bg-white text-slate-500 border border-slate-200'
          }`}
          title="Інтервал сегментів [fromIndex, toIndex)"
        >
          [{fromIndex}→{toIndex})
        </span>
      )}

      {!compact && segmentsCount !== undefined && totalStops !== undefined && (
        <span className="text-xs text-slate-500">
          · {segmentsCount} із {totalStops - 1} перегон.
        </span>
      )}
    </div>
  );
};
