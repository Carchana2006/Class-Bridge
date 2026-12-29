import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BadgeInfo,
  Building2,
  Check,
  CheckCircle2,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { getDashboardRouteForRole, ROLES, ROUTES } from '../../lib/constants';
import { getPasswordChecks, validateRegistrationForm } from '../../lib/validation';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { SupabaseSetupBanner } from '../ui/SupabaseSetupBanner';

export function RegisterForm({ role }) {
  const isTeacher = role === ROLES.TEACHER;
  const { signUpWithRole, isSupabaseConfigured } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [values, setValues] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    extraId: '',
    departmentOrClass: '',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [verificationSentTo, setVerificationSentTo] = useState('');

  const loginRoute = isTeacher ? ROUTES.TEACHER_LOGIN : ROUTES.STUDENT_LOGIN;
  const otherRegisterRoute = isTeacher ? ROUTES.STUDENT_REGISTER : ROUTES.TEACHER_REGISTER;
  const otherRoleLabel = isTeacher ? 'Student' : 'Teacher';

  const passwordChecks = getPasswordChecks(values.password);

  const handleChange = (field) => (event) => {
    const nextValue = event.target.value;
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (formError) {
      setFormError('');
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');

    const validationErrors = validateRegistrationForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      const result = await signUpWithRole({
        role,
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        extraId: values.extraId,
        departmentOrClass: values.departmentOrClass,
      });

      if (result.needsEmailVerification) {
        setVerificationSentTo(values.email.trim().toLowerCase());
        toast.info(
          'Please check your email inbox to confirm your account.',
          'Verification email sent'
        );
      } else {
        toast.success(
          `Your ${isTeacher ? 'teacher' : 'student'} account is ready.`,
          'Account created'
        );
        navigate(getDashboardRouteForRole(result.role), { replace: true });
      }
    } catch (err) {
      setFormError(err.message || 'Unable to create your account. Please try again.');
      toast.error(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (verificationSentTo) {
    return (
      <Card padding="p-7 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-teal-50 text-teal-600">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 font-display text-lg font-bold text-navy-900">
          Verify your email address
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          We sent a confirmation link to{' '}
          <span className="font-semibold text-navy-900">{verificationSentTo}</span>. Click the
          link in your email to activate your {isTeacher ? 'teacher' : 'student'} account, then
          sign in.
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          <Link to={loginRoute}>
            <Button variant={isTeacher ? 'primary' : 'teal'} fullWidth>
              Go to {isTeacher ? 'Teacher' : 'Student'} Login
            </Button>
          </Link>
          <p className="text-xs text-slate-500">
            Did not receive the email? Check your spam or promotions folder.
          </p>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <SupabaseSetupBanner compact />

      <Card padding="p-6 sm:p-7">
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
              <p className="leading-snug">{formError}</p>
            </div>
          )}

          <Input
            label="Full name"
            type="text"
            name="fullName"
            autoComplete="name"
            placeholder={isTeacher ? 'Dr. Priya Nair' : 'Aarav Sharma'}
            icon={User}
            value={values.fullName}
            onChange={handleChange('fullName')}
            error={errors.fullName}
            disabled={submitting}
          />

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
            label={isTeacher ? 'Teacher ID' : 'Student ID'}
            type="text"
            name="extraId"
            optional
            placeholder={isTeacher ? 'TCH-1042' : 'STU-2026-08'}
            icon={BadgeInfo}
            value={values.extraId}
            onChange={handleChange('extraId')}
            disabled={submitting}
          />

          <Input
            label={isTeacher ? 'Subject or department' : 'Class or department'}
            type="text"
            name="departmentOrClass"
            optional
            placeholder={isTeacher ? 'Computer Science' : 'B.Sc. Year 2'}
            icon={Building2}
            value={values.departmentOrClass}
            onChange={handleChange('departmentOrClass')}
            disabled={submitting}
          />

          <Input
            label="Password"
            type="password"
            name="password"
            autoComplete="new-password"
            placeholder="Create a strong password"
            icon={Lock}
            value={values.password}
            onChange={handleChange('password')}
            error={errors.password}
            disabled={submitting}
          />

          {/* Live password requirements checklist */}
          <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <p className="mb-1.5 text-xs font-medium text-slate-600">Password requirements</p>
            <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
              {passwordChecks.map((check) => (
                <li
                  key={check.id}
                  className={`flex items-center gap-1.5 text-xs transition-colors ${
                    check.passed ? 'text-emerald-700 font-medium' : 'text-slate-500'
                  }`}
                >
                  <span
                    className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border ${
                      check.passed
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-300 bg-white'
                    }`}
                    aria-hidden="true"
                  >
                    {check.passed && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                  </span>
                  <span>{check.label}</span>
                </li>
              ))}
            </ul>
          </div>

          <Input
            label="Confirm password"
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            placeholder="Re-enter your password"
            icon={Lock}
            value={values.confirmPassword}
            onChange={handleChange('confirmPassword')}
            error={errors.confirmPassword}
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
              Create {isTeacher ? 'Teacher' : 'Student'} Account
            </Button>
          </div>
        </form>
      </Card>

      <div className="space-y-2 text-center text-sm text-slate-600">
        <p>
          Already have an account?{' '}
          <Link
            to={loginRoute}
            className="font-semibold text-teal-700 hover:text-teal-800 hover:underline underline-offset-2"
          >
            Sign in as {isTeacher ? 'Teacher' : 'Student'}
          </Link>
        </p>
        <p className="text-xs text-slate-500">
          Need a {otherRoleLabel.toLowerCase()} account instead?{' '}
          <Link
            to={otherRegisterRoute}
            className="font-medium text-navy-700 hover:text-navy-900 hover:underline underline-offset-2"
          >
            Register as {otherRoleLabel}
          </Link>
        </p>
      </div>
    </div>
  );
}
