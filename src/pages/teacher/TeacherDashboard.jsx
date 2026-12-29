import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  Clock,
  FileCheck2,
  PlusCircle,
  Users,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { ROUTES } from '../../lib/constants';
import { formatDateTime, formatRelativeTime, getSubmissionStatusMeta } from '../../lib/format';
import { fetchTeacherClassrooms } from '../../services/classroomService';
import { fetchTeacherAssignments } from '../../services/assignmentService';
import { fetchRecentTeacherSubmissions } from '../../services/submissionService';

export function TeacherDashboard() {
  const { user, profile } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [classrooms, setClassrooms] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [recentSubmissions, setRecentSubmissions] = useState([]);

  const loadData = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [cls, asg, subs] = await Promise.all([
        fetchTeacherClassrooms(user.id),
        fetchTeacherAssignments(user.id),
        fetchRecentTeacherSubmissions(user.id, 6),
      ]);
      setClassrooms(cls);
      setAssignments(asg);
      setRecentSubmissions(subs);
    } catch (err) {
      toast.error(err.message || 'Could not load dashboard overview.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totalStudents = classrooms.reduce((sum, c) => sum + c.studentCount, 0);
  const pendingSubmissions = assignments.reduce((sum, a) => sum + a.pendingCount, 0);
  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'Teacher';

  const metrics = [
    { label: 'Total Classrooms', value: classrooms.length, icon: BookOpen, tone: 'bg-navy-50 text-navy-800' },
    { label: 'Total Students', value: totalStudents, icon: Users, tone: 'bg-teal-50 text-teal-700' },
    { label: 'Total Assignments', value: assignments.length, icon: ClipboardList, tone: 'bg-sky-50 text-sky-700' },
    { label: 'Pending Submissions', value: pendingSubmissions, icon: Clock, tone: 'bg-amber-50 text-amber-700' },
  ];

  return (
    <DashboardLayout
      title="Teacher Dashboard"
      subtitle="Overview of your classrooms, assignments, and student submissions"
    >
      <div className="space-y-6">
        {/* Welcome Header */}
        <Card className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              Welcome back
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-navy-900">{displayName}</h2>
            <p className="mt-1 text-sm text-slate-600">
              Manage your classrooms, track deadlines, and review incoming homework.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link to={ROUTES.TEACHER_CREATE_CLASSROOM}>
              <Button variant="primary" icon={PlusCircle}>
                Create Classroom
              </Button>
            </Link>
            <Link to={ROUTES.TEACHER_ASSIGNMENTS}>
              <Button variant="teal" icon={ClipboardList}>
                Assignments
              </Button>
            </Link>
          </div>
        </Card>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Spinner size="lg" />
          </div>
        ) : (
          <>
            {/* Metrics Row */}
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

            {/* Two-column activity */}
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Recent Assignments */}
              <Card padding="p-0" className="overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                  <h3 className="font-display text-base font-bold text-navy-900">
                    Recently Created Assignments
                  </h3>
                  <Link
                    to={ROUTES.TEACHER_ASSIGNMENTS}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
                  >
                    View all <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {assignments.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={ClipboardList}
                      title="No assignments yet"
                      description="Create a classroom first, then publish assignments with deadlines and attachments."
                      action={
                        <Link to={ROUTES.TEACHER_ASSIGNMENTS}>
                          <Button size="sm" variant="primary">
                            Go to Assignments
                          </Button>
                        </Link>
                      }
                    />
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {assignments.slice(0, 5).map((item) => (
                      <li key={item.id}>
                        <Link
                          to={`${ROUTES.TEACHER_SUBMISSIONS}?assignment=${item.id}`}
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
                          <div className="shrink-0 text-right">
                            <p className="text-xs font-semibold text-navy-900 tabular-nums">
                              {item.submittedCount}/{item.enrolledCount}
                            </p>
                            <p className="text-[11px] text-slate-500">submitted</p>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              {/* Recent Student Submissions */}
              <Card padding="p-0" className="overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                  <h3 className="font-display text-base font-bold text-navy-900">
                    Recent Student Submissions
                  </h3>
                  <Link
                    to={ROUTES.TEACHER_SUBMISSIONS}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
                  >
                    Track all <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {recentSubmissions.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={FileCheck2}
                      title="No submissions yet"
                      description="Once students submit homework files, they will appear here with timestamps and status."
                    />
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {recentSubmissions.map((sub) => {
                      const statusMeta = getSubmissionStatusMeta(sub.status);
                      return (
                        <li key={sub.id}>
                          <Link
                            to={`${ROUTES.TEACHER_SUBMISSIONS}?assignment=${sub.assignment_id}`}
                            className="flex items-center justify-between gap-4 px-6 py-3.5 transition-colors hover:bg-slate-50"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-navy-900">
                                {sub.student?.full_name || 'Student'}
                              </p>
                              <p className="mt-0.5 truncate text-xs text-slate-500">
                                {sub.assignment?.title} · {formatRelativeTime(sub.submitted_at)}
                              </p>
                            </div>
                            <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                          </Link>
                        </li>
                      );
                    })}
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
