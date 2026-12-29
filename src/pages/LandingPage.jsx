import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  FolderOpen,
  GraduationCap,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { Logo } from '../components/ui/Logo';
import { Button } from '../components/ui/Button';
import { SupabaseSetupBanner } from '../components/ui/SupabaseSetupBanner';
import { InstallAppButton } from '../components/pwa/InstallAppButton';
import { ROUTES } from '../lib/constants';
import heroIllustration from '../assets/hero-classroom.jpg';

const WORKFLOW_PILLARS = [
  {
    icon: BookOpen,
    title: 'Classrooms & Join Codes',
    description:
      'Organize every subject with a dedicated classroom, unique joining code, and teacher-controlled student roster.',
  },
  {
    icon: ClipboardList,
    title: 'Assignments & Deadlines',
    description:
      'Publish detailed coursework with attachments, due dates, optional marks, and automatic late-submission detection.',
  },
  {
    icon: FolderOpen,
    title: 'Study Materials Library',
    description:
      'Upload PDFs, Word documents, slides, spreadsheets, and images cleanly separated by classroom in Supabase Storage.',
  },
  {
    icon: FileCheck2,
    title: 'Submission Tracking',
    description:
      'See who submitted, who is pending, and who turned work in late — with searchable tables and instant file downloads.',
  },
];

const TEACHER_CAPABILITIES = [
  'Create classrooms and generate unique join codes',
  'Publish homework with attachments and clear deadlines',
  'Download student submissions and monitor late work',
  'Share course materials organized by classroom',
];

