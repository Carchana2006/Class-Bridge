import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  FolderOpen,
  LogOut,
  Plus,
  UserCheck,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  fetchStudentClassrooms,
  joinClassroomByCode,
  leaveClassroom,
} from '../../services/classroomService';

export function StudentClassroomsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [classrooms, setClassrooms] = useState([]);
  const [loading, setLoading] = useState(true);

  const [joinOpen, setJoinOpen] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [joining, setJoining] = useState(false);

  const [leaveTarget, setLeaveTarget] = useState(null);
  const [leaving, setLeaving] = useState(false);

  const loadClassrooms = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const data = await fetchStudentClassrooms(user.id);
      setClassrooms(data);
    } catch (err) {
      toast.error(err.message || 'Could not load your classrooms.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, toast]);

  useEffect(() => {
    loadClassrooms();
  }, [loadClassrooms]);

  const handleJoin = async (e) => {
    e.preventDefault();
    setJoinError('');
    const clean = joinCode.trim().toUpperCase();
    if (clean.length < 5) {
      setJoinError('Enter the classroom joining code provided by your teacher.');
      return;
    }

    setJoining(true);
    try {
      const joined = await joinClassroomByCode(clean);
      toast.success(`Joined "${joined.name}".`, 'Enrolled');
      setJoinCode('');
      setJoinOpen(false);
      await loadClassrooms();
    } catch (err) {
      setJoinError(err.message || 'Could not join classroom.');
    } finally {
      setJoining(false);
    }
  };

  const handleLeave = async () => {
    if (!leaveTarget) return;
    setLeaving(true);
    try {
      await leaveClassroom(leaveTarget.id, user.id);
      setClassrooms((prev) => prev.filter((c) => c.id !== leaveTarget.id));
      toast.success(`You left "${leaveTarget.name}".`, 'Left classroom');
      setLeaveTarget(null);
    } catch (err) {
      toast.error(err.message || 'Could not leave classroom.');
    } finally {
      setLeaving(false);
    }
  };

  return (
    <DashboardLayout
      title="My Classrooms"
      subtitle="Join new classes using your teacher's code and open enrolled courses"
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-600">
            Enrolled in <strong className="text-navy-900">{classrooms.length}</strong>{' '}
            {classrooms.length === 1 ? 'classroom' : 'classrooms'}
          </p>
          <Button variant="teal" icon={Plus} onClick={() => setJoinOpen(true)}>
            Join Classroom
          </Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Spinner size="lg" />
          </div>
        ) : classrooms.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="You haven't joined any classrooms yet"
            description="Ask your teacher for a 6-character classroom joining code and click Join Classroom."
            action={
              <Button variant="teal" icon={Plus} onClick={() => setJoinOpen(true)}>
                Join with Code
              </Button>
            }
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {classrooms.map((cls) => (
              <Card key={cls.id} interactive className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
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
                      onClick={() => setLeaveTarget(cls)}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Leave classroom"
                      aria-label={`Leave ${cls.name}`}
                    >
                      <LogOut className="h-4 w-4" />
                    </button>
                  </div>

                  <p className="mt-2 line-clamp-2 text-sm text-slate-600 min-h-[40px]">
                    {cls.description || 'No description provided.'}
                  </p>

                  <div className="mt-3 flex items-center gap-2 text-xs text-slate-600">
                    <UserCheck className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span className="truncate">{cls.teacher?.full_name || 'Instructor'}</span>
                  </div>

                  <div className="mt-4 flex items-center gap-4 border-t border-slate-100 pt-3 text-xs font-medium text-slate-600">
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <ClipboardList className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      {cls.assignmentCount} {cls.assignmentCount === 1 ? 'assignment' : 'assignments'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <FolderOpen className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      {cls.materialCount} {cls.materialCount === 1 ? 'material' : 'materials'}
                    </span>
                  </div>
                </div>

                <div className="mt-4">
                  <Link to={`/student/classrooms/${cls.id}`}>
                    <Button variant="secondary" size="sm" fullWidth icon={ArrowRight} iconPosition="right">
                      Open Classroom
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Join Classroom Modal */}
      <Modal
        isOpen={joinOpen}
        onClose={() => !joining && setJoinOpen(false)}
        title="Join a Classroom"
        description="Enter the joining code shared by your teacher."
        footer={
          <>
            <Button variant="secondary" onClick={() => setJoinOpen(false)} disabled={joining}>
              Cancel
            </Button>
            <Button variant="teal" loading={joining} onClick={handleJoin}>
              Join Classroom
            </Button>
          </>
        }
      >
        <form onSubmit={handleJoin} className="space-y-4">
          <Input
            label="Classroom code"
            placeholder="e.g. AB7K9P"
            value={joinCode}
            onChange={(e) => {
              setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12));
              setJoinError('');
            }}
            error={joinError}
            className="font-mono uppercase"
            autoFocus
            disabled={joining}
          />
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(leaveTarget)}
        onClose={() => setLeaveTarget(null)}
        onConfirm={handleLeave}
        loading={leaving}
        title={`Leave "${leaveTarget?.name}"?`}
        description="You will lose access to this classroom's assignments and study materials unless you rejoin with the code."
        confirmLabel="Leave Classroom"
      />
    </DashboardLayout>
  );
}
