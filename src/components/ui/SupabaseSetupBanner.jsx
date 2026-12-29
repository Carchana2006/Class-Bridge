import { AlertTriangle } from 'lucide-react';
import { isSupabaseConfigured } from '../../lib/supabase';

export function SupabaseSetupBanner({ compact = false }) {
  if (isSupabaseConfigured) return null;

  return (
    <div
      role="alert"
      className={`rounded-lg border border-amber-200 bg-amber-50 text-amber-900 ${
        compact ? 'px-3.5 py-2.5 text-xs' : 'px-4 py-3.5 text-sm'
      }`}
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
        <div className="min-w-0 leading-relaxed">
          <p className="font-semibold text-amber-950">Supabase connection required</p>
          <p className="mt-0.5 text-amber-800">
            Copy <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[0.85em]">.env.example</code> to{' '}
            <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[0.85em]">.env</code> and add your{' '}
            <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[0.85em]">VITE_SUPABASE_URL</code> and{' '}
            <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[0.85em]">VITE_SUPABASE_ANON_KEY</code>, then restart the dev server to enable live authentication.
          </p>
        </div>
      </div>
    </div>
  );
}
