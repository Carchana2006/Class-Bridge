import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Logo } from '../../components/ui/Logo';
import { useAuth } from '../../contexts/AuthContext';
import { getDashboardRouteForRole, ROUTES } from '../../lib/constants';

export function UnauthorizedPage() {
  const { role, isAuthenticated } = useAuth();
  const homeTarget = isAuthenticated ? getDashboardRouteForRole(role) : ROUTES.HOME;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12 text-center">
      <Logo size="md" />
      <div className="mt-8 w-full max-w-md rounded-lg border border-slate-200 bg-white p-8 shadow-card">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-600">
          <ShieldAlert className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="mt-4 font-display text-xl font-bold text-navy-900">Access restricted</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          You do not have permission to view this page with your current account role.
        </p>
        <div className="mt-6">
          <Link to={homeTarget}>
            <Button variant="primary" fullWidth>
              Return to your dashboard
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
