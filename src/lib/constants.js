export const ROLES = {
  TEACHER: 'teacher',
  STUDENT: 'student',
};

export const ROUTES = {
  HOME: '/',
  TEACHER_LOGIN: '/login/teacher',
  STUDENT_LOGIN: '/login/student',
  TEACHER_REGISTER: '/register/teacher',
  STUDENT_REGISTER: '/register/student',
  UNAUTHORIZED: '/unauthorized',

  // Teacher routes
  TEACHER_DASHBOARD: '/teacher/dashboard',
  TEACHER_CLASSROOMS: '/teacher/classrooms',
  TEACHER_CREATE_CLASSROOM: '/teacher/classrooms/new',
  TEACHER_CLASSROOM_DETAIL: '/teacher/classrooms/:id',
  TEACHER_ASSIGNMENTS: '/teacher/assignments',
  TEACHER_MATERIALS: '/teacher/materials',
  TEACHER_SUBMISSIONS: '/teacher/submissions',
  TEACHER_SETTINGS: '/teacher/settings',
  TEACHER_HOMEWORK_TESTS: '/teacher/homework-tests',

  // Student routes
  STUDENT_DASHBOARD: '/student/dashboard',
  STUDENT_CLASSROOMS: '/student/classrooms',
  STUDENT_CLASSROOM_DETAIL: '/student/classrooms/:id',
  STUDENT_ASSIGNMENTS: '/student/assignments',
  STUDENT_MATERIALS: '/student/materials',
  STUDENT_SUBMISSIONS: '/student/submissions',
  STUDENT_SETTINGS: '/student/settings',
  STUDENT_HOMEWORK_TESTS: '/student/homework-tests',
};

export const getDashboardRouteForRole = (role) => {
  if (role === ROLES.TEACHER) return ROUTES.TEACHER_DASHBOARD;
  if (role === ROLES.STUDENT) return ROUTES.STUDENT_DASHBOARD;
  return ROUTES.HOME;
};

export const TEACHER_NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', path: ROUTES.TEACHER_DASHBOARD, icon: 'LayoutDashboard', phase: 1 },
  { key: 'classrooms', label: 'My Classrooms', path: ROUTES.TEACHER_CLASSROOMS, icon: 'BookOpen', phase: 2 },
  { key: 'create-classroom', label: 'Create Classroom', path: ROUTES.TEACHER_CREATE_CLASSROOM, icon: 'PlusCircle', phase: 2 },
  { key: 'assignments', label: 'Assignments', path: ROUTES.TEACHER_ASSIGNMENTS, icon: 'ClipboardList', phase: 3 },
  { key: 'materials', label: 'Study Materials', path: ROUTES.TEACHER_MATERIALS, icon: 'FolderOpen', phase: 6 },
  { key: 'submissions', label: 'Student Submissions', path: ROUTES.TEACHER_SUBMISSIONS, icon: 'FileCheck2', phase: 5 },
  { key: 'settings', label: 'Settings', path: ROUTES.TEACHER_SETTINGS, icon: 'Settings', phase: 1 },
  { key: 'homework-tests', label: 'Homework & Tests', path: ROUTES.TEACHER_HOMEWORK_TESTS, icon: 'FileCheck2', phase: 6 },
];

export const STUDENT_NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', path: ROUTES.STUDENT_DASHBOARD, icon: 'LayoutDashboard', phase: 1 },
  { key: 'classrooms', label: 'My Classrooms', path: ROUTES.STUDENT_CLASSROOMS, icon: 'BookOpen', phase: 4 },
  { key: 'assignments', label: 'Assignments', path: ROUTES.STUDENT_ASSIGNMENTS, icon: 'ClipboardList', phase: 4 },
  { key: 'materials', label: 'Study Materials', path: ROUTES.STUDENT_MATERIALS, icon: 'FolderOpen', phase: 6 },
  { key: 'submissions', label: 'My Submissions', path: ROUTES.STUDENT_SUBMISSIONS, icon: 'FileCheck2', phase: 5 },
  { key: 'settings', label: 'Settings', path: ROUTES.STUDENT_SETTINGS, icon: 'Settings', phase: 1 },
  { key: 'homework-tests', label: 'Homework & Tests', path: ROUTES.STUDENT_HOMEWORK_TESTS, icon: 'FileCheck2', phase: 6 },
];

export const STORAGE_BUCKETS = {
  ASSIGNMENT_ATTACHMENTS: 'assignment-attachments',
  STUDENT_SUBMISSIONS: 'student-submissions',
  STUDY_MATERIALS: 'study-materials',
};

export const CURRENT_PHASE = 6;
