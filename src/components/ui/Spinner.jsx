import { Loader2 } from 'lucide-react';
import { Logo } from './Logo';

export function Spinner({ size = 'md', className = '' }) {
  const sizeClass = {
    sm: 'h-4 w-4',
    md: 'h-5 w-5',
    lg: 'h-7 w-7',
  }[size] || 'h-5 w-5';

  return (
    <Loader2
      className={`animate-spin text-teal-600 ${sizeClass} ${className}`}
      aria-label="Loading"
    />
  );
}

export function FullPageLoader({ message = 'Loading your workspace...' }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
      <Logo size="lg" />
      <div className="mt-6 flex items-center gap-2.5 text-sm text-slate-600">
        <Spinner size="sm" />
        <span>{message}</span>
      </div>
    </div>
  );
}
