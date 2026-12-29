import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  ClipboardList,
  FileCheck2,
  FolderOpen,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MoreHorizontal,
  PlusCircle,
  Settings,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  CURRENT_PHASE,
  ROLES,
  ROUTES,
  STUDENT_NAV_ITEMS,
  TEACHER_NAV_ITEMS,
} from '../../lib/constants';
import { getInitials } from '../../lib/validation';
import { Logo } from '../ui/Logo';
import { NotificationBell } from '../notifications/NotificationBell';
import { OfflineBanner } from '../pwa/OfflineBanner';
import { InstallAppButton } from '../pwa/InstallAppButton';

const ICON_MAP = {
  LayoutDashboard,
  BookOpen,
  PlusCircle,
  ClipboardList,
  FolderOpen,
  FileCheck2,
  Settings,
};

export function DashboardLayout({ title, subtitle, children }) {
  const { profile, user, role, signOut } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const isTeacher = role === ROLES.TEACHER;
  const navItems = isTeacher ? TEACHER_NAV_ITEMS : STUDENT_NAV_ITEMS;
  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'User';
  const initials = getInitials(profile?.full_name, user?.email);

  // Thumb-friendly mobile bottom navigation items
  const bottomNavItems = isTeacher
    ? [
        { label: 'Home', path: ROUTES.TEACHER_DASHBOARD, Icon: LayoutDashboard },
        { label: 'Classes', path: ROUTES.TEACHER_CLASSROOMS, Icon: BookOpen },
        { label: 'Assign', path: ROUTES.TEACHER_ASSIGNMENTS, Icon: ClipboardList },
        { label: 'HW/Tests', path: ROUTES.TEACHER_HOMEWORK_TESTS, Icon: FileCheck2 },
      ]
    : [
        { label: 'Home', path: ROUTES.STUDENT_DASHBOARD, Icon: LayoutDashboard },
        { label: 'Classes', path: ROUTES.STUDENT_CLASSROOMS, Icon: BookOpen },
        { label: 'Assign', path: ROUTES.STUDENT_ASSIGNMENTS, Icon: ClipboardList },
        { label: 'HW/Tests', path: ROUTES.STUDENT_HOMEWORK_TESTS, Icon: FileCheck2 },
      ];

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut();
      toast.success('You have been signed out safely.', 'Signed out');
      navigate(ROUTES.HOME, { replace: true });
    } catch (err) {
      toast.error(err.message || 'Could not sign out. Please try again.');
    } finally {
      setLoggingOut(false);
    }
  };

  const renderNavLinks = (onNavigate) => (
    <nav aria-label="Primary navigation" className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
      {navItems.map((item) => {
        const Icon = ICON_MAP[item.icon] || LayoutDashboard;
        const isAvailable = item.phase <= CURRENT_PHASE;

        if (!isAvailable) {
          return (
            <div
              key={item.key}
              className="flex items-center justify-between gap-2 rounded-md px-3 py-2 text-sm text-navy-300/60 select-none cursor-not-allowed"
              title={`Scheduled for Phase ${item.phase}`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="h-4 w-4 shrink-0 opacity-60" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded bg-navy-700/70 px-1.5 py-0.5 text-[10px] font-medium text-navy-200/80">
                <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                P{item.phase}
              </span>
            </div>
          );
        }

        return (
          <NavLink
            key={item.key}
            to={item.path}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
                isActive
                  ? 'bg-teal-600 text-white shadow-subtle'
                  : 'text-navy-100 hover:bg-navy-700/70 hover:text-white'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  const sidebarContent = (onNavigate) => (
    <div className="flex h-full flex-col bg-navy-800 text-white">
      <div className="flex h-16 items-center justify-between border-b border-navy-700 px-5">
        <Logo variant="light" size="sm" />
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded-md p-1.5 text-navy-200 hover:bg-navy-700 hover:text-white lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="border-b border-navy-700/80 px-4 py-3">
        <span className="inline-flex items-center rounded bg-navy-700 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-teal-300">
          {isTeacher ? 'Teacher Workspace' : 'Student Workspace'}
        </span>
      </div>

      {renderNavLinks(onNavigate)}

      <div className="space-y-2 border-t border-navy-700 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <InstallAppButton variant="sidebar" />

        <div className="flex items-center gap-2.5 rounded-md bg-navy-900/50 px-3 py-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{displayName}</p>
            <p className="truncate text-xs text-navy-200">{user?.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-navy-100 transition-colors hover:bg-navy-700 hover:text-white disabled:opacity-60"
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{loggingOut ? 'Signing out...' : 'Logout'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:fixed lg:inset-y-0 lg:flex lg:flex-col">
        {sidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-navy-950/50"
            />
            <motion.aside
              initial={{ x: -272 }}
              animate={{ x: 0 }}
              exit={{ x: -272 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="fixed inset-y-0 left-0 w-[272px] shadow-modal"
            >
              {sidebarContent(() => setMobileMenuOpen(false))}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <OfflineBanner />

        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 hover:text-navy-900 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-bold text-navy-900 sm:text-xl">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden truncate text-xs text-slate-500 sm:block">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <NotificationBell />
            <div
              className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-800 text-xs font-semibold text-white"
              title={displayName}
            >
              {initials}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-24 sm:px-6 lg:px-8 lg:py-8">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          >
            {children}
          </motion.div>
        </main>

        {/* Fixed Thumb-Friendly Mobile Bottom Navigation */}
        <nav
          aria-label="Mobile quick navigation"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-sm lg:hidden pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-5">
            {bottomNavItems.map((item) => {
              const Icon = item.Icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) =>
                    `flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                      isActive ? 'text-teal-700' : 'text-slate-500 hover:text-navy-900'
                    }`
                  }
                >
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-500 hover:text-navy-900"
              aria-label="More menu items"
            >
              <MoreHorizontal className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>More</span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
