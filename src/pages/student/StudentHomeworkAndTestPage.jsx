import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookMarked,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Download,
  List,
  Maximize2,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Upload,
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
import { FileUpload } from '../../components/ui/FileUpload';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { supabase } from '../../lib/supabase';
import {
  downloadPrivateFile,
  formatFileSize,
  removePrivateFile,
  sanitizeFileName,
  uploadPrivateFile,
} from '../../lib/files';
import { formatDate, formatDateTime, isPastDeadline } from '../../lib/format';
import { fetchStudentClassrooms } from '../../services/classroomService';

const HOMEWORK_BUCKET = 'homework-files';

function isNativeFullscreenSupported() {
  if (typeof document === 'undefined' || typeof navigator === 'undefined') return false;
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return !isIos && typeof document.documentElement?.requestFullscreen === 'function';
}

function getDraftKey(testId, userId) {
  return `classbridge_test_draft_${testId}_${userId}`;
}

function formatTimer(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

function summarizeViolationCounts(violations = []) {
  const counts = {};
  for (const v of violations) {
    const label = v.label || v.type;
    counts[label] = (counts[label] || 0) + 1;
  }
  return Object.entries(counts)
    .map(([label, count]) => `${label} (${count}×)`)
    .join(', ');
}

export function StudentHomeworkAndTestPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('homework'); // 'homework' | 'tests'
  const [loading, setLoading] = useState(true);
  const [classrooms, setClassrooms] = useState([]);
  const [classroomFilter, setClassroomFilter] = useState('');
  const [search, setSearch] = useState('');

  // ---- Daily Homework state ----
  const [homeworks, setHomeworks] = useState([]);
  const [hwModalTarget, setHwModalTarget] = useState(null);
  const [hwFile, setHwFile] = useState(null);
  const [hwNote, setHwNote] = useState('');
  const [hwSubmitting, setHwSubmitting] = useState(false);

  // ---- MCQ Tests state ----
  const [tests, setTests] = useState([]);
  const [preStartTest, setPreStartTest] = useState(null);
  const [resultModalData, setResultModalData] = useState(null);

  // ---- Active Proctored Test Runner state ----
  const [activeTest, setActiveTest] = useState(null);
  const [activeQuestions, setActiveQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [testViewMode, setTestViewMode] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'step' : 'all'
  );
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [violations, setViolations] = useState([]);
  const [alertPopup, setAlertPopup] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [supportsFullscreen] = useState(isNativeFullscreenSupported);
  const [testSubmitting, setTestSubmitting] = useState(false);
  const [startedAt, setStartedAt] = useState(null);
  const [loadingQuestions, setLoadingQuestions] = useState(false);

  const lastViolationAtRef = useRef({});
  const submittingRef = useRef(false);
  const violationsRef = useRef([]);
  const answersRef = useRef({});
  const startedAtRef = useRef(null);
  const activeTestRef = useRef(null);

  useEffect(() => {
    violationsRef.current = violations;
  }, [violations]);
  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);
  useEffect(() => {
    startedAtRef.current = startedAt;
  }, [startedAt]);
  useEffect(() => {
    activeTestRef.current = activeTest;
  }, [activeTest]);

  const loadAll = useCallback(async () => {
    if (!user?.id || !supabase) return;
    setLoading(true);
    try {
      const [cls, hwRes, testRes] = await Promise.all([
        fetchStudentClassrooms(user.id),
        supabase
          .from('daily_homework')
          .select(`
            *,
            classroom:classrooms ( id, name, subject ),
            homework_submissions ( * )
          `)
          .order('homework_date', { ascending: false })
          .order('due_at', { ascending: true }),
        supabase
          .from('mcq_tests')
          .select(`
            *,
            classroom:classrooms ( id, name, subject ),
            mcq_questions ( id ),
            test_attempts ( * )
          `)
          .eq('is_published', true)
          .order('created_at', { ascending: false }),
      ]);

      if (hwRes.error) throw hwRes.error;
      if (testRes.error) throw testRes.error;

      setClassrooms(cls);
      setHomeworks(
        (hwRes.data || []).map((row) => ({
          ...row,
          mySubmission: (row.homework_submissions || []).find((s) => s.student_id === user.id) || null,
        }))
      );
      setTests(
        (testRes.data || []).map((row) => ({
          ...row,
          questionCount: Array.isArray(row.mcq_questions) ? row.mcq_questions.length : 0,
          myAttempt: (row.test_attempts || []).find((a) => a.student_id === user.id) || null,
        }))
      );
    } catch (err) {
      toast.error(err.message || 'Could not load homework and tests.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // =================== PROCTORING HELPERS ===================
  const logViolation = useCallback((type, label) => {
    if (!activeTestRef.current || submittingRef.current) return;
    const now = Date.now();
    // 1.5s debounce per type prevents double-firing blur + visibilitychange for one tab switch
    if (lastViolationAtRef.current[type] && now - lastViolationAtRef.current[type] < 1500) {
      return;
    }
    lastViolationAtRef.current[type] = now;

    const entry = {
      type,
      label,
      timestamp: new Date(now).toISOString(),
    };
    setViolations((prev) => [...prev, entry]);
    setAlertPopup({ type, label, timestamp: entry.timestamp });
  }, []);

  const exitFullscreenSafely = async () => {
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen exit errors
    }
  };

  const reEnterFullscreen = async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
      setAlertPopup(null);
    } catch {
      toast.warning('Click inside the test window and press F11 if your browser blocked fullscreen.');
    }
  };

  // Submit active test via secure PostgreSQL grading RPC
  const handleSubmitTest = useCallback(
    async ({ autoSubmitted = false } = {}) => {
      const currentTest = activeTestRef.current;
      if (!currentTest || submittingRef.current) return;
      submittingRef.current = true;
      setTestSubmitting(true);

      try {
        const { data: result, error } = await supabase.rpc('submit_mcq_test', {
          p_test_id: currentTest.id,
          p_answers: answersRef.current,
          p_violations: violationsRef.current,
          p_started_at: startedAtRef.current || new Date().toISOString(),
        });

        if (error) throw error;

        try {
          if (user?.id) {
            window.localStorage.removeItem(getDraftKey(currentTest.id, user.id));
          }
        } catch {
          // Ignore storage errors
        }

        await exitFullscreenSafely();
        setActiveTest(null);
        setAlertPopup(null);
        setResultModalData({
          test: currentTest,
          result,
          autoSubmitted,
        });
        toast.success(
          autoSubmitted
            ? 'Time ended — your test was submitted automatically.'
            : 'Test submitted! Your final marks are ready.',
          'Test completed'
        );
        await loadAll();
      } catch (err) {
        toast.error(err.message || 'Could not submit test. Please try again.');
      } finally {
        submittingRef.current = false;
        setTestSubmitting(false);
      }
    },
    [loadAll, toast, user?.id]
  );

  // Auto-save selected answers to localStorage while test is active
  useEffect(() => {
    if (!activeTest?.id || !user?.id) return;
    try {
      window.localStorage.setItem(
        getDraftKey(activeTest.id, user.id),
        JSON.stringify(answers)
      );
    } catch {
      // Ignore quota/storage errors
    }
  }, [answers, activeTest?.id, user?.id]);

  // Attach strict anti-cheat listeners while activeTest is open
  useEffect(() => {
    if (!activeTest) return undefined;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        logViolation('tab_switch', 'Switched browser tab');
      }
    };

    const handleWindowBlur = () => {
      if (!document.hidden) {
        logViolation('app_switch', 'Switched window or app');
      }
    };

    const handleFullscreenChange = () => {
      const inFs = Boolean(document.fullscreenElement);
      setIsFullscreen(inFs);
      if (!inFs && !submittingRef.current) {
        logViolation('fullscreen_exit', 'Exited fullscreen mode');
      }
    };

    const handleCopy = (e) => {
      e.preventDefault();
      logViolation('copy_attempt', 'Attempted to copy content');
    };

    const handlePaste = (e) => {
      e.preventDefault();
      logViolation('paste_attempt', 'Attempted to paste content');
    };

    const handleCut = (e) => {
      e.preventDefault();
      logViolation('cut_attempt', 'Attempted to cut content');
    };

    const handleContextMenu = (e) => {
      e.preventDefault();
      logViolation('context_menu', 'Opened right-click menu');
    };

    const handleKeyDown = (e) => {
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      const blocked =
        key === 'f12' ||
        (mod && ['c', 'v', 'x', 'a', 'u', 's', 'p'].includes(key)) ||
        (mod && e.shiftKey && ['i', 'j', 'c'].includes(key));

      if (blocked) {
        e.preventDefault();
        logViolation('shortcut_attempt', `Blocked shortcut (${e.key.toUpperCase()})`);
      }
    };

    const handleDragStart = (e) => e.preventDefault();

    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('copy', handleCopy);
    document.addEventListener('paste', handlePaste);
    document.addEventListener('cut', handleCut);
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('dragstart', handleDragStart);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('paste', handlePaste);
      document.removeEventListener('cut', handleCut);
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('dragstart', handleDragStart);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [activeTest, logViolation]);

  // Countdown timer
  useEffect(() => {
    if (!activeTest) return undefined;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          handleSubmitTest({ autoSubmitted: true });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [activeTest, handleSubmitTest]);

  // Launch proctored test
  const handleConfirmStartTest = async () => {
    if (!preStartTest) return;
    const test = preStartTest;
    setLoadingQuestions(true);
    try {
      // Request only non-answer columns (correct_option is locked from students via Postgres column grants)
      const { data: qs, error } = await supabase
        .from('mcq_questions')
        .select('id, test_id, question_order, question_text, options, marks')
        .eq('test_id', test.id)
        .order('question_order', { ascending: true });

      if (error) throw error;
      if (!qs || qs.length === 0) {
        toast.error('This test has no questions yet.');
        return;
      }

      // Enter fullscreen mode (skipped cleanly on iOS Safari where Apple blocks webpage fullscreen)
      let enteredFs = false;
      if (supportsFullscreen) {
        try {
          await document.documentElement.requestFullscreen();
          enteredFs = Boolean(document.fullscreenElement);
        } catch {
          enteredFs = false;
        }
      }

      // Restore draft answers if student accidentally refreshed mid-test
      let savedAnswers = {};
      try {
        const raw = window.localStorage.getItem(getDraftKey(test.id, user.id));
        if (raw) {
          savedAnswers = JSON.parse(raw) || {};
          if (Object.keys(savedAnswers).length > 0) {
            toast.info('Restored your previously saved answers.', 'Draft recovered');
          }
        }
      } catch {
        savedAnswers = {};
      }

      setPreStartTest(null);
      setActiveQuestions(qs);
      setAnswers(savedAnswers);
      setCurrentQIndex(0);
      setViolations([]);
      setAlertPopup(null);
      lastViolationAtRef.current = {};
      setIsFullscreen(enteredFs);
      setStartedAt(new Date().toISOString());
      setSecondsLeft(Math.max(60, Number(test.duration_minutes || 30) * 60));
      setActiveTest(test);
    } catch (err) {
      toast.error(err.message || 'Could not start test.');
    } finally {
      setLoadingQuestions(false);
    }
  };

  // =================== DAILY HOMEWORK SUBMIT ===================
  const openHomeworkSubmit = (hw) => {
    setHwModalTarget(hw);
    setHwFile(null);
    setHwNote(hw.mySubmission?.note || '');
  };

  const handleSubmitHomework = async (e) => {
    e.preventDefault();
    if (!hwModalTarget) return;
    if (!hwFile && !hwNote.trim() && !hwModalTarget.mySubmission) {
      toast.error('Upload a homework file or enter a short note.');
      return;
    }

    setHwSubmitting(true);
    try {
      const existing = hwModalTarget.mySubmission;
      let fileMeta = existing
        ? {
            path: existing.file_path,
            name: existing.file_name,
            mime: existing.file_mime,
            size: existing.file_size,
          }
        : null;

      if (hwFile) {
        if (existing?.file_path) {
          await removePrivateFile(HOMEWORK_BUCKET, existing.file_path);
        }
        const path = `${hwModalTarget.classroom_id}/student_${hwModalTarget.id}_${user.id}_${Date.now()}_${sanitizeFileName(hwFile.name)}`;
        fileMeta = await uploadPrivateFile({ bucket: HOMEWORK_BUCKET, path, file: hwFile });
      }

      const late = isPastDeadline(hwModalTarget.due_at);
      if (existing) {
        const { error } = await supabase
          .from('homework_submissions')
          .update({
            note: hwNote.trim(),
            file_path: fileMeta?.path || null,
            file_name: fileMeta?.name || null,
            file_mime: fileMeta?.mime || null,
            file_size: fileMeta?.size || null,
          })
          .eq('id', existing.id);
        if (error) throw error;
        toast.success('Homework updated.', 'Updated');
      } else {
        const { error } = await supabase.from('homework_submissions').insert({
          homework_id: hwModalTarget.id,
          student_id: user.id,
          note: hwNote.trim(),
          file_path: fileMeta?.path || null,
          file_name: fileMeta?.name || null,
          file_mime: fileMeta?.mime || null,
          file_size: fileMeta?.size || null,
          status: late ? 'late' : 'submitted',
        });
        if (error) throw error;
        toast.success(
          late ? 'Homework submitted (marked Late).' : 'Daily homework submitted!',
          'Submitted'
        );
      }

      setHwModalTarget(null);
      await loadAll();
    } catch (err) {
      toast.error(err.message || 'Could not submit daily homework.');
    } finally {
      setHwSubmitting(false);
    }
  };

  const viewPastResult = async (test) => {
    if (!test.myAttempt) return;
    setResultModalData({
      test,
      result: {
        marks_obtained: test.myAttempt.marks_obtained,
        total_marks: test.myAttempt.total_marks,
        correct_count: test.myAttempt.correct_count,
        wrong_count: test.myAttempt.wrong_count,
        unanswered_count: test.myAttempt.unanswered_count,
        violation_count: test.myAttempt.violation_count,
        violations: test.myAttempt.violations || [],
        breakdown: test.myAttempt.result_breakdown || [],
      },
      autoSubmitted: false,
    });
  };

  const filteredHomeworks = homeworks.filter((h) => {
    if (classroomFilter && h.classroom_id !== classroomFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      h.title.toLowerCase().includes(q) ||
      h.description?.toLowerCase().includes(q) ||
      h.classroom?.name?.toLowerCase().includes(q)
    );
  });

  const filteredTests = tests.filter((t) => {
    if (classroomFilter && t.classroom_id !== classroomFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return t.title.toLowerCase().includes(q) || t.classroom?.name?.toLowerCase().includes(q);
  });

  const answeredCount = Object.keys(answers).length;

  return (
    <DashboardLayout
      title="Daily Homework & Tests"
      subtitle="Submit daily homework tasks and take proctored MCQ tests"
    >
      <div className="space-y-6">
        {/* Tabs */}
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-subtle">
          <button
            type="button"
            onClick={() => setActiveTab('homework')}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === 'homework'
                ? 'bg-navy-800 text-white'
                : 'text-slate-600 hover:bg-slate-50 hover:text-navy-900'
            }`}
          >
            <BookMarked className="h-4 w-4" />
            Daily Homework ({homeworks.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tests')}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === 'tests'
                ? 'bg-teal-600 text-white'
                : 'text-slate-600 hover:bg-slate-50 hover:text-navy-900'
            }`}
          >
            <ClipboardCheck className="h-4 w-4" />
            MCQ Tests ({tests.length})
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Input
            placeholder={activeTab === 'homework' ? 'Search daily homework...' : 'Search MCQ tests...'}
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
        ) : activeTab === 'homework' ? (
          filteredHomeworks.length === 0 ? (
            <EmptyState
              icon={BookMarked}
              title="No daily homework posted yet"
              description="Daily homework from your enrolled classrooms will appear here."
            />
          ) : (
            <div className="space-y-4">
              {filteredHomeworks.map((hw) => {
                const sub = hw.mySubmission;
                const past = isPastDeadline(hw.due_at);
                const canReplace = !sub || (hw.allow_resubmission && !past);
                return (
                  <Card key={hw.id} className="p-5 sm:p-6">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="navy">{hw.classroom?.name}</Badge>
                          <Badge variant="teal">
                            <Calendar className="mr-1 h-3 w-3 inline" />
                            {formatDate(hw.homework_date)}
                          </Badge>
                          <Badge
                            variant={
                              !sub
                                ? past
                                  ? 'danger'
                                  : 'neutral'
                                : sub.status === 'returned'
                                ? 'info'
                                : sub.status === 'late'
                                ? 'warning'
                                : 'success'
                            }
                          >
                            {!sub
                              ? past
                                ? 'Overdue'
                                : 'Pending'
                              : sub.status.charAt(0).toUpperCase() + sub.status.slice(1)}
                          </Badge>
                        </div>

                        <h2 className="mt-2 font-display text-lg font-bold text-navy-900">{hw.title}</h2>
                        {hw.description && (
                          <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{hw.description}</p>
                        )}
                        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
                          <span>
                            <strong className="text-slate-700">Due:</strong> {formatDateTime(hw.due_at)}
                          </span>
                          {hw.attachment_path && (
                            <button
                              type="button"
                              onClick={() =>
                                downloadPrivateFile(HOMEWORK_BUCKET, hw.attachment_path, hw.attachment_name).catch((e) =>
                                  toast.error(e.message)
                                )
                              }
                              className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Teacher file: {hw.attachment_name} ({formatFileSize(hw.attachment_size)})
                            </button>
                          )}
                        </div>

                        {sub && (
                          <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span>
                                Submitted <strong>{formatDateTime(sub.submitted_at)}</strong>
                              </span>
                              {sub.file_path && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    downloadPrivateFile(HOMEWORK_BUCKET, sub.file_path, sub.file_name).catch((e) =>
                                      toast.error(e.message)
                                    )
                                  }
                                  className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  {sub.file_name}
                                </button>
                              )}
                            </div>
                            {sub.teacher_remark && (
                              <p className="mt-1.5 text-teal-800">
                                <strong>Teacher remark:</strong> {sub.teacher_remark}
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="shrink-0">
                        {canReplace ? (
                          <Button
                            variant={sub ? 'secondary' : 'primary'}
                            size="sm"
                            icon={Upload}
                            onClick={() => openHomeworkSubmit(hw)}
                          >
                            {sub ? 'Replace Homework' : 'Submit Homework'}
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
          )
        ) : filteredTests.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title="No tests available yet"
            description="Published MCQ tests from your teachers will appear here."
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {filteredTests.map((t) => {
              const attempted = Boolean(t.myAttempt);
              const pct =
                attempted && t.myAttempt.total_marks > 0
                  ? Math.round((Number(t.myAttempt.marks_obtained) / Number(t.myAttempt.total_marks)) * 100)
                  : 0;
              return (
                <Card key={t.id} className="flex flex-col justify-between p-5">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="navy">{t.classroom?.name}</Badge>
                      <Badge variant="teal">{t.total_marks} marks</Badge>
                    </div>
                    <h2 className="mt-3 font-display text-lg font-bold text-navy-900">{t.title}</h2>
                    {t.description && (
                      <p className="mt-1 text-sm text-slate-600">{t.description}</p>
                    )}

                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span>{t.questionCount} questions</span>
                      <span>{t.duration_minutes} mins</span>
                      {t.due_at && <span>Due {formatDateTime(t.due_at)}</span>}
                    </div>

                    {attempted ? (
                      <div className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs">
                        <p className="font-bold text-emerald-900">
                          Final Marks: {t.myAttempt.marks_obtained} / {t.myAttempt.total_marks} ({pct}%)
                        </p>
                        <p className="mt-0.5 text-emerald-700">
                          Submitted {formatDateTime(t.myAttempt.submitted_at)}
                        </p>
                        {t.myAttempt.violation_count > 0 && (
                          <p className="mt-1 font-semibold text-rose-700">
                            {t.myAttempt.violation_count} proctoring alert(s) reported to teacher
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="mt-3 inline-flex items-center gap-1.5 rounded bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Fullscreen · No Copy/Paste · Switches alerted to teacher
                      </div>
                    )}
                  </div>

                  <div className="mt-5 border-t border-slate-100 pt-4">
                    {attempted ? (
                      <Button variant="secondary" size="sm" icon={Award} fullWidth onClick={() => viewPastResult(t)}>
                        View Final Marks &amp; Breakdown
                      </Button>
                    ) : (
                      <Button
                        variant="teal"
                        size="sm"
                        icon={Maximize2}
                        fullWidth
                        onClick={() => setPreStartTest(t)}
                      >
                        Start Proctored Test
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Homework Submission Modal */}
      <Modal
        isOpen={Boolean(hwModalTarget)}
        onClose={() => !hwSubmitting && setHwModalTarget(null)}
        title={hwModalTarget?.mySubmission ? 'Replace Daily Homework' : 'Submit Daily Homework'}
        description={hwModalTarget?.title}
        maxWidth="max-w-lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setHwModalTarget(null)} disabled={hwSubmitting}>
              Cancel
            </Button>
            <Button variant="primary" loading={hwSubmitting} onClick={handleSubmitHomework}>
              Submit Homework
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmitHomework} className="space-y-4">
          {hwModalTarget && isPastDeadline(hwModalTarget.due_at) && !hwModalTarget.mySubmission && (
            <div className="rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
              This homework is past its due time and will be marked as <strong>Late</strong>.
            </div>
          )}
          <FileUpload
            label="Homework file"
            optional
            file={hwFile}
            onChange={setHwFile}
            existingFileName={hwModalTarget?.mySubmission?.file_name}
            existingFileSize={hwModalTarget?.mySubmission?.file_size}
            disabled={hwSubmitting}
          />
          <Textarea
            label="Short answer / note"
            optional
            rows={3}
            placeholder="Write a brief answer or note for your teacher..."
            value={hwNote}
            onChange={(e) => setHwNote(e.target.value)}
            disabled={hwSubmitting}
          />
        </form>
      </Modal>

      {/* Pre-Test Rules & Fullscreen Consent Modal */}
      <Modal
        isOpen={Boolean(preStartTest)}
        onClose={() => !loadingQuestions && setPreStartTest(null)}
        title={`Ready to start "${preStartTest?.title || ''}"?`}
        description="Please read the proctoring rules before entering fullscreen mode."
        footer={
          <>
            <Button variant="secondary" onClick={() => setPreStartTest(null)} disabled={loadingQuestions}>
              Cancel
            </Button>
            <Button
              variant="teal"
              icon={Maximize2}
              loading={loadingQuestions}
              onClick={handleConfirmStartTest}
            >
              Enter Fullscreen &amp; Start
            </Button>
          </>
        }
      >
        {preStartTest && (
          <div className="space-y-3 text-sm text-slate-700">
            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <Badge variant="navy">{preStartTest.questionCount} Questions</Badge>
              <Badge variant="teal">{preStartTest.total_marks} Total Marks</Badge>
              <Badge variant="neutral">{preStartTest.duration_minutes} Minutes</Badge>
            </div>
            <ul className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950">
              <li className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>The test opens in <strong>fullscreen mode</strong>. Exiting fullscreen triggers an immediate warning and logs an alert.</span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span><strong>Copy, paste, cut, text selection, right-click</strong>, and developer shortcuts are prohibited.</span>
              </li>
              <li className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span><strong>Switching browser tabs or apps</strong> is detected and reported with exact timestamps to your teacher when you submit.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>You can still submit your test even if warnings occur, and your <strong>final marks</strong> will display immediately after submission.</span>
              </li>
            </ul>
          </div>
        )}
      </Modal>

      {/* Final Marks & Question Breakdown Modal */}
      <Modal
        isOpen={Boolean(resultModalData)}
        onClose={() => setResultModalData(null)}
        title={`Final Marks — ${resultModalData?.test?.title || ''}`}
        description={
          resultModalData?.autoSubmitted
            ? 'Submitted automatically when the timer expired.'
            : 'Scored automatically based on teacher-allocated marks per question.'
        }
        maxWidth="max-w-2xl"
        footer={
          <Button variant="primary" onClick={() => setResultModalData(null)}>
            Done
          </Button>
        }
      >
        {resultModalData?.result && (
          <div className="max-h-[65vh] space-y-5 overflow-y-auto pr-1">
            <div className="rounded-xl bg-navy-800 p-6 text-center text-white">
              <p className="text-xs font-semibold uppercase tracking-widest text-teal-300">
                Final Score
              </p>
              <p className="mt-2 font-display text-4xl font-extrabold tabular-nums">
                {resultModalData.result.marks_obtained} / {resultModalData.result.total_marks}
              </p>
              <p className="mt-1 text-sm text-navy-200">
                {resultModalData.result.total_marks > 0
                  ? Math.round(
                      (Number(resultModalData.result.marks_obtained) /
                        Number(resultModalData.result.total_marks)) *
                        100
                    )
                  : 0}
                %
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-4 text-xs">
                <span className="text-emerald-300">Correct: {resultModalData.result.correct_count}</span>
                <span className="text-rose-300">Wrong: {resultModalData.result.wrong_count}</span>
                <span className="text-slate-300">Unanswered: {resultModalData.result.unanswered_count}</span>
              </div>
            </div>

            {resultModalData.result.violation_count > 0 && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
                <p className="font-bold">
                  {resultModalData.result.violation_count} proctoring alert(s) recorded and sent to your teacher:
                </p>
                <p className="mt-1">{summarizeViolationCounts(resultModalData.result.violations)}</p>
              </div>
            )}

            {(resultModalData.result.breakdown || []).length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-navy-900">Question-by-Question Marks</h3>
                {resultModalData.result.breakdown.map((b, idx) => (
                  <div
                    key={b.question_id || idx}
                    className={`rounded-lg border p-3.5 text-sm ${
                      b.is_correct
                        ? 'border-emerald-200 bg-emerald-50/50'
                        : 'border-slate-200 bg-slate-50/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-medium text-navy-900">
                        {idx + 1}. {b.question_text}
                      </p>
                      <span
                        className={`shrink-0 inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-bold tabular-nums ${
                          b.is_correct
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {b.is_correct ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                        {b.marks_awarded} / {b.max_marks}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600">
                      Your answer: <strong>{b.selected_option || 'Unanswered'}</strong> · Correct answer:{' '}
                      <strong className="text-emerald-700">{b.correct_option}</strong>
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* ACTIVE FULLSCREEN PROCTORED TEST OVERLAY */}
      {activeTest && (
        <div
          className="fixed inset-0 z-[100] flex flex-col bg-slate-50 select-none"
          style={{ WebkitUserSelect: 'none', userSelect: 'none' }}
        >
          {/* Sticky Exam Bar */}
          <header className="flex flex-wrap items-center justify-between gap-2.5 border-b border-navy-700 bg-navy-800 px-4 py-3 text-white sm:px-8 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-teal-300 sm:text-[11px]">
                {supportsFullscreen ? 'Proctored Test · Fullscreen' : 'Mobile Focus Mode · No Copy/Paste'}
              </p>
              <h1 className="truncate font-display text-sm font-bold sm:text-lg">
                {activeTest.title}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {supportsFullscreen && !isFullscreen && (
                <button
                  type="button"
                  onClick={reEnterFullscreen}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-md bg-amber-500 px-2.5 py-1 text-xs font-bold text-white hover:bg-amber-600"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Re-enter Fullscreen</span>
                  <span className="sm:hidden">Fullscreen</span>
                </button>
              )}

              <div
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-bold ${
                  violations.length > 0 ? 'bg-rose-600 text-white' : 'bg-navy-700 text-teal-300'
                }`}
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                {violations.length}
              </div>

              <div
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 font-mono text-xs font-bold tabular-nums sm:text-sm ${
                  secondsLeft < 120 ? 'bg-rose-600 text-white' : 'bg-navy-900 text-white'
                }`}
              >
                <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                {formatTimer(secondsLeft)}
              </div>

              <Button
                variant="teal"
                size="sm"
                icon={Send}
                loading={testSubmitting}
                onClick={() => handleSubmitTest({ autoSubmitted: false })}
              >
                Submit
              </Button>
            </div>
          </header>

          {/* Persistent warning strip if any violations occurred */}
          {violations.length > 0 && (
            <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-center text-xs font-semibold text-rose-800">
              Warning: {violations.length} alert(s) logged ({summarizeViolationCounts(violations)}). Shared with your teacher on submit.
            </div>
          )}

          {/* Questions Scroll Area */}
          <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-8 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <div className="mx-auto max-w-3xl space-y-4">
              {/* Progress + View Mode Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-600">
                <span>
                  Answered <strong className="text-navy-900">{answeredCount}</strong> /{' '}
                  <strong className="text-navy-900">{activeQuestions.length}</strong> · Auto-saved
                </span>
                <button
                  type="button"
                  onClick={() => setTestViewMode((m) => (m === 'step' ? 'all' : 'step'))}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy-800 hover:bg-slate-100"
                >
                  <List className="h-3.5 w-3.5" />
                  {testViewMode === 'step' ? 'Show All' : 'One by One'}
                </button>
              </div>

              {/* Compact Question Jump Strip (in stepper mode) */}
              {testViewMode === 'step' && (
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {activeQuestions.map((q, idx) => {
                    const isCurrent = idx === currentQIndex;
                    const isDone = Boolean(answers[q.id]);
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentQIndex(idx)}
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md border text-xs font-bold tabular-nums transition-colors ${
                          isCurrent
                            ? 'border-navy-800 bg-navy-800 text-white'
                            : isDone
                            ? 'border-teal-600 bg-teal-50 text-teal-800'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              )}

              {(testViewMode === 'step'
                ? activeQuestions[currentQIndex]
                  ? [{ q: activeQuestions[currentQIndex], idx: currentQIndex }]
                  : []
                : activeQuestions.map((q, idx) => ({ q, idx }))
              ).map(({ q, idx }) => {
                const selected = answers[q.id];
                const optionEntries = Object.entries(q.options || {}).filter(([, val]) => Boolean(val));
                return (
                  <Card key={q.id} className="p-4 sm:p-6">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-display text-base font-bold leading-snug text-navy-900">
                        {idx + 1}. {q.question_text}
                      </p>
                      <Badge variant="teal">
                        {q.marks} {Number(q.marks) === 1 ? 'mark' : 'marks'}
                      </Badge>
                    </div>

                    <div className="mt-4 space-y-2.5">
                      {optionEntries.map(([optKey, optText]) => {
                        const isSelected = selected === optKey;
                        return (
                          <button
                            key={optKey}
                            type="button"
                            onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optKey }))}
                            className={`flex min-h-[50px] w-full items-center gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors active:scale-[0.99] ${
                              isSelected
                                ? 'border-teal-600 bg-teal-50 font-semibold text-navy-900'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                                isSelected
                                  ? 'border-teal-600 bg-teal-600 text-white'
                                  : 'border-slate-300 bg-slate-50 text-slate-600'
                              }`}
                            >
                              {optKey}
                            </span>
                            <span className="leading-snug">{optText}</span>
                          </button>
                        );
                      })}
                    </div>
                  </Card>
                );
              })}

              {/* Navigation Footer */}
              {testViewMode === 'step' ? (
                <div className="flex items-center justify-between gap-3 pt-2">
                  <Button
                    variant="secondary"
                    icon={ChevronLeft}
                    disabled={currentQIndex === 0}
                    onClick={() => setCurrentQIndex((i) => Math.max(0, i - 1))}
                  >
                    Previous
                  </Button>
                  {currentQIndex < activeQuestions.length - 1 ? (
                    <Button
                      variant="primary"
                      icon={ChevronRight}
                      iconPosition="right"
                      onClick={() =>
                        setCurrentQIndex((i) => Math.min(activeQuestions.length - 1, i + 1))
                      }
                    >
                      Next
                    </Button>
                  ) : (
                    <Button
                      variant="teal"
                      icon={Send}
                      loading={testSubmitting}
                      onClick={() => handleSubmitTest({ autoSubmitted: false })}
                    >
                      Submit Test
                    </Button>
                  )}
                </div>
              ) : (
                <div className="flex justify-end pb-8">
                  <Button
                    variant="teal"
                    size="lg"
                    icon={Send}
                    loading={testSubmitting}
                    onClick={() => handleSubmitTest({ autoSubmitted: false })}
                  >
                    Finish &amp; Submit Test
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Immediate Violation Alert Popup */}
          {alertPopup && (
            <div className="fixed inset-0 z-[120] flex items-center justify-center bg-navy-950/65 p-4">
              <div className="w-full max-w-md rounded-xl border border-rose-200 bg-white p-6 shadow-modal text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600">
                  <AlertTriangle className="h-6 w-6" />
                </div>
                <h2 className="mt-4 font-display text-lg font-bold text-navy-900">
                  Proctoring Alert Detected
                </h2>
                <p className="mt-2 text-sm text-slate-700">
                  <strong>{alertPopup.label}</strong>
                </p>
                <p className="mt-1.5 text-xs text-slate-500">
                  This action has been logged with a timestamp and will be reported to your teacher
                  when you submit the test. You may still continue and submit your test.
                </p>
                <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
                  {supportsFullscreen && !isFullscreen && (
                    <Button variant="primary" size="sm" icon={Maximize2} onClick={reEnterFullscreen}>
                      Re-enter Fullscreen
                    </Button>
                  )}
                  <Button variant="secondary" size="sm" onClick={() => setAlertPopup(null)}>
                    I Understand, Continue Test
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