const STUDENT_CAPABILITIES = [
  'Join classrooms quickly using a teacher-provided code',
  'View upcoming deadlines and assignment instructions',
  'Upload PDF, DOCX, PPTX, XLSX, and image submissions',
  'Download study materials and review submission status',
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-slate-800">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Link to={ROUTES.HOME} className="shrink-0">
            <Logo size="md" />
          </Link>

          <nav aria-label="Landing navigation" className="hidden items-center gap-7 md:flex">
            <a
              href="#features"
              className="text-sm font-medium text-slate-600 transition-colors hover:text-navy-900"
            >
              Features
            </a>
            <a
              href="#portals"
              className="text-sm font-medium text-slate-600 transition-colors hover:text-navy-900"
            >
              Teacher &amp; Student
            </a>
            <a
              href="#security"
              className="text-sm font-medium text-slate-600 transition-colors hover:text-navy-900"
            >
              Security
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <Link to={ROUTES.STUDENT_LOGIN}>
              <Button variant="ghost" size="sm">
                Student Login
              </Button>
            </Link>
            <Link to={ROUTES.TEACHER_LOGIN}>
              <Button variant="primary" size="sm">
                Teacher Login
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="border-b border-slate-200/80 bg-slate-50/70">
          <div className="container-page py-12 sm:py-16 lg:py-20">
            <div className="mb-6">
              <SupabaseSetupBanner />
            </div>

            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, ease: 'easeOut' }}
                className="lg:col-span-6"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-700">
                  Classroom Management &amp; Learning Platform
                </p>
                <h1 className="mt-3 font-display text-3xl font-extrabold leading-[1.12] tracking-tight text-navy-900 sm:text-4xl lg:text-[2.75rem]">
                  A structured workspace for teachers and students.
                </h1>
                <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">
                  Organize classes with join codes, distribute study materials, collect
                  homework files, and track every deadline — backed by secure role-based
                  access in Supabase.
                </p>

                {/* Primary Entry Actions */}
                <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                  <Link to={ROUTES.TEACHER_LOGIN}>
                    <Button
                      variant="primary"
                      size="lg"
                      icon={ArrowRight}
                      iconPosition="right"
                      className="w-full sm:w-auto"
                    >
                      Login as Teacher
                    </Button>
                  </Link>
                  <Link to={ROUTES.STUDENT_LOGIN}>
                    <Button
                      variant="teal"
                      size="lg"
                      icon={ArrowRight}
                      iconPosition="right"
                      className="w-full sm:w-auto"
                    >
                      Login as Student
                    </Button>
                  </Link>
                </div>

                {/* Direct Registration Links */}
                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600">
                  <span>New to ClassBridge?</span>
                  <Link
                    to={ROUTES.TEACHER_REGISTER}
                    className="font-semibold text-navy-800 underline decoration-slate-300 underline-offset-4 transition-colors hover:decoration-navy-800"
                  >
                    Register as Teacher
                  </Link>
                  <Link
                    to={ROUTES.STUDENT_REGISTER}
                    className="font-semibold text-teal-700 underline decoration-teal-200 underline-offset-4 transition-colors hover:decoration-teal-700"
                  >
                    Register as Student
                  </Link>
                  <InstallAppButton variant="button" />
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.08, ease: 'easeOut' }}
                className="lg:col-span-6"
              >
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card-hover">
                  <img
                    src={heroIllustration}
                    alt="Minimal architectural illustration of a digital classroom with schedule, checklist, and organized study folders"
                    className="aspect-[16/10] w-full object-cover"
                  />
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Dedicated Role Portals */}
        <section id="portals" className="container-page py-16 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-700">
              Separate Role Portals
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
              Built around how teachers and students actually work.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              Accounts are permanently scoped to their role at registration so teachers
              manage coursework and students stay focused on their enrolled classes.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {/* Teacher Card */}
            <div className="surface-card flex flex-col justify-between p-7 sm:p-8">
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-navy-800 text-white">
                  <UserCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-5 font-display text-xl font-bold text-navy-900">
                  For Teachers
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Manage every classroom, publish assignments, distribute materials, and
                  review submissions from a single organized dashboard.
                </p>

                <ul className="mt-6 space-y-2.5">
                  {TEACHER_CAPABILITIES.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 flex flex-wrap gap-3 border-t border-slate-100 pt-6">
                <Link to={ROUTES.TEACHER_LOGIN} className="flex-1 min-w-[140px]">
                  <Button variant="primary" fullWidth>
                    Login as Teacher
                  </Button>
                </Link>
                <Link to={ROUTES.TEACHER_REGISTER} className="flex-1 min-w-[140px]">
                  <Button variant="secondary" fullWidth>
                    Register
                  </Button>
                </Link>
              </div>
            </div>

            {/* Student Card */}
            <div className="surface-card flex flex-col justify-between p-7 sm:p-8">
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-teal-600 text-white">
                  <GraduationCap className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-5 font-display text-xl font-bold text-navy-900">
                  For Students
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Keep every class, upcoming deadline, lecture document, and submitted
                  homework file neatly organized in one private workspace.
                </p>

                <ul className="mt-6 space-y-2.5">
                  {STUDENT_CAPABILITIES.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 flex flex-wrap gap-3 border-t border-slate-100 pt-6">
                <Link to={ROUTES.STUDENT_LOGIN} className="flex-1 min-w-[140px]">
                  <Button variant="teal" fullWidth>
                    Login as Student
                  </Button>
                </Link>
                <Link to={ROUTES.STUDENT_REGISTER} className="flex-1 min-w-[140px]">
                  <Button variant="secondary" fullWidth>
                    Register
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Core Workflow Pillars */}
        <section id="features" className="border-y border-slate-200/80 bg-slate-50/70 py-16 sm:py-20">
          <div className="container-page">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-700">
                Core Platform Modules
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
                Everything essential to run a class, without the clutter.
              </h2>
            </div>

            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {WORKFLOW_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div key={pillar.title} className="surface-card p-6">
                    <div className="flex h-9 w-9 items-center justify-center rounded-md bg-navy-50 text-navy-800">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 font-display text-base font-bold text-navy-900">
                      {pillar.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {pillar.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Security Strip */}
        <section id="security" className="container-page py-16 sm:py-20">
          <div className="rounded-xl bg-navy-800 px-6 py-10 text-white sm:px-10 sm:py-12">
            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-teal-300">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Security by Architecture</span>
                </div>
                <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  Role isolation enforced at the database layer.
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-navy-100/90 sm:text-base">
                  ClassBridge relies on Supabase Auth and PostgreSQL Row Level Security.
                  Students cannot view private submissions from classmates, alter grades,
                  or access teacher-only classrooms — even outside the browser UI.
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row lg:col-span-4 lg:flex-col">
                <Link to={ROUTES.TEACHER_REGISTER}>
                  <Button
                    variant="teal"
                    size="lg"
                    fullWidth
                    icon={ArrowRight}
                    iconPosition="right"
                  >
                    Register as Teacher
                  </Button>
                </Link>
                <Link to={ROUTES.STUDENT_REGISTER}>
                  <Button variant="inverse" size="lg" fullWidth>
                    Register as Student
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="container-page flex flex-col items-start justify-between gap-4 py-8 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-1.5">
            <Logo size="sm" />
            <p className="text-xs text-slate-500">
              Classroom Management &amp; Learning Platform &copy; 2026
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-600">
            <Link to={ROUTES.TEACHER_LOGIN} className="hover:text-navy-900">
              Teacher Login
            </Link>
            <Link to={ROUTES.STUDENT_LOGIN} className="hover:text-navy-900">
              Student Login
            </Link>
            <Link to={ROUTES.TEACHER_REGISTER} className="hover:text-navy-900">
              Teacher Registration
            </Link>
            <Link to={ROUTES.STUDENT_REGISTER} className="hover:text-navy-900">
              Student Registration
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
