import { AuthLayout } from '../../components/auth/AuthLayout';
import { RegisterForm } from '../../components/auth/RegisterForm';
import { ROLES } from '../../lib/constants';

export function StudentRegisterPage() {
  return (
    <AuthLayout
      role={ROLES.STUDENT}
      title="Register as Student"
      subtitle="Create your student account to join classrooms with a code and submit coursework online."
    >
      <RegisterForm role={ROLES.STUDENT} />
    </AuthLayout>
  );
}
