import { Link } from 'react-router-dom';
import { FileQuestion } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Logo } from '../components/ui/Logo';
import { ROUTES } from '../lib/constants';

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12 text-center">
      <Logo size="md" />
      <div className="mt-8 w-full max-w-md rounded-lg border border-slate-200 bg-white p-8 shadow-card">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-600">
          <FileQuestion className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-widest text-teal-700">
          Error 404
        </p>
        <h1 className="mt-1 font-display text-xl font-bold text-navy-900">Page not found</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          The page you are looking for does not exist or may have been moved.
        </p>
        <div className="mt-6">
          <Link to={ROUTES.HOME}>
            <Button variant="primary" fullWidth>
              Go back home
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
