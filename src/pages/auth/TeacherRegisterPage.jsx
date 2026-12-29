import { AuthLayout } from '../../components/auth/AuthLayout';
import { RegisterForm } from '../../components/auth/RegisterForm';
import { ROLES } from '../../lib/constants';

export function TeacherRegisterPage() {
  return (
    <AuthLayout
      role={ROLES.TEACHER}
      title="Register as Teacher"
      subtitle="Create your educator account to launch classrooms, share study materials, and track assignments."
    >
      <RegisterForm role={ROLES.TEACHER} />
    </AuthLayout>
  );
}
