import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getDashboardRouteForRole, ROUTES } from '../../lib/constants';
import { FullPageLoader } from '../ui/Spinner';

export function ProtectedRoute({ allowedRoles, children }) {
  const { loading, isAuthenticated, role } = useAuth();
  const location = useLocation();

  if (loading) {
    return <FullPageLoader message="Verifying your session..." />;
  }

  if (!isAuthenticated) {
    const loginTarget =
      allowedRoles?.length === 1 && allowedRoles[0] === 'teacher'
        ? ROUTES.TEACHER_LOGIN
        : allowedRoles?.length === 1 && allowedRoles[0] === 'student'
        ? ROUTES.STUDENT_LOGIN
        : ROUTES.HOME;

    return <Navigate to={loginTarget} state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    const fallbackRoute = getDashboardRouteForRole(role);
    return <Navigate to={fallbackRoute !== ROUTES.HOME ? fallbackRoute : ROUTES.UNAUTHORIZED} replace />;
  }

  return children;
}
