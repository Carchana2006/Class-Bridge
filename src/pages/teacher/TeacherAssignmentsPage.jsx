import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ClipboardList,
  Download,
  FileCheck2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { FileUpload } from '../../components/ui/FileUpload';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Badge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { ROUTES, STORAGE_BUCKETS } from '../../lib/constants';
import { downloadPrivateFile, formatFileSize } from '../../lib/files';
import { combineDateAndTime, formatDate, formatDateTime, isPastDeadline, toDateAndTimeInputs } from '../../lib/format';
import { fetchTeacherClassrooms } from '../../services/classroomService';
import {
  createAssignment,
  deleteAssignment,
  fetchTeacherAssignments,
  updateAssignment,
} from '../../services/assignmentService';

function buildEmptyForm(defaultClassroomId = '') {
  const { dueDate, dueTime } = toDateAndTimeInputs();
  return {
    classroomId: defaultClassroomId,
    title: '',
    description: '',
    dueDate,
    dueTime,
    maxMarks: '',
    allowResubmission: true,
    file: null,
    removeExistingFile: false,
  };
}

export function TeacherAssignmentsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const initialClassroomFilter = searchParams.get('classroom') || '';

  const [loading, setLoading] = useState(true);
  const [classrooms, setClassrooms] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [classroomFilter, setClassroomFilter] = useState(initialClassroomFilter);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(buildEmptyForm());
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [cls, asg] = await Promise.all([
        fetchTeacherClassrooms(user.id),
        fetchTeacherAssignments(user.id),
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

  const openCreateModal = () => {
    if (classrooms.length === 0) {
      toast.warning('Create a classroom before creating an assignment.');
      return;
    }
    setEditing(null);
    setForm(buildEmptyForm(classroomFilter || classrooms[0]?.id || ''));
    setFormErrors({});
    setModalOpen(true);
  };

  const openEditModal = (assignment) => {
    const { dueDate, dueTime } = toDateAndTimeInputs(assignment.due_at);
    setEditing(assignment);
    setForm({
      classroomId: assignment.classroom_id,
      title: assignment.title,
      description: assignment.description || '',
      dueDate,
      dueTime,
      maxMarks: assignment.max_marks ?? '',
      allowResubmission: Boolean(assignment.allow_resubmission),
      file: null,
      removeExistingFile: false,
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    const errs = {};
    if (!form.classroomId) errs.classroomId = 'Select a classroom.';
    if (form.title.trim().length < 2) errs.title = 'Title must be at least 2 characters.';
    const dueAt = combineDateAndTime(form.dueDate, form.dueTime);
    if (!dueAt) errs.dueDate = 'Choose a valid due date and time.';
    if (form.maxMarks !== '' && (Number.isNaN(Number(form.maxMarks)) || Number(form.maxMarks) <= 0)) {
      errs.maxMarks = 'Enter a positive number.';
    }

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateAssignment(editing, { ...form, dueAt });
        toast.success('Assignment updated.', 'Saved');
      } else {
        await createAssignment({ teacherId: user.id, ...form, dueAt });
        toast.success('Assignment published to classroom students.', 'Created');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Could not save assignment.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteAssignment(deleteTarget);
      setAssignments((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      toast.success('Assignment deleted.', 'Deleted');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message || 'Could not delete assignment.');
    } finally {
      setDeleting(false);
    }
  };

  const handleDownload = async (assignment) => {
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

  const filtered = assignments.filter((a) => {
    if (classroomFilter && a.classroom_id !== classroomFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      a.title.toLowerCase().includes(q) ||
      a.description?.toLowerCase().includes(q) ||
      a.classroom?.name?.toLowerCase().includes(q)
    );
  });

  return (
    <DashboardLayout
      title="Assignments"
      subtitle="Create coursework with deadlines, attachments, and live submission counts"
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:max-w-xl">
            <Input
              placeholder="Search assignments..."
              icon={Search}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Select
              value={classroomFilter}
              onChange={(e) => setClassroomFilter(e.target.value)}
              className="sm:w-56"
            >
              <option value="">All classrooms</option>
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
          <Button variant="primary" icon={Plus} onClick={openCreateModal}>
            New Assignment
          </Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Spinner size="lg" />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title={assignments.length === 0 ? 'No assignments published yet' : 'No matching assignments'}
            description={
              classrooms.length === 0
                ? 'Create a classroom first so you can publish assignments to students.'
                : 'Click "New Assignment" to post homework with a due date and optional attachment.'
            }
            action={
              classrooms.length === 0 ? (
                <Link to={ROUTES.TEACHER_CREATE_CLASSROOM}>
                  <Button variant="primary">Create Classroom</Button>
                </Link>
              ) : (
                assignments.length === 0 && (
                  <Button variant="primary" icon={Plus} onClick={openCreateModal}>
                    Create First Assignment
                  </Button>
                )
              )
            }
          />
        ) : (
          <div className="space-y-4">
            {filtered.map((item) => {
              const past = isPastDeadline(item.due_at);
              return (
                <Card key={item.id} className="p-5 sm:p-6">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="navy">{item.classroom?.name || 'Classroom'}</Badge>
                        {past ? (
                          <Badge variant="warning">Past due</Badge>
                        ) : (
                          <Badge variant="teal">Open</Badge>
                        )}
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
                        <span>Created {formatDate(item.created_at)}</span>
                        {item.attachment_path && (
                          <button
                            type="button"
                            onClick={() => handleDownload(item)}
                            className="inline-flex items-center gap-1 font-medium text-teal-700 hover:text-teal-800 hover:underline"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            {item.attachment_name} ({formatFileSize(item.attachment_size)})
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-3 shrink-0 lg:items-end">
                      <div className="flex items-center gap-4 rounded-md border border-slate-200 bg-slate-50 px-4 py-2.5">
                        <div className="text-center">
                          <p className="font-display text-lg font-bold text-emerald-700 tabular-nums">
                            {item.submittedCount}
                          </p>
                          <p className="text-[11px] font-medium text-slate-500">Submitted</p>
                        </div>
                        <div className="h-7 w-px bg-slate-200" />
                        <div className="text-center">
                          <p className="font-display text-lg font-bold text-amber-700 tabular-nums">
                            {item.pendingCount}
                          </p>
                          <p className="text-[11px] font-medium text-slate-500">Pending</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Link to={`${ROUTES.TEACHER_SUBMISSIONS}?assignment=${item.id}`}>
                          <Button variant="teal" size="sm" icon={FileCheck2}>
                            Track Submissions
                          </Button>
                        </Link>
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={Pencil}
                          onClick={() => openEditModal(item)}
                        >
                          Edit
                        </Button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="rounded-md border border-slate-200 p-2 text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                          aria-label={`Delete ${item.title}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Assignment Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? 'Edit Assignment' : 'Create Assignment'}
        description="Assign homework to a classroom with a deadline and optional attachment."
        maxWidth="max-w-xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button variant="primary" loading={saving} onClick={handleSave}>
              {editing ? 'Save Changes' : 'Publish Assignment'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Select
            label="Classroom"
            value={form.classroomId}
            onChange={(e) => setForm((p) => ({ ...p, classroomId: e.target.value }))}
            error={formErrors.classroomId}
            disabled={saving}
          >
            {classrooms.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.subject})
              </option>
            ))}
          </Select>

          <Input
            label="Assignment title"
            placeholder="e.g. Week 3 Lab — Binary Search Trees"
            value={form.title}
            onChange={(e) => {
              setForm((p) => ({ ...p, title: e.target.value }));
              setFormErrors((p) => ({ ...p, title: undefined }));
            }}
            error={formErrors.title}
            disabled={saving}
          />

          <Textarea
            label="Detailed description"
            optional
            rows={4}
            placeholder="Outline instructions, grading criteria, and submission requirements..."
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            disabled={saving}
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Due date"
              type="date"
              value={form.dueDate}
              onChange={(e) => setForm((p) => ({ ...p, dueDate: e.target.value }))}
              error={formErrors.dueDate}
              disabled={saving}
            />
            <Input
              label="Due time"
              type="time"
              value={form.dueTime}
              onChange={(e) => setForm((p) => ({ ...p, dueTime: e.target.value }))}
              disabled={saving}
            />
            <Input
              label="Max marks"
              type="number"
              min="1"
              step="any"
              optional
              placeholder="e.g. 100"
              value={form.maxMarks}
              onChange={(e) => setForm((p) => ({ ...p, maxMarks: e.target.value }))}
              error={formErrors.maxMarks}
              disabled={saving}
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.allowResubmission}
              onChange={(e) => setForm((p) => ({ ...p, allowResubmission: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
            />
            <span>Allow students to replace their submission before the deadline</span>
          </label>

          <FileUpload
            label="Teacher attachment"
            optional
            file={form.file}
            onChange={(file) => setForm((p) => ({ ...p, file, removeExistingFile: false }))}
            existingFileName={!form.removeExistingFile ? editing?.attachment_name : null}
            existingFileSize={!form.removeExistingFile ? editing?.attachment_size : null}
            onRemoveExisting={
              editing?.attachment_path
                ? () => setForm((p) => ({ ...p, removeExistingFile: true }))
                : undefined
            }
            disabled={saving}
          />
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title={`Delete "${deleteTarget?.title}"?`}
        description="This deletes the assignment, its attachment, and all student submissions for this assignment."
        confirmLabel="Delete Assignment"
      />
    </DashboardLayout>
  );
}
