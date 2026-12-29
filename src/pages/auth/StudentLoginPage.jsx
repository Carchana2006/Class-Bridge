import { AuthLayout } from '../../components/auth/AuthLayout';
import { LoginForm } from '../../components/auth/LoginForm';
import { ROLES } from '../../lib/constants';

export function StudentLoginPage() {
  return (
    <AuthLayout
      role={ROLES.STUDENT}
      title="Login as Student"
      subtitle="Sign in to access your enrolled classrooms, study materials, and homework submissions."
    >
      <LoginForm role={ROLES.STUDENT} />
    </AuthLayout>
  );
}
