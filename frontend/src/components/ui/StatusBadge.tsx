import React from 'react';

export type BadgeVariant =
  | 'scheduled'
  | 'boarding'
  | 'in_transit'
  | 'completed'
  | 'cancelled'
  | 'confirmed'
  | 'boarded'
  | 'pending'
  | 'assigned'
  | 'available'
  | 'locked'
  | 'occupied'
  | 'disabled'
  | 'recommended'
  | 'boarding_here'
  | 'alighting_here'
  | 'info'
  | 'warning';

interface StatusBadgeProps {
  variant: BadgeVariant;
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
}

const VARIANT_CONFIG: Record<
  BadgeVariant,
  { bg: string; text: string; dot: string; defaultLabel: string }
> = {
  scheduled: {
    bg: 'bg-sky-50 border-sky-200',
    text: 'text-sky-700',
    dot: 'bg-sky-500',
    defaultLabel: 'Заплановано',
  },
  boarding: {
    bg: 'bg-indigo-50 border-indigo-200',
    text: 'text-indigo-700',
    dot: 'bg-indigo-500 animate-pulse',
    defaultLabel: 'Триває посадка',
  },
  in_transit: {
    bg: 'bg-emerald-50 border-emerald-200',
    text: 'text-emerald-700',
    dot: 'bg-emerald-500',
    defaultLabel: 'У дорозі',
  },
  completed: {
    bg: 'bg-slate-100 border-slate-200',
    text: 'text-slate-700',
    dot: 'bg-slate-400',
    defaultLabel: 'Завершено',
  },
  cancelled: {
    bg: 'bg-rose-50 border-rose-200',
    text: 'text-rose-700',
    dot: 'bg-rose-500',
    defaultLabel: 'Скасовано',
  },
  confirmed: {
    bg: 'bg-emerald-50 border-emerald-200',
    text: 'text-emerald-700',
    dot: 'bg-emerald-500',
    defaultLabel: 'Підтверджено',
  },
  boarded: {
    bg: 'bg-teal-50 border-teal-200',
    text: 'text-teal-700',
    dot: 'bg-teal-500',
    defaultLabel: 'У салоні',
  },
  pending: {
    bg: 'bg-amber-50 border-amber-200',
    text: 'text-amber-800',
    dot: 'bg-amber-500 animate-pulse',
    defaultLabel: 'Очікує підтвердження',
  },
  assigned: {
    bg: 'bg-indigo-50 border-indigo-200',
    text: 'text-indigo-700',
    dot: 'bg-indigo-500',
    defaultLabel: 'Водія призначено',
  },
  available: {
    bg: 'bg-emerald-50 border-emerald-200',
    text: 'text-emerald-700',
    dot: 'bg-emerald-500',
    defaultLabel: 'Доступно',
  },
  locked: {
    bg: 'bg-amber-50 border-amber-200',
    text: 'text-amber-700',
    dot: 'bg-amber-500 animate-pulse',
    defaultLabel: 'Заблоковано',
  },
  occupied: {
    bg: 'bg-slate-100 border-slate-200',
    text: 'text-slate-600',
    dot: 'bg-slate-400',
    defaultLabel: 'Зайнято',
  },
  disabled: {
    bg: 'bg-zinc-100 border-zinc-300',
    text: 'text-zinc-600',
    dot: 'bg-zinc-400',
    defaultLabel: 'Несправне',
  },
  recommended: {
    bg: 'bg-amber-50 border-amber-300',
    text: 'text-amber-800',
    dot: 'bg-amber-500',
    defaultLabel: 'Оптимальне',
  },
  boarding_here: {
    bg: 'bg-blue-50 border-blue-200',
    text: 'text-blue-700',
    dot: 'bg-blue-500 animate-pulse',
    defaultLabel: 'Очікується посадка',
  },
  alighting_here: {
    bg: 'bg-purple-50 border-purple-200',
    text: 'text-purple-700',
    dot: 'bg-purple-500',
    defaultLabel: 'Висадка',
  },
  info: {
    bg: 'bg-indigo-50 border-indigo-200',
    text: 'text-indigo-700',
    dot: 'bg-indigo-500',
    defaultLabel: 'Інфо',
  },
  warning: {
    bg: 'bg-amber-50 border-amber-200',
    text: 'text-amber-800',
    dot: 'bg-amber-500',
    defaultLabel: 'Увага',
  },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  variant,
  label,
  size = 'sm',
  className = '',
}) => {
  const cfg = VARIANT_CONFIG[variant] ?? VARIANT_CONFIG.info;
  const sizeClasses =
    size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-sm';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap ${cfg.bg} ${cfg.text} ${sizeClasses} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {label ?? cfg.defaultLabel}
    </span>
  );
};
