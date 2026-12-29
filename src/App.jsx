import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { GuestRoute } from './components/auth/GuestRoute';
import { ROLES, ROUTES } from './lib/constants';

import { LandingPage } from './pages/LandingPage';
import { TeacherLoginPage } from './pages/auth/TeacherLoginPage';
import { StudentLoginPage } from './pages/auth/StudentLoginPage';
import { TeacherRegisterPage } from './pages/auth/TeacherRegisterPage';
import { StudentRegisterPage } from './pages/auth/StudentRegisterPage';
import { UnauthorizedPage } from './pages/auth/UnauthorizedPage';
import { NotFoundPage } from './pages/NotFoundPage';

import { TeacherDashboard } from './pages/teacher/TeacherDashboard';
import { TeacherClassroomsPage } from './pages/teacher/TeacherClassroomsPage';
import { TeacherCreateClassroomPage } from './pages/teacher/TeacherCreateClassroomPage';
import { TeacherClassroomDetailPage } from './pages/teacher/TeacherClassroomDetailPage';
import { TeacherAssignmentsPage } from './pages/teacher/TeacherAssignmentsPage';
import { TeacherSubmissionsPage } from './pages/teacher/TeacherSubmissionsPage';
import { TeacherMaterialsPage } from './pages/teacher/TeacherMaterialsPage';
import { TeacherHomeworkAndTestPage } from './pages/teacher/TeacherHomeworkAndTestPage';

import { StudentDashboard } from './pages/student/StudentDashboard';
import { StudentClassroomsPage } from './pages/student/StudentClassroomsPage';
import { StudentClassroomDetailPage } from './pages/student/StudentClassroomDetailPage';
import { StudentAssignmentsPage } from './pages/student/StudentAssignmentsPage';
import { StudentSubmissionsPage } from './pages/student/StudentSubmissionsPage';
import { StudentMaterialsPage } from './pages/student/StudentMaterialsPage';
import { StudentHomeworkAndTestPage } from './pages/student/StudentHomeworkAndTestPage';

import { SettingsPage } from './pages/shared/SettingsPage';

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <Routes>
              {/* Public / Guest Routes */}
              <Route
                path={ROUTES.HOME}
                element={
                  <GuestRoute>
                    <LandingPage />
                  </GuestRoute>
                }
              />
              <Route
                path={ROUTES.TEACHER_LOGIN}
                element={
                  <GuestRoute>
                    <TeacherLoginPage />
                  </GuestRoute>
                }
              />
              <Route
                path={ROUTES.STUDENT_LOGIN}
                element={
                  <GuestRoute>
                    <StudentLoginPage />
                  </GuestRoute>
                }
              />
              <Route
                path={ROUTES.TEACHER_REGISTER}
                element={
                  <GuestRoute>
                    <TeacherRegisterPage />
                  </GuestRoute>
                }
              />
              <Route
                path={ROUTES.STUDENT_REGISTER}
                element={
                  <GuestRoute>
                    <StudentRegisterPage />
                  </GuestRoute>
                }
              />

              {/* Teacher Protected Routes */}
              <Route
                path={ROUTES.TEACHER_DASHBOARD}
                element={
                  <ProtectedRoute allowedRoles={[ROLES.TEACHER]}>
                    <TeacherDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path={ROUTES.TEACHER_CLASSROOMS}
                element={
                  <ProtectedRoute allowedRoles={[ROLES.TEACHER]}>
                    <TeacherClassroomsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={ROUTES.TEACHER_CREATE_CLASSROOM}
                element={
                  <ProtectedRoute allowedRoles={[ROLES.TEACHER]}>
                    <TeacherCreateClassroomPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={ROUTES.TEACHER_CLASSROOM_DETAIL}
                element={
                  <ProtectedRoute allowedRoles={[ROLES.TEACHER]}>
                    <TeacherClassroomDetailPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={ROUTES.TEACHER_ASSIGNMENTS}
                element={
                  <ProtectedRoute allowedRoles={[ROLES.TEACHER]}>
                    <TeacherAssignmentsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={ROUTES.TEACHER_MATERIALS}
                element={
                  <ProtectedRoute allowedRoles={[ROLES.TEACHER]}>
                    <TeacherMaterialsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={ROUTES.TEACHER_SUBMISSIONS}
                element={
                  <ProtectedRoute allowedRoles={[ROLES.TEACHER]}>
                    <TeacherSubmissionsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={ROUTES.TEACHER_SETTINGS}
                element={
                  <ProtectedRoute allowedRoles={[ROLES.TEACHER]}>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />
              <Route path={ROUTES.TEACHER_HOMEWORK_TESTS} element={<ProtectedRoute allowedRoles={[ROLES.TEACHER]}><TeacherHomeworkAndTestPage /></ProtectedRoute>} />

              {/* Student Protected Routes */}
              <Route
                path={ROUTES.STUDENT_DASHBOARD}
                element={
                  <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
                    <StudentDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path={ROUTES.STUDENT_CLASSROOMS}
                element={
                  <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
                    <StudentClassroomsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={ROUTES.STUDENT_CLASSROOM_DETAIL}
                element={
                  <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
                    <StudentClassroomDetailPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={ROUTES.STUDENT_ASSIGNMENTS}
                element={
                  <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
                    <StudentAssignmentsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={ROUTES.STUDENT_MATERIALS}
                element={
                  <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
                    <StudentMaterialsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={ROUTES.STUDENT_SUBMISSIONS}
                element={
                  <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
                    <StudentSubmissionsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path={ROUTES.STUDENT_SETTINGS}
                element={
                  <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />
              <Route path={ROUTES.STUDENT_HOMEWORK_TESTS} element={<ProtectedRoute allowedRoles={[ROLES.STUDENT]}><StudentHomeworkAndTestPage /></ProtectedRoute>} />

              {/* Utility & Fallback Routes */}
              <Route path={ROUTES.UNAUTHORIZED} element={<UnauthorizedPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}
