import { AuthLayout } from '../../components/auth/AuthLayout';
import { LoginForm } from '../../components/auth/LoginForm';
import { ROLES } from '../../lib/constants';

export function TeacherLoginPage() {
  return (
    <AuthLayout
      role={ROLES.TEACHER}
      title="Login as Teacher"
      subtitle="Sign in with your educator account to manage classrooms, assignments, and student submissions."
    >
      <LoginForm role={ROLES.TEACHER} />
    </AuthLayout>
  );
}
