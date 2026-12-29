import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Lock, Mail, ArrowRight } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { getDashboardRouteForRole, ROLES, ROUTES } from '../../lib/constants';
import { validateLoginForm } from '../../lib/validation';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { SupabaseSetupBanner } from '../ui/SupabaseSetupBanner';

export function LoginForm({ role }) {
  const isTeacher = role === ROLES.TEACHER;
  const { signInWithRole, isSupabaseConfigured } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [mismatchRole, setMismatchRole] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const registerRoute = isTeacher ? ROUTES.TEACHER_REGISTER : ROUTES.STUDENT_REGISTER;
  const otherLoginRoute = isTeacher ? ROUTES.STUDENT_LOGIN : ROUTES.TEACHER_LOGIN;
  const otherRoleLabel = isTeacher ? 'Student' : 'Teacher';

  const handleChange = (field) => (event) => {
    const nextValue = event.target.value;
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (formError) {
      setFormError('');
      setMismatchRole(null);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    setMismatchRole(null);

    const validationErrors = validateLoginForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      const result = await signInWithRole({
        email: values.email,
        password: values.password,
        expectedRole: role,
      });
      toast.success(
        `Welcome back, ${result.profile?.full_name || result.user?.email}.`,
        'Signed in'
      );
      navigate(getDashboardRouteForRole(result.role), { replace: true });
    } catch (err) {
      setFormError(err.message || 'Unable to sign in. Please try again.');
      if (err.code === 'ROLE_MISMATCH') {
        setMismatchRole(err.actualRole);
      }
      toast.error(err.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <SupabaseSetupBanner compact />

      <Card padding="p-6 sm:p-7">
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                <div>
                  <p className="leading-snug">{formError}</p>
                  {mismatchRole && (
                    <Link
                      to={
                        mismatchRole === ROLES.TEACHER
                          ? ROUTES.TEACHER_LOGIN
                          : ROUTES.STUDENT_LOGIN
                      }
                      className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-rose-900 underline underline-offset-2 hover:text-navy-900"
                    >
                      Go to {mismatchRole === ROLES.TEACHER ? 'Teacher' : 'Student'} Login
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            </div>
          )}

          <Input
            label="Email address"
            type="email"
            name="email"
            autoComplete="email"
            placeholder={isTeacher ? 'professor@school.edu' : 'student@school.edu'}
            icon={Mail}
            value={values.email}
            onChange={handleChange('email')}
            error={errors.email}
            disabled={submitting}
          />

          <Input
            label="Password"
            type="password"
            name="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            icon={Lock}
            value={values.password}
            onChange={handleChange('password')}
            error={errors.password}
            disabled={submitting}
          />

          <div className="pt-1">
            <Button
              type="submit"
              variant={isTeacher ? 'primary' : 'teal'}
              size="lg"
              fullWidth
              loading={submitting}
              disabled={!isSupabaseConfigured}
            >
              Sign in as {isTeacher ? 'Teacher' : 'Student'}
            </Button>
          </div>
        </form>
      </Card>

      <div className="space-y-2 text-center text-sm text-slate-600">
        <p>
          Don&apos;t have a {isTeacher ? 'teacher' : 'student'} account?{' '}
          <Link
            to={registerRoute}
            className="font-semibold text-teal-700 hover:text-teal-800 hover:underline underline-offset-2"
          >
            Register as {isTeacher ? 'Teacher' : 'Student'}
          </Link>
        </p>
        <p className="text-xs text-slate-500">
          Are you a {otherRoleLabel.toLowerCase()}?{' '}
          <Link
            to={otherLoginRoute}
            className="font-medium text-navy-700 hover:text-navy-900 hover:underline underline-offset-2"
          >
            Switch to {otherRoleLabel} Login
          </Link>
        </p>
      </div>
    </div>
  );
}
