import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Download,
  FileText,
  FolderOpen,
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
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { ROUTES, STORAGE_BUCKETS } from '../../lib/constants';
import { downloadPrivateFile, formatFileSize, getFileTypeLabel } from '../../lib/files';
import { formatDate } from '../../lib/format';
import { fetchTeacherClassrooms } from '../../services/classroomService';
import {
  createStudyMaterial,
  deleteStudyMaterial,
  fetchTeacherMaterials,
  updateStudyMaterial,
} from '../../services/materialService';

export function TeacherMaterialsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const initialClassroom = searchParams.get('classroom') || '';

  const [loading, setLoading] = useState(true);
  const [classrooms, setClassrooms] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [classroomFilter, setClassroomFilter] = useState(initialClassroom);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ classroomId: '', title: '', description: '', file: null });
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [cls, mats] = await Promise.all([
        fetchTeacherClassrooms(user.id),
        fetchTeacherMaterials(user.id),
      ]);
      setClassrooms(cls);
      setMaterials(mats);
    } catch (err) {
      toast.error(err.message || 'Could not load study materials.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    if (classrooms.length === 0) {
      toast.warning('Create a classroom before uploading study materials.');
      return;
    }
    setEditing(null);
    setForm({
      classroomId: classroomFilter || classrooms[0]?.id || '',
      title: '',
      description: '',
      file: null,
    });
    setModalOpen(true);
  };

  const openEditModal = (material) => {
    setEditing(material);
    setForm({
      classroomId: material.classroom_id,
      title: material.title,
      description: material.description || '',
      file: null,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.classroomId || form.title.trim().length < 2) {
      toast.error('Please select a classroom and enter a material title.');
      return;
    }
    if (!editing && !form.file) {
      toast.error('Please choose a file to upload.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateStudyMaterial(editing, form);
        toast.success('Study material updated.', 'Updated');
      } else {
        await createStudyMaterial({ teacherId: user.id, ...form });
        toast.success('Study material uploaded and students notified.', 'Uploaded');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Could not save study material.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteStudyMaterial(deleteTarget);
      setMaterials((prev) => prev.filter((m) => m.id !== deleteTarget.id));
      toast.success('Study material deleted.', 'Deleted');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message || 'Could not delete material.');
    } finally {
      setDeleting(false);
    }
  };

  const handleDownload = async (material) => {
    try {
      await downloadPrivateFile(STORAGE_BUCKETS.STUDY_MATERIALS, material.file_path, material.file_name);
    } catch (err) {
      toast.error(err.message || 'Could not download file.');
    }
  };

  const filtered = materials.filter((m) => {
    if (classroomFilter && m.classroom_id !== classroomFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      m.title.toLowerCase().includes(q) ||
      m.file_name.toLowerCase().includes(q) ||
      m.classroom?.name?.toLowerCase().includes(q)
    );
  });

  return (
    <DashboardLayout
      title="Study Materials"
      subtitle="Upload lecture notes, slides, spreadsheets, and images organized by classroom"
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:max-w-xl">
            <Input
              placeholder="Search materials..."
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
            Upload Material
          </Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Spinner size="lg" />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={FolderOpen}
            title={materials.length === 0 ? 'No study materials uploaded yet' : 'No matching materials'}
            description={
              classrooms.length === 0
                ? 'Create a classroom first so you can share files with students.'
                : 'Upload PDFs, Word docs, PowerPoints, Excel sheets, or images (max 15 MB).'
            }
            action={
              classrooms.length === 0 ? (
                <Link to={ROUTES.TEACHER_CREATE_CLASSROOM}>
                  <Button variant="primary">Create Classroom</Button>
                </Link>
              ) : (
                materials.length === 0 && (
                  <Button variant="primary" icon={Plus} onClick={openCreateModal}>
                    Upload First Material
                  </Button>
                )
              )
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((mat) => (
              <Card key={mat.id} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-navy-50 text-navy-800">
                      <FileText className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <Badge variant="teal">{getFileTypeLabel(mat.file_name, mat.file_mime)}</Badge>
                  </div>

                  <p className="mt-3 text-xs font-medium text-slate-500">
                    {mat.classroom?.name}
                  </p>
                  <h2 className="mt-0.5 font-display text-base font-bold text-navy-900">
                    {mat.title}
                  </h2>
                  {mat.description && (
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                      {mat.description}
                    </p>
                  )}

                  <p className="mt-3 truncate text-xs text-slate-500" title={mat.file_name}>
                    {mat.file_name} · {formatFileSize(mat.file_size)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Uploaded {formatDate(mat.created_at)}
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={Download}
                    onClick={() => handleDownload(mat)}
                    className="flex-1"
                  >
                    Download
                  </Button>
                  <button
                    type="button"
                    onClick={() => openEditModal(mat)}
                    className="rounded-md border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-navy-900"
                    aria-label={`Edit ${mat.title}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(mat)}
                    className="rounded-md border border-slate-200 p-2 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                    aria-label={`Delete ${mat.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? 'Replace / Edit Material' : 'Upload Study Material'}
        description="PDF, Word, PowerPoint, Excel, images, or TXT (max 15 MB)."
        maxWidth="max-w-lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button variant="primary" loading={saving} onClick={handleSave}>
              {editing ? 'Save Changes' : 'Upload Material'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Select
            label="Classroom"
            value={form.classroomId}
            onChange={(e) => setForm((p) => ({ ...p, classroomId: e.target.value }))}
            disabled={saving}
          >
            {classrooms.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.subject})
              </option>
            ))}
          </Select>

          <Input
            label="Material title"
            placeholder="e.g. Lecture 4 — Normalization Slides"
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            disabled={saving}
          />

          <Textarea
            label="Description"
            optional
            rows={3}
            placeholder="Short summary of what students should review..."
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            disabled={saving}
          />

          <FileUpload
            label={editing ? 'Replace file' : 'Select file'}
            optional={Boolean(editing)}
            file={form.file}
            onChange={(file) => setForm((p) => ({ ...p, file }))}
            existingFileName={editing?.file_name}
            existingFileSize={editing?.file_size}
            disabled={saving}
          />
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title={`Delete "${deleteTarget?.title}"?`}
        description="The uploaded file will be permanently removed from Supabase Storage."
        confirmLabel="Delete Material"
      />
    </DashboardLayout>
  );
}
