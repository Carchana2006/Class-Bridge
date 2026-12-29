import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  FileText,
  FileUp,
  Loader2,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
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
import {
  combineDateAndTime,
  formatDate,
  formatDateTime,
  isPastDeadline,
  toDateAndTimeInputs,
} from '../../lib/format';
import { fetchTeacherClassrooms } from '../../services/classroomService';

const HOMEWORK_BUCKET = 'homework-files';
const PDFJS_SCRIPT_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const PDFJS_WORKER_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

// Load PDF.js UMD safely from CDN (avoids Vite/Windows bundler issues)
function loadPdfJs() {
  return new Promise((resolve, reject) => {
    if (window.pdfjsLib) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
      resolve(window.pdfjsLib);
      return;
    }

    const existing = document.querySelector(`script[src="${PDFJS_SCRIPT_URL}"]`);
    if (existing) {
      existing.addEventListener('load', () => {
        if (window.pdfjsLib) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
          resolve(window.pdfjsLib);
        } else {
          reject(new Error('PDF.js failed to initialize.'));
        }
      });
      existing.addEventListener('error', () => reject(new Error('Could not load PDF parser from CDN.')));
      return;
    }

    const script = document.createElement('script');
    script.src = PDFJS_SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
        resolve(window.pdfjsLib);
      } else {
        reject(new Error('PDF.js failed to initialize.'));
      }
    };
    script.onerror = () =>
      reject(new Error('Could not load PDF.js. Check your internet connection or paste the text manually.'));
    document.head.appendChild(script);
  });
}

// Extract text from PDF preserving line breaks based on Y coordinates
async function extractTextFromPdfFile(file) {
  const pdfjsLib = await loadPdfJs();
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pageTexts = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const lines = [];
    let currentLine = [];
    let lastY = null;

    for (const item of content.items) {
      const text = item.str || '';
      const y = Math.round(item.transform?.[5] ?? 0);
      if (lastY !== null && Math.abs(y - lastY) > 4) {
        const joined = currentLine.join(' ').replace(/\s+/g, ' ').trim();
        if (joined) lines.push(joined);
        currentLine = [];
      }
      if (text.trim()) currentLine.push(text);
      lastY = y;
    }

    const tail = currentLine.join(' ').replace(/\s+/g, ' ').trim();
    if (tail) lines.push(tail);
    pageTexts.push(lines.join('\n'));
  }

  return pageTexts.join('\n');
}

// Split inline options such as "A) foo  B) bar  C) baz  D) qux"
function splitInlineOptions(line) {
  const optionToken = /(?:^|\s)[(\[]?([A-Da-d])[)\].:]\s+/g;
  const matches = [...line.matchAll(optionToken)];
  if (matches.length < 2) return null;

  const opts = {};
  for (let i = 0; i < matches.length; i += 1) {
    const letter = matches[i][1].toUpperCase();
    const start = matches[i].index + matches[i][0].length;
    const end = i + 1 < matches.length ? matches[i + 1].index : line.length;
    const value = line.slice(start, end).trim();
    if (value) opts[letter] = value;
  }
  return Object.keys(opts).length >= 2 ? opts : null;
}

// Parse common MCQ formats + optional Answer Key section at the end of a PDF
function parseMcqText(rawText, defaultMarks = 1) {
  const text = String(rawText || '').replace(/\r/g, '');
  let bodyText = text;
  const answerKeyMap = new Map();

  // Check for trailing Answer Key section
  const keySplitRegex = /\n\s*(?:answer\s*key|correct\s*answers?|answers?)\s*:?\s*\n/i;
  const keyMatch = text.match(keySplitRegex);
  if (keyMatch && keyMatch.index !== undefined) {
    bodyText = text.slice(0, keyMatch.index);
    const keySection = text.slice(keyMatch.index + keyMatch[0].length);
    const keyRegex = /(?:q(?:uestion)?\s*)?(\d+)\s*[.):\-–]\s*[(\[]?([A-Da-d])[)\].]?/gi;
    let m;
    while ((m = keyRegex.exec(keySection)) !== null) {
      answerKeyMap.set(Number(m[1]), m[2].toUpperCase());
    }
  }

  const lines = bodyText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const questions = [];
  let current = null;
  let lastOptKey = null;

  const finalizeCurrent = () => {
    if (!current) return;
    const hasOptions = ['A', 'B'].some((k) => Boolean(current.options[k]));
    if (current.questionText.trim() && hasOptions) {
      const qNum = current.number || questions.length + 1;
      const fromKey = answerKeyMap.get(qNum);
      questions.push({
        id: crypto.randomUUID(),
        questionText: current.questionText.trim(),
        options: {
          A: (current.options.A || '').trim(),
          B: (current.options.B || '').trim(),
          C: (current.options.C || '').trim(),
          D: (current.options.D || '').trim(),
        },
        correctOption: current.correctOption || fromKey || 'A',
        marks: Number(current.marks || defaultMarks || 1),
      });
    }
    current = null;
    lastOptKey = null;
  };

  for (const line of lines) {
    // 1. Answer line inside a question block
    const ansMatch = line.match(
      /^(?:correct\s*answer|answer|ans|correct|key)\s*[:\-–]\s*[(\[]?([A-Da-d])[)\].]?\s*(.*)$/i
    );
    if (ansMatch && current) {
      current.correctOption = ansMatch[1].toUpperCase();
      continue;
    }

    // 2. Marks hint line e.g. "Marks: 2" or "(2 marks)"
    const marksOnlyMatch = line.match(/^(?:marks?|points?)\s*[:\-]\s*(\d+(?:\.\d+)?)/i);
    if (marksOnlyMatch && current) {
      current.marks = Number(marksOnlyMatch[1]);
      continue;
    }

    // 3. New question start: "1. ...", "Q1) ...", "Question 1: ..."
    const qMatch = line.match(/^(?:q(?:uestion)?\s*)?(\d+)\s*[.):\-–]\s+(.+)/i);
    if (qMatch) {
      finalizeCurrent();
      let qBody = qMatch[2].trim();
      let detectedMarks = defaultMarks;
      const trailingMarks = qBody.match(/[\[(]\s*(\d+(?:\.\d+)?)\s*(?:marks?|pts?|points?)\s*[\])]\s*$/i);
      if (trailingMarks) {
        detectedMarks = Number(trailingMarks[1]);
        qBody = qBody.slice(0, trailingMarks.index).trim();
      }
      current = {
        number: Number(qMatch[1]),
        questionText: qBody,
        options: { A: '', B: '', C: '', D: '' },
        correctOption: '',
        marks: detectedMarks,
      };
      lastOptKey = null;
      continue;
    }

    if (!current) continue;

    // 4. Multiple options on a single line
    const inlineOpts = splitInlineOptions(line);
    if (inlineOpts) {
      Object.entries(inlineOpts).forEach(([k, v]) => {
        current.options[k] = v;
        lastOptKey = k;
      });
      continue;
    }

    // 5. Single option line: "A) ...", "b. ...", "(C) ..."
    const optMatch = line.match(/^[(\[]?([A-Da-d])[)\].:]\s+(.+)/);
    if (optMatch) {
      const key = optMatch[1].toUpperCase();
      let value = optMatch[2].trim();
      // Support asterisk or [correct] marker on an option line
      if (/\*\s*$/.test(value) || /\(\s*correct\s*\)\s*$/i.test(value)) {
        current.correctOption = key;
        value = value.replace(/\*\s*$/, '').replace(/\(\s*correct\s*\)\s*$/i, '').trim();
      }
      current.options[key] = value;
      lastOptKey = key;
      continue;
    }

    // 6. Continuation line
    if (lastOptKey) {
      current.options[lastOptKey] = `${current.options[lastOptKey]} ${line}`.trim();
    } else {
      current.questionText = `${current.questionText} ${line}`.trim();
    }
  }

  finalizeCurrent();
  return questions;
}

