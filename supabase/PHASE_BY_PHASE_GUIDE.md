# ClassBridge — Phase-by-Phase Setup & Integration Guide

All 6 phases are organized cleanly inside this project so you can see exactly what each phase adds and configure Supabase once in exact order.

## Step 1: Run Supabase SQL Scripts (in order)

Open **Supabase Dashboard → SQL Editor → New query**, paste each file, and click **Run**:

1. `supabase/01_profiles.sql` — *(Phase 1)* Creates `user_role` enum, `public.profiles` table, signup trigger, and column-locked RLS policies.
2. `supabase/02_phase2_schema_and_rls.sql` — *(Phases 2–6)* Creates `classrooms`, `classroom_members`, `assignments`, `assignment_submissions`, `study_materials`, `notifications`, security-definer helpers, `join_classroom_by_code` RPC, auto-late trigger, notification triggers, indexes, and RLS policies.
3. `supabase/03_phase3_storage_buckets.sql` — *(Phases 3–6)* Creates 3 private buckets (`assignment-attachments`, `study-materials`, `student-submissions`) with 15 MB limits, MIME allow-lists, and strict path-based access rules.

## Step 2: Configure Auth Redirect URLs

In **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL:** `http://localhost:5173`
- **Redirect URLs:**
  - `http://localhost:5173/login/teacher`
  - `http://localhost:5173/login/student`

## Step 3: Local Environment & Run

```powershell
# Windows / macOS / Linux
npm install
copy .env.example .env   # (or cp .env.example .env on macOS/Linux)
# Edit .env and paste VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```

*(If Windows throws a native `rolldown` binding error with Node 24 / Vite 8, delete `node_modules` and `package-lock.json` and run `npm install`, or switch to Vite 6 with `npm install -D vite@6 @vitejs/plugin-react@4`.)*

---

## What Each Phase Adds (If Adding Incrementally)

| Phase | Database / Storage | Services | Pages |
|---|---|---|---|
| **Phase 1: Auth & Design System** | `01_profiles.sql` | `lib/supabase.js`, `lib/validation.js`, `contexts/AuthContext.jsx`, `contexts/ToastContext.jsx` | `LandingPage`, `TeacherLoginPage`, `StudentLoginPage`, `TeacherRegisterPage`, `StudentRegisterPage`, `SettingsPage` |
| **Phase 2: Classrooms & RLS** | `02_phase2_schema_and_rls.sql` | `services/classroomService.js`, `services/profileService.js` | `TeacherClassroomsPage`, `TeacherCreateClassroomPage`, `TeacherClassroomDetailPage` |
| **Phase 3: Teacher Dashboard & Assignments** | `03_phase3_storage_buckets.sql` | `lib/files.js`, `lib/format.js`, `services/assignmentService.js` | `TeacherDashboard`, `TeacherAssignmentsPage` |
| **Phase 4: Student Dashboard & Joining** | Uses `join_classroom_by_code` RPC | `classroomService.js`, `assignmentService.js` | `StudentDashboard`, `StudentClassroomsPage`, `StudentClassroomDetailPage`, `StudentAssignmentsPage` |
| **Phase 5: Submissions & Tracking** | Uses `trg_enforce_submission_rules` trigger | `services/submissionService.js` | `TeacherSubmissionsPage`, `StudentSubmissionsPage` |
| **Phase 6: Study Materials & Notifications** | Uses `study_materials`, `notifications` & triggers | `services/materialService.js`, `services/notificationService.js` | `TeacherMaterialsPage`, `StudentMaterialsPage`, `NotificationBell` |

To test end-to-end:
1. Register a **Teacher** account and a **Student** account (use two different emails).
2. As **Teacher**: create a classroom → copy the 6-character join code → upload a study material → create an assignment with a due date & optional file.
3. As **Student**: join the classroom using the code → check the notification bell → download the study material & assignment attachment → upload a homework file with a comment.
4. As **Teacher**: open **Student Submissions** → verify summary counts, timestamps, search/filter, download the file, and optionally enter marks/feedback and click **Return**.
5. As **Student**: open **My Submissions** → confirm updated status (`Returned`), marks, and feedback.
