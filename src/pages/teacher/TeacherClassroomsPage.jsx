import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  Copy,
  PlusCircle,
  Search,
  Share2,
  Trash2,
  Users,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { EmptyState } from '../../components/ui/EmptyState';
import { Spinner } from '../../components/ui/Spinner';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { ROUTES } from '../../lib/constants';
import { shareClassroomCode } from '../../lib/share';
import { deleteClassroom, fetchTeacherClassrooms } from '../../services/classroomService';

export function TeacherClassroomsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [classrooms, setClassrooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadClassrooms = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const data = await fetchTeacherClassrooms(user.id);
      setClassrooms(data);
    } catch (err) {
      toast.error(err.message || 'Could not load classrooms.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, toast]);

  useEffect(() => {
    loadClassrooms();
  }, [loadClassrooms]);

  const handleCopyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`Classroom code ${code} copied.`, 'Copied');
    } catch {
      toast.info(`Join code: ${code}`);
    }
  };

  const handleShareCode = async (cls) => {
    const res = await shareClassroomCode({
      name: cls.name,
      subject: cls.subject,
      joinCode: cls.join_code,
    });
    if (res.method === 'clipboard') {
      toast.success('Invite message copied — paste it into WhatsApp or your class group!', 'Copied invite');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteClassroom(deleteTarget.id);
      setClassrooms((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      toast.success(`Deleted "${deleteTarget.name}".`, 'Classroom deleted');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message || 'Could not delete classroom.');
    } finally {
      setDeleting(false);
    }
  };

  const filtered = classrooms.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.subject.toLowerCase().includes(q) ||
      c.join_code.toLowerCase().includes(q)
    );
  });

  return (
    <DashboardLayout
      title="My Classrooms"
      subtitle="Manage your courses, share join codes, and view enrolled students"
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full sm:max-w-xs">
            <Input
              placeholder="Search name, subject, or code..."
              icon={Search}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Link to={ROUTES.TEACHER_CREATE_CLASSROOM}>
            <Button variant="primary" icon={PlusCircle} className="w-full sm:w-auto">
              Create Classroom
            </Button>
          </Link>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Spinner size="lg" />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title={classrooms.length === 0 ? 'No classrooms created yet' : 'No matching classrooms'}
            description={
              classrooms.length === 0
                ? 'Create your first classroom to generate a joining code and invite students.'
                : 'Try adjusting your search term.'
            }
            action={
              classrooms.length === 0 && (
                <Link to={ROUTES.TEACHER_CREATE_CLASSROOM}>
                  <Button variant="primary" icon={PlusCircle}>
                    Create First Classroom
                  </Button>
                </Link>
              )
            }
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((cls) => (
              <Card key={cls.id} interactive className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
                        {cls.subject}
                      </p>
                      <h2 className="mt-1 truncate font-display text-lg font-bold text-navy-900">
                        {cls.name}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(cls)}
                      className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                      aria-label={`Delete ${cls.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <p className="mt-2 line-clamp-2 text-sm text-slate-600 min-h-[40px]">
                    {cls.description || 'No description added.'}
                  </p>

                  {/* Join Code Box */}
                  <div className="mt-4 flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                        Join Code
                      </p>
                      <p className="font-mono text-sm font-bold tracking-widest text-navy-900">
                        {cls.join_code}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleShareCode(cls)}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-800 transition-colors hover:bg-teal-100"
                        aria-label={`Share ${cls.name} join code`}
                      >
                        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Share
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyCode(cls.join_code)}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-teal-500 hover:text-teal-700"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-4 text-xs font-medium text-slate-600">
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      {cls.studentCount} {cls.studentCount === 1 ? 'student' : 'students'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <ClipboardList className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      {cls.assignmentCount} {cls.assignmentCount === 1 ? 'assignment' : 'assignments'}
                    </span>
                  </div>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <Link to={`/teacher/classrooms/${cls.id}`}>
                    <Button variant="secondary" size="sm" fullWidth icon={ArrowRight} iconPosition="right">
                      Manage Classroom
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title={`Delete "${deleteTarget?.name}"?`}
        description="This permanently removes the classroom, its enrollments, assignments, submissions, and study materials."
        confirmLabel="Delete Classroom"
      />
    </DashboardLayout>
  );
}
