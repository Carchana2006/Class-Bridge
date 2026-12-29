import { useCallback, useEffect, useState } from 'react';
import { Download, FileCheck2 } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { STORAGE_BUCKETS } from '../../lib/constants';
import { downloadPrivateFile, formatFileSize } from '../../lib/files';
import { formatDateTime, getSubmissionStatusMeta } from '../../lib/format';
import { fetchStudentSubmissions } from '../../services/submissionService';

export function StudentSubmissionsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const data = await fetchStudentSubmissions(user.id);
      setSubmissions(data);
    } catch (err) {
      toast.error(err.message || 'Could not load your submissions.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDownload = async (sub) => {
    try {
      await downloadPrivateFile(STORAGE_BUCKETS.STUDENT_SUBMISSIONS, sub.file_path, sub.file_name);
    } catch (err) {
      toast.error(err.message || 'Could not download file.');
    }
  };

  return (
    <DashboardLayout
      title="My Submissions"
      subtitle="Review your submitted homework files, statuses, marks, and teacher feedback"
    >
      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner size="lg" />
        </div>
      ) : submissions.length === 0 ? (
        <EmptyState
          icon={FileCheck2}
          title="No submissions yet"
          description="Homework files you upload on the Assignments page will appear here."
        />
      ) : (
        <Card padding="p-0" className="overflow-hidden">
          {/* Mobile Cards */}
          <ul className="divide-y divide-slate-100 md:hidden">
            {submissions.map((sub) => {
              const statusMeta = getSubmissionStatusMeta(sub.status);
              return (
                <li key={sub.id} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-navy-900">
                        {sub.assignment?.title || 'Assignment'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {sub.assignment?.classroom?.name || 'Classroom'}
                      </p>
                    </div>
                    <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>{formatDateTime(sub.submitted_at)}</span>
                    {sub.marks_awarded !== null && sub.marks_awarded !== undefined && (
                      <span className="font-semibold text-navy-900 tabular-nums">
                        Marks: {sub.marks_awarded}
                        {sub.assignment?.max_marks ? ` / ${sub.assignment.max_marks}` : ''}
                      </span>
                    )}
                  </div>
                  {sub.comment && (
                    <p className="text-xs text-slate-600">
                      <span className="font-medium">Note:</span> {sub.comment}
                    </p>
                  )}
                  {sub.feedback && (
                    <p className="rounded-md bg-teal-50 px-3 py-2 text-xs text-teal-900">
                      <span className="font-medium">Feedback:</span> {sub.feedback}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDownload(sub)}
                    className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-teal-700 hover:bg-teal-50"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {sub.file_name} ({formatFileSize(sub.file_size)})
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">Assignment</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Submitted At</th>
                  <th className="px-6 py-3">Marks</th>
                  <th className="px-6 py-3">File</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {submissions.map((sub) => {
                  const statusMeta = getSubmissionStatusMeta(sub.status);
                  return (
                    <tr key={sub.id} className="hover:bg-slate-50/70 align-top">
                      <td className="px-6 py-4">
                        <p className="font-semibold text-navy-900">
                          {sub.assignment?.title || 'Assignment'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {sub.assignment?.classroom?.name || 'Classroom'}
                        </p>
                        {sub.comment && (
                          <p className="mt-1.5 text-xs text-slate-600">
                            <span className="font-medium">Note:</span> {sub.comment}
                          </p>
                        )}
                        {sub.feedback && (
                          <p className="mt-1 text-xs text-teal-800">
                            <span className="font-medium">Feedback:</span> {sub.feedback}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                      </td>
                      <td className="px-6 py-4 text-slate-600 whitespace-nowrap">
                        {formatDateTime(sub.submitted_at)}
                      </td>
                      <td className="px-6 py-4 text-slate-800 tabular-nums whitespace-nowrap">
                        {sub.marks_awarded !== null && sub.marks_awarded !== undefined
                          ? `${sub.marks_awarded}${
                              sub.assignment?.max_marks ? ` / ${sub.assignment.max_marks}` : ''
                            }`
                          : '—'}
                      </td>
                      <td className="px-6 py-4">
                        <button
                          type="button"
                          onClick={() => handleDownload(sub)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:underline"
                        >
                          <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {sub.file_name} ({formatFileSize(sub.file_size)})
                          </span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </DashboardLayout>
  );
}
