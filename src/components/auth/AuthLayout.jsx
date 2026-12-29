import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Logo } from '../ui/Logo';
import { ROUTES } from '../../lib/constants';

const ROLE_HIGHLIGHTS = {
  teacher: {
    eyebrow: 'Teacher Portal',
    headline: 'Run every course from one calm workspace.',
    description:
      'Create classrooms with unique join codes, share structured study materials, assign homework with deadlines, and track every student submission clearly.',
    points: [
      'Generate join codes and manage enrolled rosters',
      'Publish assignments with attachments and due dates',
      'Track submitted, pending, and late homework in one table',
    ],
  },
  student: {
    eyebrow: 'Student Portal',
    headline: 'Stay ahead of every class and deadline.',
    description:
      'Join classrooms with your teacher’s code, download course materials whenever you need them, upload completed homework, and monitor your submission status.',
    points: [
      'Join classes instantly using a classroom code',
      'Submit PDF, DOCX, PPTX, XLSX, or image homework files',
      'Track pending, submitted, and late assignment statuses',
    ],
  },
};

export function AuthLayout({ role = 'student', title, subtitle, children }) {
  const info = ROLE_HIGHLIGHTS[role] || ROLE_HIGHLIGHTS.student;

  return (
    <div className="min-h-screen bg-slate-50 lg:grid lg:grid-cols-12">
      {/* Left Brand Panel (Desktop) */}
      <aside className="relative hidden flex-col justify-between bg-navy-800 px-10 py-10 text-white lg:col-span-5 lg:flex xl:px-14">
        <div>
          <Link to={ROUTES.HOME} className="inline-flex focus-visible:outline-teal-300">
            <Logo variant="light" size="md" />
          </Link>

          <div className="mt-14 max-w-md">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-300">
              {info.eyebrow}
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold leading-tight text-white">
              {info.headline}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-navy-100/90">
              {info.description}
            </p>

            <ul className="mt-8 space-y-3.5">
              {info.points.map((point) => (
                <li key={point} className="flex items-start gap-3 text-sm text-navy-100">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-navy-700 pt-6">
          <div className="flex items-center gap-2.5 text-xs text-navy-200">
            <ShieldCheck className="h-4 w-4 shrink-0 text-teal-400" aria-hidden="true" />
            <span>
              Protected by Supabase Authentication &amp; role-isolated PostgreSQL policies.
            </span>
          </div>
        </div>
      </aside>

      {/* Right Form Panel */}
      <main className="flex min-h-screen flex-col justify-between px-4 py-8 sm:px-8 lg:col-span-7 lg:px-12 xl:px-16">
        <div className="flex items-center justify-between">
          <Link
            to={ROUTES.HOME}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-navy-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to home</span>
          </Link>
          <div className="lg:hidden">
            <Logo size="sm" />
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
          className="mx-auto my-8 w-full max-w-md"
        >
          <div className="mb-7">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              {role === 'teacher' ? 'Teacher Account' : 'Student Account'}
            </p>
            <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{subtitle}</p>
            )}
          </div>

          {children}
        </motion.div>

        <footer className="text-center text-xs text-slate-400 sm:text-left">
          &copy; 2026 ClassBridge. Built for focused teaching and learning.
        </footer>
      </main>
    </div>
  );
}
