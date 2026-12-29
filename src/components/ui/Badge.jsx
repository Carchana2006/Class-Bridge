const VARIANT_MAP = {
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-rose-50 text-rose-700 border-rose-200',
  info: 'bg-sky-50 text-sky-700 border-sky-200',
  teal: 'bg-teal-50 text-teal-700 border-teal-200',
  navy: 'bg-navy-50 text-navy-800 border-navy-200',
  neutral: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function Badge({ children, variant = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${
        VARIANT_MAP[variant] || VARIANT_MAP.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}
