import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  MessageSquare,
  Search,
  Users,
  XCircle,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { STORAGE_BUCKETS } from '../../lib/constants';
import { downloadPrivateFile, formatFileSize } from '../../lib/files';
import { formatDateTime, getSubmissionStatusMeta } from '../../lib/format';
import { fetchTeacherAssignments } from '../../services/assignmentService';
import { fetchAssignmentTracking, returnSubmission } from '../../services/submissionService';

export function TeacherSubmissionsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedIdParam = searchParams.get('assignment') || '';

  const [assignments, setAssignments] = useState([]);
  const [loadingAssignments, setLoadingAssignments] = useState(true);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState(selectedIdParam);

  const [tracking, setTracking] = useState(null);
  const [loadingTracking, setLoadingTracking] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [reviewRow, setReviewRow] = useState(null);
  const [marksInput, setMarksInput] = useState('');
  const [feedbackInput, setFeedbackInput] = useState('');
  const [returning, setReturning] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    (async () => {
      setLoadingAssignments(true);
      try {
        const list = await fetchTeacherAssignments(user.id);
        if (!active) return;
        setAssignments(list);
        if (!selectedIdParam && list.length > 0) {
          setSelectedAssignmentId(list[0].id);
        }
      } catch (err) {
        toast.error(err.message || 'Could not load assignments.');
      } finally {
        if (active) setLoadingAssignments(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [user?.id, selectedIdParam, toast]);

  const loadTracking = useCallback(async (assignmentId) => {
    if (!assignmentId) {
      setTracking(null);
      return;
    }
    setLoadingTracking(true);
    try {
      const data = await fetchAssignmentTracking(assignmentId);
      setTracking(data);
    } catch (err) {
      toast.error(err.message || 'Could not load submission tracking.');
    } finally {
      setLoadingTracking(false);
    }
  }, [toast]);

  useEffect(() => {
    loadTracking(selectedAssignmentId);
  }, [selectedAssignmentId, loadTracking]);

  const handleAssignmentChange = (id) => {
    setSelectedAssignmentId(id);
    setSearchParams(id ? { assignment: id } : {});
  };

  const handleDownload = async (submission) => {
    try {
      await downloadPrivateFile(
        STORAGE_BUCKETS.STUDENT_SUBMISSIONS,
        submission.file_path,
        submission.file_name
      );
    } catch (err) {
      toast.error(err.message || 'Could not download submission.');
    }
  };

  const openReviewModal = (row) => {
    setReviewRow(row);
    setMarksInput(row.submission?.marks_awarded ?? '');
    setFeedbackInput(row.submission?.feedback ?? '');
  };

  const handleReturnSubmission = async (e) => {
    e.preventDefault();
    if (!reviewRow?.submission) return;
    setReturning(true);
    try {
      await returnSubmission(reviewRow.submission.id, {
        marksAwarded: marksInput,
        feedback: feedbackInput,
      });
      toast.success('Submission returned to student.', 'Returned');
      setReviewRow(null);
      await loadTracking(selectedAssignmentId);
    } catch (err) {
      toast.error(err.message || 'Could not return submission.');
    } finally {
      setReturning(false);
    }
  };

  const filteredRows = (tracking?.rows || []).filter((r) => {
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      r.studentName.toLowerCase().includes(q) ||
      r.studentEmail.toLowerCase().includes(q) ||
      r.studentCode.toLowerCase().includes(q)
    );
  });

  return (
    <DashboardLayout
      title="Student Submissions"
      subtitle="Track every student's submission status, timestamps, and download uploaded homework"
    >
      <div className="space-y-6">
        {loadingAssignments ? (
          <div className="flex justify-center py-16">
            <Spinner size="lg" />
          </div>
        ) : assignments.length === 0 ? (
          <EmptyState
            icon={FileCheck2}
            title="No assignments to track yet"
            description="Once you publish an assignment, you can monitor student submissions and download uploaded files here."
          />
        ) : (
          <>
            <Card className="p-5">
              <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <Select
                  label="Select assignment"
                  value={selectedAssignmentId}
                  onChange={(e) => handleAssignmentChange(e.target.value)}
                  className="md:max-w-md"
                >
                  {assignments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title} — {a.classroom?.name}
                    </option>
                  ))}
                </Select>
                {tracking?.assignment && (
                  <p className="text-xs text-slate-500">
                    Due: <strong className="text-slate-700">{formatDateTime(tracking.assignment.due_at)}</strong>
                    {tracking.assignment.max_marks ? ` · Max ${tracking.assignment.max_marks} marks` : ''}
                  </p>
                )}
              </div>
            </Card>

            {loadingTracking || !tracking ? (
              <div className="flex justify-center py-16">
                <Spinner size="lg" />
              </div>
            ) : (
              <>
                {/* Summary Cards */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Card padding="p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-slate-500">Total Students</p>
                        <p className="mt-1 font-display text-2xl font-bold text-navy-900 tabular-nums">
                          {tracking.summary.totalStudents}
                        </p>
                      </div>
                      <Users className="h-5 w-5 text-navy-700" aria-hidden="true" />
                    </div>
                  </Card>
                  <Card padding="p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-slate-500">Submitted</p>
                        <p className="mt-1 font-display text-2xl font-bold text-emerald-700 tabular-nums">
                          {tracking.summary.submitted}
                        </p>
                      </div>
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                    </div>
                  </Card>
                  <Card padding="p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-slate-500">Not Submitted</p>
                        <p className="mt-1 font-display text-2xl font-bold text-slate-700 tabular-nums">
                          {tracking.summary.notSubmitted}
                        </p>
                      </div>
                      <XCircle className="h-5 w-5 text-slate-400" aria-hidden="true" />
                    </div>
                  </Card>
                  <Card padding="p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-slate-500">Late Submissions</p>
                        <p className="mt-1 font-display text-2xl font-bold text-amber-700 tabular-nums">
                          {tracking.summary.late}
                        </p>
                      </div>
                      <Clock className="h-5 w-5 text-amber-600" aria-hidden="true" />
                    </div>
                  </Card>
                </div>

                {/* Search & Filter Table */}
                <Card padding="p-0" className="overflow-hidden">
                  <div className="flex flex-col gap-3 border-b border-slate-100 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <Input
                      placeholder="Search student name or email..."
                      icon={Search}
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="sm:max-w-xs"
                    />
                    <Select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="sm:w-48"
                    >
                      <option value="all">All statuses</option>
                      <option value="submitted">Submitted</option>
                      <option value="late">Late</option>
                      <option value="returned">Returned</option>
                      <option value="not_submitted">Not Submitted</option>
                    </Select>
                  </div>

                  {filteredRows.length === 0 ? (
                    <div className="p-6">
                      <EmptyState
                        icon={Users}
                        title="No matching students"
                        description={
                          tracking.rows.length === 0
                            ? 'No students are enrolled in this classroom yet.'
                            : 'Try changing your search or status filter.'
                        }
                      />
                    </div>
                  ) : (
                    <>
                      {/* Mobile Cards */}
                      <ul className="divide-y divide-slate-100 md:hidden">
                        {filteredRows.map((row) => {
                          const statusMeta = getSubmissionStatusMeta(row.status);
                          const sub = row.submission;
                          return (
                            <li key={row.studentId} className="space-y-3 p-4">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold text-navy-900">
                                    {row.studentName}
                                  </p>
                                  <p className="truncate text-xs text-slate-500">
                                    {row.studentEmail}
                                  </p>
                                </div>
                                <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                              </div>
                              {sub ? (
                                <div className="space-y-2 rounded-md border border-slate-100 bg-slate-50 p-3 text-xs">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-slate-500">
                                      {formatDateTime(sub.submitted_at)}
                                    </span>
                                    {sub.marks_awarded !== null && sub.marks_awarded !== undefined && (
                                      <span className="font-semibold text-navy-900 tabular-nums">
                                        {sub.marks_awarded}
                                        {tracking.assignment.max_marks ? ` / ${tracking.assignment.max_marks}` : ''}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2 pt-1">
                                    <Button
                                      variant="secondary"
                                      size="sm"
                                      icon={Download}
                                      onClick={() => handleDownload(sub)}
                                      className="flex-1"
                                    >
                                      File
                                    </Button>
                                    <Button
                                      variant="teal"
                                      size="sm"
                                      icon={MessageSquare}
                                      onClick={() => openReviewModal(row)}
                                      className="flex-1"
                                    >
                                      {sub.status === 'returned' ? 'Update' : 'Review'}
                                    </Button>
                                  </div>
                                </div>
                              ) : (
                                <p className="text-xs text-slate-400">Awaiting submission</p>
                              )}
                            </li>
                          );
                        })}
                      </ul>

                      {/* Desktop Table */}
                      <div className="hidden overflow-x-auto md:block">
                        <table className="w-full text-left text-sm">
                          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                            <tr>
                              <th className="px-6 py-3">Student</th>
                              <th className="px-6 py-3">Status</th>
                              <th className="px-6 py-3">Submitted At</th>
                              <th className="px-6 py-3">File</th>
                              <th className="px-6 py-3">Marks</th>
                              <th className="px-6 py-3 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {filteredRows.map((row) => {
                              const statusMeta = getSubmissionStatusMeta(row.status);
                              const sub = row.submission;
                              return (
                                <tr key={row.studentId} className="hover:bg-slate-50/70">
                                  <td className="px-6 py-3.5">
                                    <p className="font-medium text-navy-900">{row.studentName}</p>
                                    <p className="text-xs text-slate-500">{row.studentEmail}</p>
                                  </td>
                                  <td className="px-6 py-3.5">
                                    <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                                  </td>
                                  <td className="px-6 py-3.5 text-slate-600 whitespace-nowrap">
                                    {sub ? formatDateTime(sub.submitted_at) : '—'}
                                  </td>
                                  <td className="px-6 py-3.5">
                                    {sub ? (
                                      <button
                                        type="button"
                                        onClick={() => handleDownload(sub)}
                                        className="inline-flex max-w-[200px] items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800 hover:underline"
                                        title={sub.file_name}
                                      >
                                        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                        <span className="truncate">{sub.file_name}</span>
                                      </button>
                                    ) : (
                                      <span className="text-xs text-slate-400">No file</span>
                                    )}
                                  </td>
                                  <td className="px-6 py-3.5 text-slate-700 tabular-nums">
                                    {sub?.marks_awarded !== null && sub?.marks_awarded !== undefined
                                      ? `${sub.marks_awarded}${
                                          tracking.assignment.max_marks
                                            ? ` / ${tracking.assignment.max_marks}`
                                            : ''
                                        }`
                                      : '—'}
                                  </td>
                                  <td className="px-6 py-3.5 text-right whitespace-nowrap">
                                    {sub ? (
                                      <Button
                                        variant="secondary"
                                        size="sm"
                                        icon={MessageSquare}
                                        onClick={() => openReviewModal(row)}
                                      >
                                        {sub.status === 'returned' ? 'Update' : 'Review'}
                                      </Button>
                                    ) : (
                                      <span className="text-xs text-slate-400">Awaiting</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </Card>
              </>
            )}
          </>
        )}
      </div>

      {/* Review / Return Modal */}
      <Modal
        isOpen={Boolean(reviewRow)}
        onClose={() => !returning && setReviewRow(null)}
        title={`Review Submission — ${reviewRow?.studentName || ''}`}
        description={reviewRow?.submission?.file_name}
        footer={
          <>
            <Button variant="secondary" onClick={() => setReviewRow(null)} disabled={returning}>
              Cancel
            </Button>
            <Button variant="teal" loading={returning} onClick={handleReturnSubmission}>
              Return to Student
            </Button>
          </>
        }
      >
        {reviewRow?.submission && (
          <form onSubmit={handleReturnSubmission} className="space-y-4">
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5 text-sm">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Student Comment
              </p>
              <p className="mt-1 text-slate-700">
                {reviewRow.submission.comment || 'No comment provided.'}
              </p>
              <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                <span>Size: {formatFileSize(reviewRow.submission.file_size)}</span>
                <button
                  type="button"
                  onClick={() => handleDownload(reviewRow.submission)}
                  className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Download file
                </button>
              </div>
            </div>

            <Input
              label={`Marks awarded${
                tracking?.assignment?.max_marks ? ` (out of ${tracking.assignment.max_marks})` : ''
              }`}
              type="number"
              min="0"
              max={tracking?.assignment?.max_marks || undefined}
              step="any"
              optional
              value={marksInput}
              onChange={(e) => setMarksInput(e.target.value)}
            />

            <Textarea
              label="Teacher feedback"
              optional
              rows={3}
              placeholder="Write feedback for the student..."
              value={feedbackInput}
              onChange={(e) => setFeedbackInput(e.target.value)}
            />
          </form>
        )}
      </Modal>
    </DashboardLayout>
  );
}
