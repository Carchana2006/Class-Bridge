import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, FileText, FolderOpen, Search } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Badge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { STORAGE_BUCKETS } from '../../lib/constants';
import { downloadPrivateFile, formatFileSize, getFileTypeLabel } from '../../lib/files';
import { formatDate } from '../../lib/format';
import { fetchStudentClassrooms } from '../../services/classroomService';
import { fetchStudentMaterials } from '../../services/materialService';

export function StudentMaterialsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const initialClassroom = searchParams.get('classroom') || '';

  const [loading, setLoading] = useState(true);
  const [classrooms, setClassrooms] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [classroomFilter, setClassroomFilter] = useState(initialClassroom);
  const [search, setSearch] = useState('');

  const loadData = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [cls, mats] = await Promise.all([
        fetchStudentClassrooms(user.id),
        fetchStudentMaterials(),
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
      subtitle="Browse and download lecture notes, slides, and documents from your classes"
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row">
          <Input
            placeholder="Search materials..."
            icon={Search}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="sm:max-w-xs"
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

        {loading ? (
          <div className="flex justify-center py-16">
            <Spinner size="lg" />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={FolderOpen}
            title={materials.length === 0 ? 'No study materials available yet' : 'No matching materials'}
            description={
              classrooms.length === 0
                ? 'Join a classroom to browse study materials uploaded by your teachers.'
                : 'Try adjusting your search or classroom filter.'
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
                  <p className="mt-3 text-xs font-medium text-slate-500">{mat.classroom?.name}</p>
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

                <div className="mt-4 border-t border-slate-100 pt-3.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={Download}
                    onClick={() => handleDownload(mat)}
                    fullWidth
                  >
                    Download Material
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
