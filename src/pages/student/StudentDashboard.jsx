import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  FileText,
  FolderOpen,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { ROUTES, STORAGE_BUCKETS } from '../../lib/constants';
import { downloadPrivateFile, formatFileSize, getFileTypeLabel } from '../../lib/files';
import { formatDate, formatDateTime, isPastDeadline } from '../../lib/format';
import { fetchStudentClassrooms } from '../../services/classroomService';
import { fetchStudentAssignments } from '../../services/assignmentService';
import { fetchStudentMaterials } from '../../services/materialService';
import { syncDeadlineReminders } from '../../services/notificationService';

export function StudentDashboard() {
  const { user, profile } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [classrooms, setClassrooms] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [materials, setMaterials] = useState([]);

  const loadData = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [cls, asg, mats] = await Promise.all([
        fetchStudentClassrooms(user.id),
        fetchStudentAssignments(user.id),
        fetchStudentMaterials(null, 5),
      ]);
      setClassrooms(cls);
      setAssignments(asg);
      setMaterials(mats);
      // Fire-and-forget deduplicated 48h deadline reminder sync
      syncDeadlineReminders(user.id, asg).catch(() => {});
    } catch (err) {
      toast.error(err.message || 'Could not load student dashboard.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const completedAssignments = assignments.filter((a) => Boolean(a.mySubmission));
  const pendingAssignments = assignments.filter((a) => !a.mySubmission);
  const upcomingDeadlines = pendingAssignments.slice(0, 5);
  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'Student';

  const metrics = [
    { label: 'Enrolled Classrooms', value: classrooms.length, icon: BookOpen, tone: 'bg-navy-50 text-navy-800' },
    { label: 'Total Assignments', value: assignments.length, icon: ClipboardList, tone: 'bg-sky-50 text-sky-700' },
    { label: 'Pending Assignments', value: pendingAssignments.length, icon: Clock, tone: 'bg-amber-50 text-amber-700' },
    { label: 'Completed', value: completedAssignments.length, icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-700' },
  ];

  const handleDownloadMaterial = async (mat) => {
    try {
      await downloadPrivateFile(STORAGE_BUCKETS.STUDY_MATERIALS, mat.file_path, mat.file_name);
    } catch (err) {
      toast.error(err.message || 'Could not download file.');
    }
  };

  return (
    <DashboardLayout
      title="Student Dashboard"
      subtitle="Your classes, upcoming deadlines, and latest study materials"
    >
      <div className="space-y-6">
        <Card className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              Welcome back
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-navy-900">{displayName}</h2>
            <p className="mt-1 text-sm text-slate-600">
              Keep track of your assignments, download notes, and turn in coursework on time.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link to={ROUTES.STUDENT_CLASSROOMS}>
              <Button variant="teal" icon={BookOpen}>
                Join / View Classes
              </Button>
            </Link>
            <Link to={ROUTES.STUDENT_ASSIGNMENTS}>
              <Button variant="secondary" icon={ClipboardList}>
                My Assignments
              </Button>
            </Link>
          </div>
        </Card>

        {loading ? (
          <div className="flex justify-center py-16">
            <Spinner size="lg" />
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {metrics.map((metric) => {
                const Icon = metric.icon;
                return (
                  <Card key={metric.label} padding="p-5">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-slate-500">{metric.label}</p>
                        <p className="mt-1.5 font-display text-2xl font-bold text-navy-900 tabular-nums">
                          {metric.value}
                        </p>
                      </div>
                      <div className={`flex h-10 w-10 items-center justify-center rounded-md ${metric.tone}`}>
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Upcoming Deadlines */}
              <Card padding="p-0" className="overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                  <h3 className="font-display text-base font-bold text-navy-900">
                    Upcoming Deadlines
                  </h3>
                  <Link
                    to={ROUTES.STUDENT_ASSIGNMENTS}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
                  >
                    View all <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {upcomingDeadlines.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={CheckCircle2}
                      title={
                        classrooms.length === 0
                          ? 'No classrooms joined yet'
                          : 'No pending assignments'
                      }
                      description={
                        classrooms.length === 0
                          ? 'Join a classroom with your teacher’s code to see assignments.'
                          : 'You are all caught up on your homework.'
                      }
                      action={
                        classrooms.length === 0 && (
                          <Link to={ROUTES.STUDENT_CLASSROOMS}>
                            <Button size="sm" variant="teal">
                              Join a Classroom
                            </Button>
                          </Link>
                        )
                      }
                    />
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {upcomingDeadlines.map((item) => {
                      const overdue = isPastDeadline(item.due_at);
                      return (
                        <li key={item.id}>
                          <Link
                            to={`${ROUTES.STUDENT_ASSIGNMENTS}?highlight=${item.id}`}
                            className="flex items-center justify-between gap-4 px-6 py-3.5 transition-colors hover:bg-slate-50"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-navy-900">
                                {item.title}
                              </p>
                              <p className="mt-0.5 truncate text-xs text-slate-500">
                                {item.classroom?.name} · Due {formatDateTime(item.due_at)}
                              </p>
                            </div>
                            <Badge variant={overdue ? 'danger' : 'warning'}>
                              {overdue ? 'Overdue' : 'Pending'}
                            </Badge>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>

              {/* Recently Uploaded Study Materials */}
              <Card padding="p-0" className="overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                  <h3 className="font-display text-base font-bold text-navy-900">
                    Recent Study Materials
                  </h3>
                  <Link
                    to={ROUTES.STUDENT_MATERIALS}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
                  >
                    Browse all <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {materials.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={FolderOpen}
                      title="No study materials yet"
                      description="Materials shared by your teachers will appear here."
                    />
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {materials.map((mat) => (
                      <li
                        key={mat.id}
                        className="flex items-center justify-between gap-4 px-6 py-3.5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-navy-50 text-navy-800">
                            <FileText className="h-4 w-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-navy-900">
                              {mat.title}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {mat.classroom?.name} · {getFileTypeLabel(mat.file_name, mat.file_mime)} ·{' '}
                              {formatFileSize(mat.file_size)} · {formatDate(mat.created_at)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDownloadMaterial(mat)}
                          className="shrink-0 rounded-md border border-slate-200 p-2 text-teal-700 transition-colors hover:border-teal-500 hover:bg-teal-50"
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
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
