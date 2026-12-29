import { useId } from 'react';

export function Select({ label, error, helperText, optional = false, children, className = '', id: providedId, ...props }) {
  const generatedId = useId();
  const selectId = providedId || generatedId;

  return (
    <div className={`w-full ${className}`}>
      {label && (
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label htmlFor={selectId} className="block text-sm font-medium text-slate-700">
            {label}
          </label>
          {optional && <span className="text-xs text-slate-400">Optional</span>}
        </div>
      )}
      <select
        id={selectId}
        aria-invalid={Boolean(error)}
        className={`block h-11 sm:h-10 w-full rounded-md border bg-white px-3 text-base sm:text-sm text-slate-900 transition-colors focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-50 ${
          error
            ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100'
            : 'border-slate-300 hover:border-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-100'
        }`}
        {...props}
      >
        {children}
      </select>
      {error && <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p>}
      {!error && helperText && <p className="mt-1.5 text-xs text-slate-500">{helperText}</p>}
    </div>
  );
}
