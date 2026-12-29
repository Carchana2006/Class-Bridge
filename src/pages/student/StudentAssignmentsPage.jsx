import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ClipboardList,
  Download,
  Search,
  Upload,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { FileUpload } from '../../components/ui/FileUpload';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { STORAGE_BUCKETS } from '../../lib/constants';
import { downloadPrivateFile, formatFileSize } from '../../lib/files';
import { formatDateTime, getSubmissionStatusMeta, isPastDeadline } from '../../lib/format';
import { fetchStudentClassrooms } from '../../services/classroomService';
import { fetchStudentAssignments } from '../../services/assignmentService';
import { submitAssignmentWork } from '../../services/submissionService';

export function StudentAssignmentsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const initialClassroom = searchParams.get('classroom') || '';
  const highlightId = searchParams.get('highlight') || '';

  const [loading, setLoading] = useState(true);
  const [classrooms, setClassrooms] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [classroomFilter, setClassroomFilter] = useState(initialClassroom);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');

  const [activeAssignment, setActiveAssignment] = useState(null);
  const [file, setFile] = useState(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [cls, asg] = await Promise.all([
        fetchStudentClassrooms(user.id),
        fetchStudentAssignments(user.id),
      ]);
      setClassrooms(cls);
      setAssignments(asg);
    } catch (err) {
      toast.error(err.message || 'Could not load assignments.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openSubmitModal = (assignment) => {
    setActiveAssignment(assignment);
    setFile(null);
    setComment(assignment.mySubmission?.comment || '');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!activeAssignment) return;
    if (!file && !activeAssignment.mySubmission) {
      toast.error('Please select a file to upload.');
      return;
    }

    setSubmitting(true);
    try {
      await submitAssignmentWork({
        assignment: activeAssignment,
        studentId: user.id,
        file,
        comment,
        existingSubmission: activeAssignment.mySubmission,
      });
      toast.success(
        activeAssignment.mySubmission
          ? 'Submission updated.'
          : 'Your assignment was submitted successfully.',
        'Submitted'
      );
      setActiveAssignment(null);
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Could not submit assignment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadAttachment = async (assignment) => {
    try {
      await downloadPrivateFile(
        STORAGE_BUCKETS.ASSIGNMENT_ATTACHMENTS,
        assignment.attachment_path,
        assignment.attachment_name
      );
    } catch (err) {
      toast.error(err.message || 'Could not download attachment.');
    }
  };

  const handleDownloadSubmission = async (sub) => {
    try {
      await downloadPrivateFile(STORAGE_BUCKETS.STUDENT_SUBMISSIONS, sub.file_path, sub.file_name);
    } catch (err) {
      toast.error(err.message || 'Could not download your submitted file.');
    }
  };

  const filtered = assignments.filter((a) => {
    if (classroomFilter && a.classroom_id !== classroomFilter) return false;
    if (statusFilter !== 'all' && a.displayStatus !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      a.title.toLowerCase().includes(q) ||
      a.description?.toLowerCase().includes(q) ||
      a.classroom?.name?.toLowerCase().includes(q)
    );
  });

  const canReplaceExisting = (assignment) => {
    if (!assignment?.mySubmission) return true;
    return Boolean(assignment.allow_resubmission) && !isPastDeadline(assignment.due_at);
  };

  return (
    <DashboardLayout
      title="Assignments"
      subtitle="View deadlines, download attachments, and upload your completed homework"
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row">
          <Input
            placeholder="Search assignments..."
            icon={Search}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="sm:max-w-xs"
          />
          <Select
            value={classroomFilter}
            onChange={(e) => setClassroomFilter(e.target.value)}
            className="sm:w-52"
          >
            <option value="">All classrooms</option>
            {classrooms.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="sm:w-48"
          >
            <option value="all">All statuses</option>
            <option value="not_submitted">Not Submitted</option>
            <option value="submitted">Submitted</option>
            <option value="late">Late</option>
            <option value="returned">Returned</option>
          </Select>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Spinner size="lg" />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title={assignments.length === 0 ? 'No assignments yet' : 'No matching assignments'}
            description={
              classrooms.length === 0
                ? 'Join a classroom first to receive assignments from your teacher.'
                : 'Try adjusting your filters or check back later.'
            }
          />
        ) : (
          <div className="space-y-4">
            {filtered.map((item) => {
              const statusMeta = getSubmissionStatusMeta(item.displayStatus);
              const sub = item.mySubmission;
              const overdue = !sub && isPastDeadline(item.due_at);
              const replaceable = canReplaceExisting(item);
              const highlighted = highlightId === item.id;

              return (
                <Card
                  key={item.id}
                  className={`p-5 sm:p-6 ${highlighted ? 'ring-2 ring-teal-500/60' : ''}`}
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="navy">{item.classroom?.name}</Badge>
                        <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                        {overdue && <Badge variant="danger">Overdue</Badge>}
                        {item.max_marks && <Badge variant="neutral">{item.max_marks} marks</Badge>}
                      </div>

                      <h2 className="mt-2.5 font-display text-lg font-bold text-navy-900">
                        {item.title}
                      </h2>
                      {item.description && (
                        <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                          {item.description}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
                        <span>
                          <strong className="text-slate-700">Due:</strong> {formatDateTime(item.due_at)}
                        </span>
                        {item.attachment_path && (
                          <button
                            type="button"
                            onClick={() => handleDownloadAttachment(item)}
                            className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            Teacher file: {item.attachment_name} ({formatFileSize(item.attachment_size)})
                          </button>
                        )}
                      </div>

                      {sub && (
                        <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span>
                              Submitted <strong className="text-slate-800">{formatDateTime(sub.submitted_at)}</strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDownloadSubmission(sub)}
                              className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline"
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              {sub.file_name}
                            </button>
                          </div>
                          {sub.marks_awarded !== null && sub.marks_awarded !== undefined && (
                            <p className="mt-1.5 font-semibold text-navy-900">
                              Marks: {sub.marks_awarded}
                              {item.max_marks ? ` / ${item.max_marks}` : ''}
                            </p>
                          )}
                          {sub.feedback && (
                            <p className="mt-1 text-slate-700">
                              <strong>Teacher feedback:</strong> {sub.feedback}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="shrink-0">
                      {!sub ? (
                        <Button
                          variant="teal"
                          size="sm"
                          icon={Upload}
                          onClick={() => openSubmitModal(item)}
                        >
                          Submit Work
                        </Button>
                      ) : replaceable ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={Upload}
                          onClick={() => openSubmitModal(item)}
                        >
                          Replace Submission
                        </Button>
                      ) : (
                        <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-500">
                          Locked
                        </span>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Upload / Replace Submission Modal */}
      <Modal
        isOpen={Boolean(activeAssignment)}
        onClose={() => !submitting && setActiveAssignment(null)}
        title={activeAssignment?.mySubmission ? 'Replace Submission' : 'Submit Assignment'}
        description={activeAssignment?.title}
        maxWidth="max-w-lg"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setActiveAssignment(null)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button variant="teal" loading={submitting} onClick={handleSubmit}>
              {activeAssignment?.mySubmission ? 'Update Submission' : 'Submit Homework'}
            </Button>
          </>
        }
      >
        {activeAssignment && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {isPastDeadline(activeAssignment.due_at) && !activeAssignment.mySubmission && (
              <div className="rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                The deadline ({formatDateTime(activeAssignment.due_at)}) has passed. This work will
                be automatically marked as <strong>Late</strong>.
              </div>
            )}

            <FileUpload
              label="Completed homework file"
              optional={Boolean(activeAssignment.mySubmission)}
              file={file}
              onChange={setFile}
              existingFileName={activeAssignment.mySubmission?.file_name}
              existingFileSize={activeAssignment.mySubmission?.file_size}
              disabled={submitting}
            />

            <Textarea
              label="Submission comment"
              optional
              rows={3}
              placeholder="Add an optional note for your teacher..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              disabled={submitting}
            />
          </form>
        )}
      </Modal>
    </DashboardLayout>
  );
}
