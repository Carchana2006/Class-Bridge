import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ClipboardList,
  Copy,
  FolderOpen,
  RefreshCw,
  Search,
  Share2,
  Trash2,
  UserMinus,
  Users,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Textarea } from '../../components/ui/Textarea';
import { Button } from '../../components/ui/Button';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../contexts/ToastContext';
import { ROUTES } from '../../lib/constants';
import { formatDate } from '../../lib/format';
import { shareClassroomCode } from '../../lib/share';
import {
  deleteClassroom,
  fetchClassroomById,
  fetchClassroomMembers,
  generateUniqueJoinCode,
  removeStudentFromClassroom,
  updateClassroom,
} from '../../services/classroomService';

export function TeacherClassroomDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [classroom, setClassroom] = useState(null);
  const [members, setMembers] = useState([]);
  const [form, setForm] = useState({ name: '', subject: '', description: '', joinCode: '' });
  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadClassroom = useCallback(async () => {
    setLoading(true);
    try {
      const [cls, list] = await Promise.all([
        fetchClassroomById(id),
        fetchClassroomMembers(id),
      ]);
      setClassroom(cls);
      setMembers(list);
      setForm({
        name: cls.name,
        subject: cls.subject,
        description: cls.description || '',
        joinCode: cls.join_code,
      });
    } catch (err) {
      toast.error(err.message || 'Could not load classroom.');
      navigate(ROUTES.TEACHER_CLASSROOMS, { replace: true });
    } finally {
      setLoading(false);
    }
  }, [id, navigate, toast]);

  useEffect(() => {
    loadClassroom();
  }, [loadClassroom]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (form.name.trim().length < 2 || form.subject.trim().length < 2) {
      toast.error('Classroom name and subject are required.');
      return;
    }
    setSaving(true);
    try {
      const updated = await updateClassroom(id, form);
      setClassroom((prev) => ({ ...prev, ...updated }));
      toast.success('Classroom settings saved.', 'Updated');
    } catch (err) {
      toast.error(err.message || 'Could not save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleRegenerateCode = async () => {
    setRegenerating(true);
    try {
      const code = await generateUniqueJoinCode();
      setForm((prev) => ({ ...prev, joinCode: code }));
      toast.info('Click Save Changes to apply the new joining code.');
    } catch (err) {
      toast.error(err.message || 'Could not generate new code.');
    } finally {
      setRegenerating(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(form.joinCode);
      toast.success(`Copied ${form.joinCode} to clipboard.`, 'Copied');
    } catch {
      toast.info(`Join code: ${form.joinCode}`);
    }
  };

  const handleShareCode = async () => {
    const res = await shareClassroomCode({
      name: form.name || classroom?.name || 'Classroom',
      subject: form.subject || classroom?.subject || '',
      joinCode: form.joinCode,
    });
    if (res.method === 'clipboard') {
      toast.success('Invite message copied — paste it into WhatsApp!', 'Copied invite');
    }
  };

  const handleConfirmRemove = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await removeStudentFromClassroom(id, removeTarget.student_id);
      setMembers((prev) => prev.filter((m) => m.student_id !== removeTarget.student_id));
      toast.success(`Removed ${removeTarget.student?.full_name || 'student'}.`, 'Student removed');
      setRemoveTarget(null);
    } catch (err) {
      toast.error(err.message || 'Could not remove student.');
    } finally {
      setRemoving(false);
    }
  };

  const handleDeleteClassroom = async () => {
    setDeleting(true);
    try {
      await deleteClassroom(id);
      toast.success('Classroom deleted.', 'Deleted');
      navigate(ROUTES.TEACHER_CLASSROOMS, { replace: true });
    } catch (err) {
      toast.error(err.message || 'Could not delete classroom.');
      setDeleting(false);
    }
  };

  const filteredMembers = members.filter((m) => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      m.student?.full_name?.toLowerCase().includes(q) ||
      m.student?.email?.toLowerCase().includes(q) ||
      m.student?.student_id?.toLowerCase().includes(q)
    );
  });

  if (loading) {
    return (
      <DashboardLayout title="Classroom" subtitle="Loading classroom details...">
        <div className="flex justify-center py-20">
          <Spinner size="lg" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title={classroom?.name || 'Classroom'} subtitle={classroom?.subject}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to={ROUTES.TEACHER_CLASSROOMS}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to My Classrooms
          </Link>

          <div className="flex flex-wrap gap-2">
            <Link to={`${ROUTES.TEACHER_ASSIGNMENTS}?classroom=${id}`}>
              <Button variant="secondary" size="sm" icon={ClipboardList}>
                Assignments
              </Button>
            </Link>
            <Link to={`${ROUTES.TEACHER_MATERIALS}?classroom=${id}`}>
              <Button variant="secondary" size="sm" icon={FolderOpen}>
                Study Materials
              </Button>
            </Link>
            <Button variant="danger" size="sm" icon={Trash2} onClick={() => setDeleteOpen(true)}>
              Delete
            </Button>
          </div>
        </div>

        {/* Settings + Join Code */}
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <h2 className="font-display text-base font-bold text-navy-900">Classroom Settings</h2>
            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Classroom name"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  disabled={saving}
                />
                <Input
                  label="Subject"
                  value={form.subject}
                  onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}
                  disabled={saving}
                />
              </div>
              <Textarea
                label="Description"
                optional
                rows={3}
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                disabled={saving}
              />
              <div className="flex justify-end">
                <Button type="submit" variant="primary" loading={saving}>
                  Save Changes
                </Button>
              </div>
            </form>
          </Card>

          <Card className="flex flex-col justify-between bg-navy-800 text-white border-navy-800">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-300">
                Joining Code
              </p>
              <p className="mt-2 font-mono text-3xl font-bold tracking-[0.2em] text-white">
                {form.joinCode}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-navy-200">
                Share this code with your students so they can enroll from their Student Dashboard.
              </p>
            </div>
            <div className="mt-6 flex flex-col gap-2">
              <Button variant="teal" size="sm" icon={Share2} onClick={handleShareCode} fullWidth>
                Share Code (WhatsApp)
              </Button>
              <Button variant="inverse" size="sm" icon={Copy} onClick={handleCopyCode} fullWidth>
                Copy Code
              </Button>
              <Button
                variant="inverse"
                size="sm"
                icon={RefreshCw}
                loading={regenerating}
                onClick={handleRegenerateCode}
                fullWidth
              >
                Generate New Code
              </Button>
            </div>
          </Card>
        </div>

        {/* Enrolled Students Roster */}
        <Card padding="p-0" className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-100 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <Users className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-navy-900">
                Enrolled Students ({members.length})
              </h2>
            </div>
            <div className="w-full sm:w-64">
              <Input
                placeholder="Search students..."
                icon={Search}
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
              />
            </div>
          </div>

          {filteredMembers.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Users}
                title={members.length === 0 ? 'No students enrolled yet' : 'No matching students'}
                description={
                  members.length === 0
                    ? `Share joining code ${classroom?.join_code} with your students to get started.`
                    : 'Try another search query.'
                }
              />
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <ul className="divide-y divide-slate-100 md:hidden">
                {filteredMembers.map((m) => (
                  <li key={m.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-navy-900">
                          {m.student?.full_name || '—'}
                        </p>
                        <p className="truncate text-xs text-slate-500">{m.student?.email || '—'}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRemoveTarget(m)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700"
                      >
                        <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                      {m.student?.student_id && (
                        <span className="font-mono">ID: {m.student.student_id}</span>
                      )}
                      <span>Joined {formatDate(m.joined_at)}</span>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-6 py-3">Student Name</th>
                      <th className="px-6 py-3">Email</th>
                      <th className="px-6 py-3">Student ID</th>
                      <th className="px-6 py-3">Joined</th>
                      <th className="px-6 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredMembers.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/70">
                        <td className="px-6 py-3.5 font-medium text-navy-900">
                          {m.student?.full_name || '—'}
                        </td>
                        <td className="px-6 py-3.5 text-slate-600">{m.student?.email || '—'}</td>
                        <td className="px-6 py-3.5 font-mono text-xs text-slate-600">
                          {m.student?.student_id || '—'}
                        </td>
                        <td className="px-6 py-3.5 text-slate-500">{formatDate(m.joined_at)}</td>
                        <td className="px-6 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => setRemoveTarget(m)}
                            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50"
                          >
                            <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Card>
      </div>

      <ConfirmDialog
        isOpen={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={handleConfirmRemove}
        loading={removing}
        title="Remove student from classroom?"
        description={`${removeTarget?.student?.full_name || 'This student'} will lose access to this classroom and its assignments.`}
        confirmLabel="Remove Student"
      />

      <ConfirmDialog
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteClassroom}
        loading={deleting}
        title={`Delete "${classroom?.name}"?`}
        description="This permanently deletes the classroom, enrollments, assignments, submissions, and study materials."
        confirmLabel="Delete Classroom"
      />
    </DashboardLayout>
  );
}
