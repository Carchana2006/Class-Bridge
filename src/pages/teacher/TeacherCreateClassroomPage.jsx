import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Textarea } from '../../components/ui/Textarea';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { ROUTES } from '../../lib/constants';
import { createClassroom, generateUniqueJoinCode } from '../../services/classroomService';

export function TeacherCreateClassroomPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [values, setValues] = useState({
    name: '',
    subject: '',
    description: '',
    joinCode: '',
  });
  const [errors, setErrors] = useState({});
  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleGenerateCode = async () => {
    setGenerating(true);
    try {
      const code = await generateUniqueJoinCode();
      setValues((prev) => ({ ...prev, joinCode: code }));
      if (errors.joinCode) setErrors((prev) => ({ ...prev, joinCode: undefined }));
    } catch (err) {
      toast.error(err.message || 'Could not generate join code.');
    } finally {
      setGenerating(false);
    }
  };

  useEffect(() => {
    handleGenerateCode();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (values.name.trim().length < 2) nextErrors.name = 'Classroom name must be at least 2 characters.';
    if (values.subject.trim().length < 2) nextErrors.subject = 'Subject is required.';
    if (values.joinCode.trim().length < 5) nextErrors.joinCode = 'Join code must be at least 5 characters.';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const created = await createClassroom({
        teacherId: user.id,
        name: values.name,
        subject: values.subject,
        description: values.description,
        joinCode: values.joinCode,
      });
      toast.success(`Classroom "${created.name}" created with code ${created.join_code}.`, 'Classroom created');
      navigate(`/teacher/classrooms/${created.id}`);
    } catch (err) {
      toast.error(err.message || 'Could not create classroom.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="Create Classroom"
      subtitle="Set up a new class and generate a unique student joining code"
    >
      <div className="max-w-2xl space-y-5">
        <Link
          to={ROUTES.TEACHER_CLASSROOMS}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to My Classrooms
        </Link>

        <Card>
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <Input
              label="Classroom name"
              placeholder="e.g. Data Structures — Section A"
              value={values.name}
              onChange={(e) => {
                setValues((prev) => ({ ...prev, name: e.target.value }));
                setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              error={errors.name}
              disabled={submitting}
            />

            <Input
              label="Subject"
              placeholder="e.g. Computer Science"
              value={values.subject}
              onChange={(e) => {
                setValues((prev) => ({ ...prev, subject: e.target.value }));
                setErrors((prev) => ({ ...prev, subject: undefined }));
              }}
              error={errors.subject}
              disabled={submitting}
            />

            <Textarea
              label="Description"
              optional
              rows={4}
              placeholder="Add syllabus overview, schedule, or instructions for students..."
              value={values.description}
              onChange={(e) => setValues((prev) => ({ ...prev, description: e.target.value }))}
              disabled={submitting}
            />

            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Input
                  label="Unique classroom joining code"
                  value={values.joinCode}
                  onChange={(e) => {
                    setValues((prev) => ({
                      ...prev,
                      joinCode: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10),
                    }));
                    setErrors((prev) => ({ ...prev, joinCode: undefined }));
                  }}
                  error={errors.joinCode}
                  helperText="Students enter this code to join your classroom."
                  className="font-mono"
                  disabled={submitting}
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                icon={RefreshCw}
                loading={generating}
                onClick={handleGenerateCode}
                className="sm:mb-6"
              >
                Regenerate
              </Button>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
              <Link to={ROUTES.TEACHER_CLASSROOMS}>
                <Button variant="secondary" disabled={submitting}>
                  Cancel
                </Button>
              </Link>
              <Button type="submit" variant="primary" loading={submitting}>
                Create Classroom
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </DashboardLayout>
  );
}
