import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ClipboardList,
  Download,
  FileText,
  FolderOpen,
  LogOut,
  UserCheck,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { ROUTES, STORAGE_BUCKETS } from '../../lib/constants';
import { downloadPrivateFile, formatFileSize, getFileTypeLabel } from '../../lib/files';
import { formatDate, formatDateTime, getSubmissionStatusMeta } from '../../lib/format';
import { fetchClassroomById, leaveClassroom } from '../../services/classroomService';
import { fetchStudentAssignments } from '../../services/assignmentService';
import { fetchStudentMaterials } from '../../services/materialService';

export function StudentClassroomDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [classroom, setClassroom] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const loadData = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [cls, asg, mats] = await Promise.all([
        fetchClassroomById(id),
        fetchStudentAssignments(user.id, id),
        fetchStudentMaterials(id),
      ]);
      setClassroom(cls);
      setAssignments(asg);
      setMaterials(mats);
    } catch (err) {
      toast.error(err.message || 'Could not load classroom.');
      navigate(ROUTES.STUDENT_CLASSROOMS, { replace: true });
    } finally {
      setLoading(false);
    }
  }, [id, user?.id, navigate, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleLeave = async () => {
    setLeaving(true);
    try {
      await leaveClassroom(id, user.id);
      toast.success('You left the classroom.', 'Left');
      navigate(ROUTES.STUDENT_CLASSROOMS, { replace: true });
    } catch (err) {
      toast.error(err.message || 'Could not leave classroom.');
      setLeaving(false);
    }
  };

  const handleDownloadMaterial = async (mat) => {
    try {
      await downloadPrivateFile(STORAGE_BUCKETS.STUDY_MATERIALS, mat.file_path, mat.file_name);
    } catch (err) {
      toast.error(err.message || 'Could not download file.');
    }
  };

  if (loading) {
    return (
      <DashboardLayout title="Classroom" subtitle="Loading...">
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
            to={ROUTES.STUDENT_CLASSROOMS}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to My Classrooms
          </Link>
          <Button variant="secondary" size="sm" icon={LogOut} onClick={() => setLeaveOpen(true)}>
            Leave Classroom
          </Button>
        </div>

        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            {classroom?.subject}
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-navy-900">{classroom?.name}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {classroom?.description || 'No classroom description provided.'}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <UserCheck className="h-4 w-4 text-slate-400" aria-hidden="true" />
              Instructor: <strong className="text-navy-900">{classroom?.teacher?.full_name}</strong>
              {classroom?.teacher?.email ? ` (${classroom.teacher.email})` : ''}
            </span>
          </div>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Assignments */}
          <Card padding="p-0" className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="flex items-center gap-2 font-display text-base font-bold text-navy-900">
                <ClipboardList className="h-4 w-4 text-slate-500" aria-hidden="true" />
                Assignments ({assignments.length})
              </h3>
              <Link
                to={`${ROUTES.STUDENT_ASSIGNMENTS}?classroom=${id}`}
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                Open all
              </Link>
            </div>
            {assignments.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={ClipboardList}
                  title="No assignments yet"
                  description="Your teacher hasn't posted any assignments in this classroom."
                />
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {assignments.map((a) => {
                  const statusMeta = getSubmissionStatusMeta(a.displayStatus);
                  return (
                    <li key={a.id}>
                      <Link
                        to={`${ROUTES.STUDENT_ASSIGNMENTS}?classroom=${id}&highlight=${a.id}`}
                        className="flex items-center justify-between gap-4 px-6 py-3.5 hover:bg-slate-50"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-navy-900">{a.title}</p>
                          <p className="text-xs text-slate-500">Due {formatDateTime(a.due_at)}</p>
                        </div>
                        <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {/* Materials */}
          <Card padding="p-0" className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="flex items-center gap-2 font-display text-base font-bold text-navy-900">
                <FolderOpen className="h-4 w-4 text-slate-500" aria-hidden="true" />
                Study Materials ({materials.length})
              </h3>
            </div>
            {materials.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={FolderOpen}
                  title="No study materials yet"
                  description="Lecture notes and documents uploaded by your teacher will show up here."
                />
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {materials.map((mat) => (
                  <li key={mat.id} className="flex items-center justify-between gap-3 px-6 py-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <FileText className="h-4 w-4 shrink-0 text-navy-700" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-navy-900">{mat.title}</p>
                        <p className="text-xs text-slate-500">
                          {getFileTypeLabel(mat.file_name, mat.file_mime)} · {formatFileSize(mat.file_size)} ·{' '}
                          {formatDate(mat.created_at)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownloadMaterial(mat)}
                      className="rounded-md border border-slate-200 p-2 text-teal-700 hover:border-teal-500 hover:bg-teal-50"
                      aria-label={`Download ${mat.title}`}
                    >
                      <Download className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <ConfirmDialog
        isOpen={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        onConfirm={handleLeave}
        loading={leaving}
        title={`Leave "${classroom?.name}"?`}
        description="You can rejoin later with the classroom joining code."
        confirmLabel="Leave Classroom"
      />
    </DashboardLayout>
  );
}
