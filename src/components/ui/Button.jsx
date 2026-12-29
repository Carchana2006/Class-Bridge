import { Loader2 } from 'lucide-react';

const VARIANT_CLASSES = {
  primary:
    'bg-navy-800 text-white border border-navy-800 hover:bg-navy-700 hover:border-navy-700 active:bg-navy-900 disabled:bg-navy-300 disabled:border-navy-300',
  teal:
    'bg-teal-600 text-white border border-teal-600 hover:bg-teal-700 hover:border-teal-700 active:bg-teal-800 disabled:bg-teal-300 disabled:border-teal-300',
  secondary:
    'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 hover:text-navy-900 hover:border-slate-400 active:bg-slate-100 disabled:text-slate-400 disabled:bg-slate-50',
  ghost:
    'bg-transparent text-slate-600 border border-transparent hover:bg-slate-100 hover:text-navy-900 active:bg-slate-200 disabled:text-slate-400',
  danger:
    'bg-rose-600 text-white border border-rose-600 hover:bg-rose-700 hover:border-rose-700 active:bg-rose-800 disabled:bg-rose-300 disabled:border-rose-300',
  inverse:
    'bg-navy-700 text-white border border-navy-500 hover:bg-navy-600 hover:border-navy-400 active:bg-navy-900 disabled:opacity-60',
};

const SIZE_CLASSES = {
  sm: 'h-9 px-3.5 text-sm gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-11 px-5 text-sm sm:text-base gap-2',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  type = 'button',
  className = '',
  icon: Icon,
  iconPosition = 'left',
  ...props
}) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center rounded-md font-medium transition-all duration-150 disabled:cursor-not-allowed ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
      } ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        Icon && iconPosition === 'left' && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      <span>{children}</span>
      {!loading && Icon && iconPosition === 'right' && (
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}
    </button>
  );
}
