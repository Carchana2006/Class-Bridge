import { Navigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getDashboardRouteForRole, ROUTES } from '../../lib/constants';
import { FullPageLoader } from '../ui/Spinner';

export function GuestRoute({ children }) {
  const { loading, isAuthenticated, role } = useAuth();

  if (loading) {
    return <FullPageLoader message="Checking authentication..." />;
  }

  if (isAuthenticated && role) {
    const target = getDashboardRouteForRole(role);
    if (target !== ROUTES.HOME) {
      return <Navigate to={target} replace />;
    }
  }

  return children;
}