function getTodayIsoDate() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function buildEmptyHomeworkForm(defaultClassroomId = '') {
  const { dueDate, dueTime } = toDateAndTimeInputs();
  return {
    classroomId: defaultClassroomId,
    title: '',
    description: '',
    homeworkDate: getTodayIsoDate(),
    dueDate,
    dueTime,
    allowResubmission: true,
    file: null,
    removeExistingFile: false,
  };
}

function buildEmptyQuestion(defaultMarks = 1) {
  return {
    id: crypto.randomUUID(),
    questionText: '',
    options: { A: '', B: '', C: '', D: '' },
    correctOption: 'A',
    marks: Number(defaultMarks || 1),
  };
}

const VIOLATION_LABELS = {
  tab_switch: 'Switched tab',
  app_switch: 'Switched window/app',
  fullscreen_exit: 'Exited fullscreen',
  copy_attempt: 'Copy attempt',
  paste_attempt: 'Paste attempt',
  cut_attempt: 'Cut attempt',
  context_menu: 'Right-click menu',
  shortcut_attempt: 'Blocked shortcut',
};

function summarizeViolations(violations = []) {
  const counts = {};
  for (const v of violations) {
    const label = VIOLATION_LABELS[v.type] || v.label || v.type;
    counts[label] = (counts[label] || 0) + 1;
  }
  return Object.entries(counts).map(([label, count]) => ({ label, count }));
}

export function TeacherHomeworkAndTestPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('homework'); // 'homework' | 'tests'
  const [loading, setLoading] = useState(true);
  const [classrooms, setClassrooms] = useState([]);
  const [classroomFilter, setClassroomFilter] = useState('');
  const [search, setSearch] = useState('');

  // ---- Daily Homework state ----
  const [homeworks, setHomeworks] = useState([]);
  const [hwModalOpen, setHwModalOpen] = useState(false);
  const [editingHw, setEditingHw] = useState(null);
  const [hwForm, setHwForm] = useState(buildEmptyHomeworkForm());
  const [hwSaving, setHwSaving] = useState(false);
  const [hwDeleteTarget, setHwDeleteTarget] = useState(null);
  const [hwDeleting, setHwDeleting] = useState(false);

  // Homework submissions modal
  const [hwTrackTarget, setHwTrackTarget] = useState(null);
  const [hwTrackRows, setHwTrackRows] = useState([]);
  const [hwTrackLoading, setHwTrackLoading] = useState(false);
  const [hwFeedbackDraft, setHwFeedbackDraft] = useState({});
  const [hwReturningId, setHwReturningId] = useState(null);

  // ---- MCQ Tests state ----
  const [tests, setTests] = useState([]);
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [testForm, setTestForm] = useState({
    classroomId: '',
    title: '',
    description: '',
    durationMinutes: 30,
    dueDate: '',
    dueTime: '23:59',
    defaultMarks: 1,
    isPublished: true,
  });
  const [questions, setQuestions] = useState([]);
  const [sourcePdfFile, setSourcePdfFile] = useState(null);
  const [extracting, setExtracting] = useState(false);
  const [pasteMode, setPasteMode] = useState(false);
  const [pastedText, setPastedText] = useState('');
  const [testSaving, setTestSaving] = useState(false);
  const [testDeleteTarget, setTestDeleteTarget] = useState(null);
  const [testDeleting, setTestDeleting] = useState(false);
  const pdfInputRef = useRef(null);

  // Test Attempts & Proctoring modal
  const [attemptTest, setAttemptTest] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [attemptsLoading, setAttemptsLoading] = useState(false);
  const [selectedAttempt, setSelectedAttempt] = useState(null);

  const loadAll = useCallback(async () => {
    if (!user?.id || !supabase) return;
    setLoading(true);
    try {
      const [cls, hwRes, testRes] = await Promise.all([
        fetchTeacherClassrooms(user.id),
        supabase
          .from('daily_homework')
          .select(`
            *,
            classroom:classrooms ( id, name, subject, classroom_members ( count ) ),
            homework_submissions ( count )
          `)
          .eq('teacher_id', user.id)
          .order('homework_date', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase
          .from('mcq_tests')
          .select(`
            *,
            classroom:classrooms ( id, name, subject ),
            mcq_questions ( id ),
            test_attempts ( count )
          `)
          .eq('teacher_id', user.id)
          .order('created_at', { ascending: false }),
      ]);

      if (hwRes.error) throw hwRes.error;
      if (testRes.error) throw testRes.error;

      setClassrooms(cls);
      setHomeworks(
        (hwRes.data || []).map((row) => ({
          ...row,
          enrolledCount: row.classroom?.classroom_members?.[0]?.count ?? 0,
          submittedCount: row.homework_submissions?.[0]?.count ?? 0,
        }))
      );
      setTests(
        (testRes.data || []).map((row) => ({
          ...row,
          questionCount: Array.isArray(row.mcq_questions) ? row.mcq_questions.length : 0,
          attemptCount: row.test_attempts?.[0]?.count ?? 0,
        }))
      );
    } catch (err) {
      toast.error(err.message || 'Could not load homework & tests. Make sure the SQL migration was run.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // =================== DAILY HOMEWORK HANDLERS ===================
  const openCreateHomework = () => {
    if (classrooms.length === 0) {
      toast.warning('Create a classroom first.');
      return;
    }
    setEditingHw(null);
    setHwForm(buildEmptyHomeworkForm(classroomFilter || classrooms[0].id));
    setHwModalOpen(true);
  };

  const openEditHomework = (hw) => {
    const { dueDate, dueTime } = toDateAndTimeInputs(hw.due_at);
    setEditingHw(hw);
    setHwForm({
      classroomId: hw.classroom_id,
      title: hw.title,
      description: hw.description || '',
      homeworkDate: hw.homework_date || getTodayIsoDate(),
      dueDate,
      dueTime,
      allowResubmission: Boolean(hw.allow_resubmission),
      file: null,
      removeExistingFile: false,
    });
    setHwModalOpen(true);
  };

  const handleSaveHomework = async (e) => {
    e.preventDefault();
    if (!hwForm.classroomId || hwForm.title.trim().length < 2) {
      toast.error('Select a classroom and enter a homework title.');
      return;
    }
    const dueAt = combineDateAndTime(hwForm.dueDate, hwForm.dueTime);
    if (!dueAt) {
      toast.error('Choose a valid due date and time.');
      return;
    }

    setHwSaving(true);
    try {
      const payload = {
        classroom_id: hwForm.classroomId,
        teacher_id: user.id,
        title: hwForm.title.trim(),
        description: (hwForm.description || '').trim(),
        homework_date: hwForm.homeworkDate || getTodayIsoDate(),
        due_at: dueAt,
        allow_resubmission: Boolean(hwForm.allowResubmission),
      };

      if (editingHw) {
        if (hwForm.removeExistingFile && editingHw.attachment_path && !hwForm.file) {
          await removePrivateFile(HOMEWORK_BUCKET, editingHw.attachment_path);
          payload.attachment_path = null;
          payload.attachment_name = null;
          payload.attachment_mime = null;
          payload.attachment_size = null;
        }
        if (hwForm.file) {
          if (editingHw.attachment_path) {
            await removePrivateFile(HOMEWORK_BUCKET, editingHw.attachment_path);
          }
          const path = `${hwForm.classroomId}/teacher_${editingHw.id}_${Date.now()}_${sanitizeFileName(hwForm.file.name)}`;
          const uploaded = await uploadPrivateFile({ bucket: HOMEWORK_BUCKET, path, file: hwForm.file });
          payload.attachment_path = uploaded.path;
          payload.attachment_name = uploaded.name;
          payload.attachment_mime = uploaded.mime;
          payload.attachment_size = uploaded.size;
        }
        const { error } = await supabase.from('daily_homework').update(payload).eq('id', editingHw.id);
        if (error) throw error;
        toast.success('Daily homework updated.', 'Saved');
      } else {
        const { data: created, error } = await supabase
          .from('daily_homework')
          .insert(payload)
          .select()
          .single();
        if (error) throw error;

        if (hwForm.file) {
          const path = `${hwForm.classroomId}/teacher_${created.id}_${Date.now()}_${sanitizeFileName(hwForm.file.name)}`;
          const uploaded = await uploadPrivateFile({ bucket: HOMEWORK_BUCKET, path, file: hwForm.file });
          const { error: uErr } = await supabase
            .from('daily_homework')
            .update({
              attachment_path: uploaded.path,
              attachment_name: uploaded.name,
              attachment_mime: uploaded.mime,
              attachment_size: uploaded.size,
            })
            .eq('id', created.id);
          if (uErr) throw uErr;
        }
        toast.success('Daily homework posted to students.', 'Posted');
      }

      setHwModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(err.message || 'Could not save daily homework.');
    } finally {
      setHwSaving(false);
    }
  };

  const handleDeleteHomework = async () => {
    if (!hwDeleteTarget) return;
    setHwDeleting(true);
    try {
      if (hwDeleteTarget.attachment_path) {
        await removePrivateFile(HOMEWORK_BUCKET, hwDeleteTarget.attachment_path);
      }
      const { error } = await supabase.from('daily_homework').delete().eq('id', hwDeleteTarget.id);
      if (error) throw error;
      toast.success('Daily homework deleted.', 'Deleted');
      setHwDeleteTarget(null);
      await loadAll();
    } catch (err) {
      toast.error(err.message || 'Could not delete homework.');
    } finally {
      setHwDeleting(false);
    }
  };

  const openHomeworkTracking = async (hw) => {
    setHwTrackTarget(hw);
    setHwTrackRows([]);
    setHwTrackLoading(true);
    try {
      const [{ data: members, error: mErr }, { data: subs, error: sErr }] = await Promise.all([
        supabase
          .from('classroom_members')
          .select('student_id, student:profiles!classroom_members_student_id_fkey(id, full_name, email)')
          .eq('classroom_id', hw.classroom_id),
        supabase.from('homework_submissions').select('*').eq('homework_id', hw.id),
      ]);
      if (mErr) throw mErr;
      if (sErr) throw sErr;

      const subMap = new Map((subs || []).map((s) => [s.student_id, s]));
      const rows = (members || [])
        .filter((m) => m.student)
        .map((m) => ({
          studentId: m.student_id,
          studentName: m.student.full_name,
          studentEmail: m.student.email,
          submission: subMap.get(m.student_id) || null,
        }))
        .sort((a, b) => a.studentName.localeCompare(b.studentName));

      const draft = {};
      rows.forEach((r) => {
        if (r.submission) draft[r.submission.id] = r.submission.teacher_remark || '';
      });
      setHwFeedbackDraft(draft);
      setHwTrackRows(rows);
    } catch (err) {
      toast.error(err.message || 'Could not load homework submissions.');
    } finally {
      setHwTrackLoading(false);
    }
  };

  const handleReturnHomework = async (submission) => {
    setHwReturningId(submission.id);
    try {
      const remark = (hwFeedbackDraft[submission.id] || '').trim();
      const { error } = await supabase
        .from('homework_submissions')
        .update({ status: 'returned', teacher_remark: remark })
        .eq('id', submission.id);
      if (error) throw error;
      toast.success('Homework checked and returned.', 'Returned');
      await openHomeworkTracking(hwTrackTarget);
    } catch (err) {
      toast.error(err.message || 'Could not update homework status.');
    } finally {
      setHwReturningId(null);
    }
  };

  // =================== MCQ TEST HANDLERS ===================
  const openCreateTest = () => {
    if (classrooms.length === 0) {
      toast.warning('Create a classroom first.');
      return;
    }
    setTestForm({
      classroomId: classroomFilter || classrooms[0].id,
      title: '',
      description: '',
      durationMinutes: 30,
      dueDate: '',
      dueTime: '23:59',
      defaultMarks: 1,
      isPublished: true,
    });
    setQuestions([]);
    setSourcePdfFile(null);
    setPasteMode(false);
    setPastedText('');
    setTestModalOpen(true);
  };

  const handleExtractFromPdf = async (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      toast.error('Please upload a PDF file for automatic MCQ extraction.');
      return;
    }
    setSourcePdfFile(file);
    setExtracting(true);
    try {
      const rawText = await extractTextFromPdfFile(file);
      const parsed = parseMcqText(rawText, Number(testForm.defaultMarks || 1));
      if (parsed.length === 0) {
        toast.warning(
          'No structured MCQs detected in this PDF (it may be scanned or use an unusual layout). Use "Paste Text" or add questions manually below.',
          'Manual review needed'
        );
        setPastedText(rawText);
        setPasteMode(true);
      } else {
        setQuestions(parsed);
        toast.success(
          `Extracted ${parsed.length} MCQ question${parsed.length === 1 ? '' : 's'}. Review answers & marks below.`,
          'PDF extracted'
        );
      }
    } catch (err) {
      toast.error(err.message || 'PDF extraction failed.');
    } finally {
      setExtracting(false);
    }
  };

  const handleParsePasted = () => {
    const parsed = parseMcqText(pastedText, Number(testForm.defaultMarks || 1));
    if (parsed.length === 0) {
      toast.error('Could not detect questions. Format like "1. Question?\\nA) ...\\nB) ...\\nC) ...\\nD) ...\\nAnswer: B".');
      return;
    }
    setQuestions(parsed);
    setPasteMode(false);
    toast.success(`Extracted ${parsed.length} questions from text.`, 'Parsed');
  };

  const applyMarksToAll = () => {
    const m = Number(testForm.defaultMarks);
    if (!m || m <= 0) {
      toast.error('Enter a valid positive number of marks.');
      return;
    }
    setQuestions((prev) => prev.map((q) => ({ ...q, marks: m })));
    toast.success(`Allocated ${m} mark${m === 1 ? '' : 's'} to every question.`);
  };

  const updateQuestionField = (qId, patch) => {
    setQuestions((prev) => prev.map((q) => (q.id === qId ? { ...q, ...patch } : q)));
  };

  const updateQuestionOption = (qId, optKey, value) => {
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === qId ? { ...q, options: { ...q.options, [optKey]: value } } : q
      )
    );
  };

  const handleSaveTest = async (e) => {
    e.preventDefault();
    if (!testForm.classroomId || testForm.title.trim().length < 2) {
      toast.error('Select a classroom and enter a test title.');
      return;
    }
    if (questions.length === 0) {
      toast.error('Upload a PDF or add at least one MCQ question.');
      return;
    }
    for (let i = 0; i < questions.length; i += 1) {
      const q = questions[i];
      if (!q.questionText.trim()) {
        toast.error(`Question ${i + 1} is missing text.`);
        return;
      }
      if (!q.options.A.trim() || !q.options.B.trim()) {
        toast.error(`Question ${i + 1} needs at least options A and B.`);
        return;
      }
      if (!q.options[q.correctOption]?.trim()) {
        toast.error(`Question ${i + 1}: option ${q.correctOption} is empty.`);
        return;
      }
      if (!q.marks || Number(q.marks) <= 0) {
        toast.error(`Question ${i + 1} needs marks greater than 0.`);
        return;
      }
    }

    const totalMarks = questions.reduce((sum, q) => sum + Number(q.marks), 0);
    const dueAt = testForm.dueDate ? combineDateAndTime(testForm.dueDate, testForm.dueTime) : null;

    setTestSaving(true);
    try {
      let pdfPath = null;
      let pdfName = null;
      if (sourcePdfFile) {
        try {
          const path = `${testForm.classroomId}/test_pdf_${Date.now()}_${sanitizeFileName(sourcePdfFile.name)}`;
          const uploaded = await uploadPrivateFile({ bucket: HOMEWORK_BUCKET, path, file: sourcePdfFile });
          pdfPath = uploaded.path;
          pdfName = uploaded.name;
        } catch (uploadErr) {
          console.warn('Could not archive source PDF:', uploadErr.message);
        }
      }

      const { data: createdTest, error: tErr } = await supabase
        .from('mcq_tests')
        .insert({
          classroom_id: testForm.classroomId,
          teacher_id: user.id,
          title: testForm.title.trim(),
          description: (testForm.description || '').trim(),
          duration_minutes: Math.max(1, Number(testForm.durationMinutes || 30)),
          due_at: dueAt,
          total_marks: totalMarks,
          source_pdf_path: pdfPath,
          source_pdf_name: pdfName,
          is_published: Boolean(testForm.isPublished),
        })
        .select()
        .single();
      if (tErr) throw tErr;

      const qRows = questions.map((q, idx) => ({
        test_id: createdTest.id,
        question_order: idx + 1,
        question_text: q.questionText.trim(),
        options: {
          A: q.options.A.trim(),
          B: q.options.B.trim(),
          ...(q.options.C.trim() ? { C: q.options.C.trim() } : {}),
          ...(q.options.D.trim() ? { D: q.options.D.trim() } : {}),
        },
        correct_option: q.correctOption,
        marks: Number(q.marks),
      }));

      const { error: qErr } = await supabase.from('mcq_questions').insert(qRows);
      if (qErr) throw qErr;

      toast.success(`Published "${createdTest.title}" (${qRows.length} questions, ${totalMarks} marks).`, 'Test created');
      setTestModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(err.message || 'Could not save test.');
    } finally {
      setTestSaving(false);
    }
  };

  const handleDeleteTest = async () => {
    if (!testDeleteTarget) return;
    setTestDeleting(true);
    try {
      if (testDeleteTarget.source_pdf_path) {
        await removePrivateFile(HOMEWORK_BUCKET, testDeleteTarget.source_pdf_path);
      }
      const { error } = await supabase.from('mcq_tests').delete().eq('id', testDeleteTarget.id);
      if (error) throw error;
      toast.success('Test deleted.', 'Deleted');
      setTestDeleteTarget(null);
      await loadAll();
    } catch (err) {
      toast.error(err.message || 'Could not delete test.');
    } finally {
      setTestDeleting(false);
    }
  };

  const openAttemptsModal = async (test) => {
    setAttemptTest(test);
    setAttempts([]);
    setSelectedAttempt(null);
    setAttemptsLoading(true);
    try {
      const { data, error } = await supabase
        .from('test_attempts')
        .select('*, student:profiles!test_attempts_student_id_fkey(id, full_name, email, student_id)')
        .eq('test_id', test.id)
        .order('submitted_at', { ascending: false });
      if (error) throw error;
      setAttempts(data || []);
    } catch (err) {
      toast.error(err.message || 'Could not load test attempts.');
    } finally {
      setAttemptsLoading(false);
    }
  };

  const togglePublishTest = async (test) => {
    try {
      const { error } = await supabase
        .from('mcq_tests')
        .update({ is_published: !test.is_published })
        .eq('id', test.id);
      if (error) throw error;
      toast.success(test.is_published ? 'Test hidden from students.' : 'Test published to students.');
      await loadAll();
    } catch (err) {
      toast.error(err.message || 'Could not update test visibility.');
    }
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

  const totalDraftMarks = questions.reduce((sum, q) => sum + Number(q.marks || 0), 0);

  return (
    <DashboardLayout
      title="Daily Homework & Tests"
      subtitle="Post short daily homework separately from long-term assignments, and create proctored MCQ tests from PDFs"
    >
      <div className="space-y-6">
        {/* Top Tabs */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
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
              <BookMarked className="h-4 w-4" aria-hidden="true" />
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
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
              MCQ Tests ({tests.length})
            </button>
          </div>

          {activeTab === 'homework' ? (
            <Button variant="primary" icon={Plus} onClick={openCreateHomework}>
              Post Daily Homework
            </Button>
          ) : (
            <Button variant="teal" icon={FileUp} onClick={openCreateTest}>
              Create MCQ Test (PDF)
            </Button>
          )}
        </div>

        {/* Filter Bar */}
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
              description="Post daily practice tasks here so they stay cleanly separate from long-term Assignments."
              action={
                <Button variant="primary" icon={Plus} onClick={openCreateHomework}>
                  Post First Homework
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              {filteredHomeworks.map((hw) => {
                const past = isPastDeadline(hw.due_at);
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
                          {past ? <Badge variant="warning">Closed</Badge> : <Badge variant="success">Open</Badge>}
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
                              {hw.attachment_name} ({formatFileSize(hw.attachment_size)})
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col gap-3 shrink-0 lg:items-end">
                        <div className="flex items-center gap-4 rounded-md border border-slate-200 bg-slate-50 px-4 py-2">
                          <div className="text-center">
                            <p className="font-display text-lg font-bold text-emerald-700 tabular-nums">
                              {hw.submittedCount}
                            </p>
                            <p className="text-[11px] text-slate-500">Submitted</p>
                          </div>
                          <div className="h-6 w-px bg-slate-200" />
                          <div className="text-center">
                            <p className="font-display text-lg font-bold text-amber-700 tabular-nums">
                              {Math.max(0, hw.enrolledCount - hw.submittedCount)}
                            </p>
                            <p className="text-[11px] text-slate-500">Pending</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Button
                            variant="teal"
                            size="sm"
                            icon={Users}
                            onClick={() => openHomeworkTracking(hw)}
                          >
                            Submissions
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            icon={Pencil}
                            onClick={() => openEditHomework(hw)}
                          >
                            Edit
                          </Button>
                          <button
                            type="button"
                            onClick={() => setHwDeleteTarget(hw)}
                            className="rounded-md border border-slate-200 p-2 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                            aria-label="Delete homework"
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
          )
        ) : filteredTests.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title="No MCQ tests created yet"
            description="Upload a question-paper PDF and automatically extract MCQs, choices, and correct answers with per-question marks and fullscreen proctoring."
            action={
              <Button variant="teal" icon={FileUp} onClick={openCreateTest}>
                Upload PDF &amp; Create Test
              </Button>
            }
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {filteredTests.map((t) => (
              <Card key={t.id} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="navy">{t.classroom?.name}</Badge>
                      <Badge variant={t.is_published ? 'success' : 'neutral'}>
                        {t.is_published ? 'Published' : 'Draft'}
                      </Badge>
                    </div>
                    <Badge variant="teal">{t.total_marks} marks</Badge>
                  </div>

                  <h2 className="mt-3 font-display text-lg font-bold text-navy-900">{t.title}</h2>
                  {t.description && (
                    <p className="mt-1 line-clamp-2 text-sm text-slate-600">{t.description}</p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
                    <span>{t.questionCount} questions</span>
                    <span>{t.duration_minutes} mins</span>
                    <span>{t.attemptCount} attempts</span>
                    {t.due_at && <span>Due {formatDateTime(t.due_at)}</span>}
                  </div>
                  <div className="mt-2 inline-flex items-center gap-1.5 rounded bg-navy-50 px-2 py-1 text-[11px] font-medium text-navy-700">
                    <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
                    Fullscreen · Copy/Paste blocked · Tab &amp; app switch alerts
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                  <Button
                    variant="primary"
                    size="sm"
                    icon={Eye}
                    onClick={() => openAttemptsModal(t)}
                    className="flex-1"
                  >
                    Results &amp; Alerts
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => togglePublishTest(t)}
                  >
                    {t.is_published ? 'Unpublish' : 'Publish'}
                  </Button>
                  <button
                    type="button"
                    onClick={() => setTestDeleteTarget(t)}
                    className="rounded-md border border-slate-200 p-2 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Delete test"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Create / Edit Daily Homework Modal */}
      <Modal
        isOpen={hwModalOpen}
        onClose={() => !hwSaving && setHwModalOpen(false)}
        title={editingHw ? 'Edit Daily Homework' : 'Post Daily Homework'}
        description="Daily homework is tracked separately from long-term assignments."
        maxWidth="max-w-xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setHwModalOpen(false)} disabled={hwSaving}>
              Cancel
            </Button>
            <Button variant="primary" loading={hwSaving} onClick={handleSaveHomework}>
              {editingHw ? 'Save Changes' : 'Post Homework'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveHomework} className="space-y-4">
          <Select
            label="Classroom"
            value={hwForm.classroomId}
            onChange={(e) => setHwForm((p) => ({ ...p, classroomId: e.target.value }))}
            disabled={hwSaving}
          >
            {classrooms.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.subject})
              </option>
            ))}
          </Select>

          <Input
            label="Homework title"
            placeholder="e.g. Chapter 4 Practice Sheet (Q1–Q5)"
            value={hwForm.title}
            onChange={(e) => setHwForm((p) => ({ ...p, title: e.target.value }))}
            disabled={hwSaving}
          />

          <Textarea
            label="Instructions"
            optional
            rows={3}
            placeholder="Write today's daily homework instructions..."
            value={hwForm.description}
            onChange={(e) => setHwForm((p) => ({ ...p, description: e.target.value }))}
            disabled={hwSaving}
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Homework date"
              type="date"
              value={hwForm.homeworkDate}
              onChange={(e) => setHwForm((p) => ({ ...p, homeworkDate: e.target.value }))}
              disabled={hwSaving}
            />
            <Input
              label="Due date"
              type="date"
              value={hwForm.dueDate}
              onChange={(e) => setHwForm((p) => ({ ...p, dueDate: e.target.value }))}
              disabled={hwSaving}
            />
            <Input
              label="Due time"
              type="time"
              value={hwForm.dueTime}
              onChange={(e) => setHwForm((p) => ({ ...p, dueTime: e.target.value }))}
              disabled={hwSaving}
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={hwForm.allowResubmission}
              onChange={(e) => setHwForm((p) => ({ ...p, allowResubmission: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-teal-600"
            />
            Allow students to replace homework before due time
          </label>

          <FileUpload
            label="Worksheet / attachment"
            optional
            file={hwForm.file}
            onChange={(file) => setHwForm((p) => ({ ...p, file, removeExistingFile: false }))}
            existingFileName={!hwForm.removeExistingFile ? editingHw?.attachment_name : null}
            existingFileSize={!hwForm.removeExistingFile ? editingHw?.attachment_size : null}
            onRemoveExisting={
              editingHw?.attachment_path
                ? () => setHwForm((p) => ({ ...p, removeExistingFile: true }))
                : undefined
            }
            disabled={hwSaving}
          />
        </form>
      </Modal>

      {/* Homework Submissions Tracking Modal */}
      <Modal
        isOpen={Boolean(hwTrackTarget)}
        onClose={() => setHwTrackTarget(null)}
        title={`Homework Submissions — ${hwTrackTarget?.title || ''}`}
        description={hwTrackTarget?.classroom?.name}
        maxWidth="max-w-3xl"
      >
        {hwTrackLoading ? (
          <div className="flex justify-center py-10">
            <Spinner size="md" />
          </div>
        ) : hwTrackRows.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No students enrolled in this classroom.</p>
        ) : (
          <div className="max-h-[65vh] space-y-3 overflow-y-auto pr-1">
            {hwTrackRows.map((row) => {
              const sub = row.submission;
              return (
                <div
                  key={row.studentId}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-navy-900">{row.studentName}</p>
                      <p className="text-xs text-slate-500">{row.studentEmail}</p>
                    </div>
                    <Badge
                      variant={
                        !sub
                          ? 'neutral'
                          : sub.status === 'returned'
                          ? 'info'
                          : sub.status === 'late'
                          ? 'warning'
                          : 'success'
                      }
                    >
                      {!sub ? 'Not Submitted' : sub.status.charAt(0).toUpperCase() + sub.status.slice(1)}
                    </Badge>
                  </div>

                  {sub && (
                    <div className="mt-3 space-y-2.5 border-t border-slate-200 pt-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-slate-600">
                          Submitted {formatDateTime(sub.submitted_at)}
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
                      {sub.note && <p className="text-slate-700">Note: {sub.note}</p>}
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <Input
                          placeholder="Add short remark / feedback..."
                          value={hwFeedbackDraft[sub.id] || ''}
                          onChange={(e) =>
                            setHwFeedbackDraft((p) => ({ ...p, [sub.id]: e.target.value }))
                          }
                        />
                        <Button
                          size="sm"
                          variant="teal"
                          loading={hwReturningId === sub.id}
                          onClick={() => handleReturnHomework(sub)}
                          className="shrink-0"
                        >
                          {sub.status === 'returned' ? 'Update' : 'Mark Checked'}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Modal>

      {/* Create MCQ Test Modal (with PDF Extraction) */}
      <Modal
        isOpen={testModalOpen}
        onClose={() => !testSaving && setTestModalOpen(false)}
        title="Create Proctored MCQ Test from PDF"
        description="Upload a PDF containing questions, A–D choices, and answers to extract them automatically. Review and allocate marks per question."
        maxWidth="max-w-4xl"
        footer={
          <>
            <div className="mr-auto text-xs font-semibold text-navy-800">
              {questions.length} questions · Total {totalDraftMarks} marks
            </div>
            <Button variant="secondary" onClick={() => setTestModalOpen(false)} disabled={testSaving}>
              Cancel
            </Button>
            <Button variant="teal" loading={testSaving} onClick={handleSaveTest}>
              Publish MCQ Test
            </Button>
          </>
        }
      >
        <div className="max-h-[68vh] space-y-5 overflow-y-auto pr-1">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Classroom"
              value={testForm.classroomId}
              onChange={(e) => setTestForm((p) => ({ ...p, classroomId: e.target.value }))}
            >
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.subject})
                </option>
              ))}
            </Select>
            <Input
              label="Test title"
              placeholder="e.g. Unit 2 MCQ Quiz"
              value={testForm.title}
              onChange={(e) => setTestForm((p) => ({ ...p, title: e.target.value }))}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <Input
              label="Duration (mins)"
              type="number"
              min="1"
              value={testForm.durationMinutes}
              onChange={(e) => setTestForm((p) => ({ ...p, durationMinutes: e.target.value }))}
            />
            <Input
              label="Due date"
              type="date"
              optional
              value={testForm.dueDate}
              onChange={(e) => setTestForm((p) => ({ ...p, dueDate: e.target.value }))}
            />
            <Input
              label="Due time"
              type="time"
              optional
              value={testForm.dueTime}
              onChange={(e) => setTestForm((p) => ({ ...p, dueTime: e.target.value }))}
            />
            <div className="flex items-end gap-2">
              <Input
                label="Default marks"
                type="number"
                min="0.5"
                step="0.5"
                value={testForm.defaultMarks}
                onChange={(e) => setTestForm((p) => ({ ...p, defaultMarks: e.target.value }))}
              />
              {questions.length > 0 && (
                <Button type="button" variant="secondary" size="sm" onClick={applyMarksToAll} className="shrink-0">
                  Apply
                </Button>
              )}
            </div>
          </div>

          <Textarea
            label="Instructions"
            optional
            rows={2}
            placeholder="Shown to students before entering fullscreen mode..."
            value={testForm.description}
            onChange={(e) => setTestForm((p) => ({ ...p, description: e.target.value }))}
          />

          {/* PDF Upload Extractor Box */}
          <div className="rounded-lg border border-dashed border-teal-300 bg-teal-50/40 p-4">
            <input
              ref={pdfInputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="sr-only"
              onChange={(e) => {
                handleExtractFromPdf(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-teal-600 text-white">
                  {extracting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                </div>
                <div>
                  <p className="text-sm font-semibold text-navy-900">
                    Upload Question Paper PDF to Auto-Extract MCQs
                  </p>
                  <p className="text-xs text-slate-600">
                    Detects <code className="font-mono">1. Question</code>, choices <code className="font-mono">A) B) C) D)</code>, and <code className="font-mono">Answer: B</code> (or trailing Answer Key).
                  </p>
                  {sourcePdfFile && (
                    <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-teal-800">
                      <FileText className="h-3.5 w-3.5" /> {sourcePdfFile.name}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 shrink-0">
                <Button
                  type="button"
                  variant="teal"
                  size="sm"
                  loading={extracting}
                  icon={FileUp}
                  onClick={() => pdfInputRef.current?.click()}
                >
                  Choose PDF
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setPasteMode((p) => !p)}
                >
                  {pasteMode ? 'Hide Paste' : 'Paste Text'}
                </Button>
              </div>
            </div>

            {pasteMode && (
              <div className="mt-4 space-y-2 border-t border-teal-200 pt-3">
                <Textarea
                  label="Paste MCQ text"
                  rows={5}
                  placeholder={`1. What is the time complexity of binary search?\nA) O(n)\nB) O(log n)\nC) O(n^2)\nD) O(1)\nAnswer: B`}
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                />
                <Button type="button" variant="primary" size="sm" onClick={handleParsePasted}>
                  Extract Questions From Text
                </Button>
              </div>
            )}
          </div>

          {/* Editable Extracted Questions */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-navy-900">
                Questions ({questions.length}) — Total {totalDraftMarks} Marks
              </h3>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={Plus}
                onClick={() => setQuestions((p) => [...p, buildEmptyQuestion(testForm.defaultMarks)])}
              >
                Add Question
              </Button>
            </div>

            {questions.map((q, idx) => (
              <div key={q.id} className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
                    Question {idx + 1}
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-slate-600 flex items-center gap-1.5">
                      Marks:
                      <input
                        type="number"
                        min="0.5"
                        step="0.5"
                        value={q.marks}
                        onChange={(e) => updateQuestionField(q.id, { marks: Number(e.target.value) })}
                        className="w-16 rounded border border-slate-300 px-2 py-1 text-xs font-semibold text-navy-900"
                      />
                    </label>
                    <label className="text-xs text-slate-600 flex items-center gap-1.5">
                      Answer:
                      <select
                        value={q.correctOption}
                        onChange={(e) => updateQuestionField(q.id, { correctOption: e.target.value })}
                        className="rounded border border-emerald-300 bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-800"
                      >
                        <option value="A">A</option>
                        <option value="B">B</option>
                        {q.options.C && <option value="C">C</option>}
                        {q.options.D && <option value="D">D</option>}
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={() => setQuestions((p) => p.filter((item) => item.id !== q.id))}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Remove question"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <Input
                  placeholder="Enter question text..."
                  value={q.questionText}
                  onChange={(e) => updateQuestionField(q.id, { questionText: e.target.value })}
                />

                <div className="grid gap-2 sm:grid-cols-2">
                  {['A', 'B', 'C', 'D'].map((optKey) => (
                    <div key={optKey} className="flex items-center gap-2">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded text-xs font-bold ${
                          q.correctOption === optKey
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {optKey}
                      </span>
                      <Input
                        placeholder={`Option ${optKey}${optKey === 'C' || optKey === 'D' ? ' (optional)' : ''}`}
                        value={q.options[optKey]}
                        onChange={(e) => updateQuestionOption(q.id, optKey, e.target.value)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      {/* Teacher Test Results & Proctoring Violation Alerts Modal */}
      <Modal
        isOpen={Boolean(attemptTest)}
        onClose={() => {
          setAttemptTest(null);
          setSelectedAttempt(null);
        }}
        title={`Test Results & Proctoring Alerts — ${attemptTest?.title || ''}`}
        description="See exact final marks and specific anti-cheat alerts recorded for each student."
        maxWidth="max-w-4xl"
      >
        {attemptsLoading ? (
          <div className="flex justify-center py-12">
            <Spinner size="md" />
          </div>
        ) : attempts.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">No students have submitted this test yet.</p>
        ) : selectedAttempt ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-navy-900">
                  {selectedAttempt.student?.full_name}
                </h3>
                <p className="text-xs text-slate-500">{selectedAttempt.student?.email}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => setSelectedAttempt(null)}>
                Back to all attempts
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] text-slate-500">Final Marks</p>
                <p className="font-display text-lg font-bold text-navy-900">
                  {selectedAttempt.marks_obtained} / {selectedAttempt.total_marks}
                </p>
              </div>
              <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3">
                <p className="text-[11px] text-emerald-700">Correct</p>
                <p className="font-display text-lg font-bold text-emerald-800">{selectedAttempt.correct_count}</p>
              </div>
              <div className="rounded-md border border-rose-200 bg-rose-50 p-3">
                <p className="text-[11px] text-rose-700">Wrong / Unanswered</p>
                <p className="font-display text-lg font-bold text-rose-800">
                  {selectedAttempt.wrong_count} / {selectedAttempt.unanswered_count}
                </p>
              </div>
              <div
                className={`rounded-md border p-3 ${
                  selectedAttempt.violation_count > 0
                    ? 'border-rose-300 bg-rose-50'
                    : 'border-emerald-200 bg-emerald-50'
                }`}
              >
                <p className="text-[11px] text-slate-600">Proctoring Alerts</p>
                <p
                  className={`font-display text-lg font-bold ${
                    selectedAttempt.violation_count > 0 ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {selectedAttempt.violation_count}
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h4 className="flex items-center gap-2 text-sm font-bold text-navy-900">
                <ShieldAlert className="h-4 w-4 text-rose-600" />
                Exact Activity / Alert Timeline
              </h4>
              {(selectedAttempt.violations || []).length === 0 ? (
                <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  Clean attempt — student stayed in fullscreen and triggered zero alerts.
                </p>
              ) : (
                <ul className="mt-3 max-h-72 space-y-2 overflow-y-auto divide-y divide-slate-100">
                  {(selectedAttempt.violations || []).map((v, i) => (
                    <li key={`${v.timestamp}-${i}`} className="flex items-center justify-between gap-3 pt-2 text-sm">
                      <span className="inline-flex items-center gap-2 font-medium text-rose-800">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                        {v.label || VIOLATION_LABELS[v.type] || v.type}
                      </span>
                      <span className="font-mono text-xs text-slate-500">
                        {formatDateTime(v.timestamp)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Total Attempts</p>
                <p className="font-display text-xl font-bold text-navy-900">{attempts.length}</p>
              </div>
              <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3">
                <p className="text-xs text-emerald-700">Clean Attempts</p>
                <p className="font-display text-xl font-bold text-emerald-800">
                  {attempts.filter((a) => a.violation_count === 0).length}
                </p>
              </div>
              <div className="rounded-md border border-rose-200 bg-rose-50 p-3">
                <p className="text-xs text-rose-700">Flagged with Alerts</p>
                <p className="font-display text-xl font-bold text-rose-800">
                  {attempts.filter((a) => a.violation_count > 0).length}
                </p>
              </div>
            </div>

            <div className="max-h-[55vh] overflow-auto rounded-lg border border-slate-200">
              {/* Mobile Cards */}
              <ul className="divide-y divide-slate-100 md:hidden">
                {attempts.map((a) => {
                  const summary = summarizeViolations(a.violations || []);
                  const pct =
                    a.total_marks > 0 ? Math.round((Number(a.marks_obtained) / Number(a.total_marks)) * 100) : 0;
                  return (
                    <li key={a.id} className="space-y-2.5 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-navy-900">
                            {a.student?.full_name || 'Student'}
                          </p>
                          <p className="truncate text-xs text-slate-500">{a.student?.email}</p>
                        </div>
                        <span className="shrink-0 rounded bg-navy-50 px-2 py-0.5 text-xs font-bold text-navy-900 tabular-nums">
                          {a.marks_obtained}/{a.total_marks} ({pct}%)
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {summary.length === 0 ? (
                          <Badge variant="success">Clean</Badge>
                        ) : (
                          summary.map((item) => (
                            <Badge key={item.label} variant="danger">
                              {item.label} ×{item.count}
                            </Badge>
                          ))
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span>{formatDateTime(a.submitted_at)}</span>
                        <Button variant="secondary" size="sm" onClick={() => setSelectedAttempt(a)}>
                          Timeline
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Desktop Table */}
              <table className="hidden w-full text-left text-sm md:table">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Marks</th>
                    <th className="px-4 py-3">Specific Alerts</th>
                    <th className="px-4 py-3">Submitted</th>
                    <th className="px-4 py-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attempts.map((a) => {
                    const summary = summarizeViolations(a.violations || []);
                    const pct =
                      a.total_marks > 0 ? Math.round((Number(a.marks_obtained) / Number(a.total_marks)) * 100) : 0;
                    return (
                      <tr key={a.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <p className="font-medium text-navy-900">{a.student?.full_name || 'Student'}</p>
                          <p className="text-xs text-slate-500">{a.student?.email}</p>
                        </td>
                        <td className="px-4 py-3 font-semibold text-navy-900 tabular-nums whitespace-nowrap">
                          {a.marks_obtained} / {a.total_marks} ({pct}%)
                        </td>
                        <td className="px-4 py-3">
                          {summary.length === 0 ? (
                            <Badge variant="success">Clean</Badge>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {summary.map((item) => (
                                <Badge key={item.label} variant="danger">
                                  {item.label} ×{item.count}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                          {formatDateTime(a.submitted_at)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button variant="secondary" size="sm" onClick={() => setSelectedAttempt(a)}>
                            Timeline
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(hwDeleteTarget)}
        onClose={() => setHwDeleteTarget(null)}
        onConfirm={handleDeleteHomework}
        loading={hwDeleting}
        title={`Delete homework "${hwDeleteTarget?.title}"?`}
        description="This removes the daily homework and all student submissions for it."
        confirmLabel="Delete Homework"
      />

      <ConfirmDialog
        isOpen={Boolean(testDeleteTarget)}
        onClose={() => setTestDeleteTarget(null)}
        onConfirm={handleDeleteTest}
        loading={testDeleting}
        title={`Delete test "${testDeleteTarget?.title}"?`}
        description="This permanently removes the test, all extracted questions, and all student attempts."
        confirmLabel="Delete Test"
      />
    </DashboardLayout>
  );
}
