import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, LogOut, Save, ShieldCheck } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { ROLES, ROUTES } from '../../lib/constants';
import { updateMyProfile } from '../../services/profileService';

export function SettingsPage() {
  const { user, profile, role, isEmailVerified, refreshProfile, signOut } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const isTeacher = role === ROLES.TEACHER;

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [extraId, setExtraId] = useState(
    (isTeacher ? profile?.teacher_id : profile?.student_id) || ''
  );
  const [departmentOrClass, setDepartmentOrClass] = useState(
    (isTeacher ? profile?.department : profile?.class_name) || ''
  );
  const [saving, setSaving] = useState(false);
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setFullName(profile?.full_name || '');
    setExtraId((isTeacher ? profile?.teacher_id : profile?.student_id) || '');
    setDepartmentOrClass((isTeacher ? profile?.department : profile?.class_name) || '');
  }, [profile, isTeacher]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      toast.error('Full name must be at least 2 characters.');
      return;
    }

    setSaving(true);
    try {
      await updateMyProfile({
        userId: user.id,
        role,
        fullName,
        extraId,
        departmentOrClass,
      });
      await refreshProfile();
      toast.success('Profile updated.', 'Saved');
    } catch (err) {
      toast.error(err.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut();
      setConfirmLogoutOpen(false);
      toast.success('You have been signed out safely.', 'Signed out');
      navigate(ROUTES.HOME, { replace: true });
    } catch (err) {
      toast.error(err.message || 'Sign out failed.');
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <DashboardLayout
      title="Account Settings"
      subtitle="Update your profile details and review account security"
    >
      <div className="max-w-3xl space-y-6">
        <Card>
          <div className="border-b border-slate-100 pb-4">
            <h2 className="font-display text-base font-bold text-navy-900">Profile Information</h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Your email and role are locked for security. Other fields save directly to Supabase.
            </p>
          </div>

          <form onSubmit={handleSave} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                disabled={saving}
              />
              <Input label="Email address" value={user?.email || ''} disabled />
              <Input
                label={isTeacher ? 'Teacher ID' : 'Student ID'}
                optional
                value={extraId}
                onChange={(e) => setExtraId(e.target.value)}
                disabled={saving}
              />
              <Input
                label={isTeacher ? 'Subject or department' : 'Class or department'}
                optional
                value={departmentOrClass}
                onChange={(e) => setDepartmentOrClass(e.target.value)}
                disabled={saving}
              />
            </div>
            <div className="flex justify-end border-t border-slate-100 pt-4">
              <Button type="submit" variant="primary" icon={Save} loading={saving}>
                Save Changes
              </Button>
            </div>
          </form>
        </Card>

        <Card>
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-navy-50 text-navy-800">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-base font-bold text-navy-900">
                Role &amp; Security Status
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                Your account role is locked to{' '}
                <strong className="text-navy-900">{isTeacher ? 'Teacher' : 'Student'}</strong> via
                PostgreSQL column grants and Row Level Security.
              </p>

              <div className="mt-3 flex flex-wrap gap-2.5 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700">
                  <Lock className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  Role immutable
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-medium ${
                    isEmailVerified
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                  }`}
                >
                  {isEmailVerified ? 'Email verified' : 'Email verification pending'}
                </span>
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-base font-bold text-navy-900">Sign Out</h2>
              <p className="mt-0.5 text-sm text-slate-500">End your active session on this browser.</p>
            </div>
            <Button variant="danger" icon={LogOut} onClick={() => setConfirmLogoutOpen(true)}>
              Logout
            </Button>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        isOpen={confirmLogoutOpen}
        onClose={() => setConfirmLogoutOpen(false)}
        onConfirm={handleConfirmLogout}
        loading={loggingOut}
        title="Sign out of ClassBridge?"
        description="You will need to sign in again to access your dashboard."
        confirmLabel="Confirm Logout"
      />
    </DashboardLayout>
  );
}
