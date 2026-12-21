import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Award, BarChart3, BookOpen, ClipboardList, FileQuestion, FolderTree, History, Home, LayoutDashboard, ListChecks, ScrollText, Settings, Trophy, Upload, UserCog, Users } from 'lucide-react';
import { AppShell, type NavLinkDef } from '@/components/layout/AppShell';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { FullPageSpinner, RedirectIfAuthed, RequireAuth } from '@/features/auth/guards';
import { homePathFor, useAuth } from '@/features/auth/AuthProvider';
import { Spinner } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { isConfigured } from '@/lib/supabase';

// Public
const LandingPage = lazy(() => import('@/features/landing/LandingPage'));
const PrivacyPage = lazy(() => import('@/features/landing/StaticPages').then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import('@/features/landing/StaticPages').then((m) => ({ default: m.TermsPage })));
const ContactPage = lazy(() => import('@/features/landing/StaticPages').then((m) => ({ default: m.ContactPage })));
const LoginPage = lazy(() => import('@/features/auth/LoginPage'));
const RegisterPage = lazy(() => import('@/features/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('@/features/auth/RecoveryPages').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('@/features/auth/RecoveryPages').then((m) => ({ default: m.ResetPasswordPage })));
const VerifyEmailPage = lazy(() => import('@/features/auth/RecoveryPages').then((m) => ({ default: m.VerifyEmailPage })));
const AuthCallbackPage = lazy(() => import('@/features/auth/RecoveryPages').then((m) => ({ default: m.AuthCallbackPage })));
// Learner
const DashboardPage = lazy(() => import('@/features/student/DashboardPage'));
const CategoriesPage = lazy(() => import('@/features/student/CategoriesPage').then((m) => ({ default: m.CategoriesPage })));
const CategoryPage = lazy(() => import('@/features/student/CategoriesPage').then((m) => ({ default: m.CategoryPage })));
const QuizIntroPage = lazy(() => import('@/features/student/QuizIntroPage'));
const QuizPlayerPage = lazy(() => import('@/features/quiz/QuizPlayerPage'));
const ResultsPage = lazy(() => import('@/features/quiz/ResultsPage'));
const HistoryPage = lazy(() => import('@/features/student/HistoryPage'));
const AchievementsPage = lazy(() => import('@/features/student/AchievementsPage'));
const LeaderboardPage = lazy(() => import('@/features/student/LeaderboardPage'));
const NotificationsPage = lazy(() => import('@/features/student/NotificationsPage'));
const AccountSettingsPage = lazy(() => import('@/features/student/SettingsPage'));
// Parent
const ParentDashboard = lazy(() => import('@/features/parent/ParentPages').then((m) => ({ default: m.ParentDashboard })));
const ChildReportPage = lazy(() => import('@/features/parent/ParentPages').then((m) => ({ default: m.ChildReportPage })));
// Admin
const AdminOverview = lazy(() => import('@/features/admin/OverviewPage'));
const AdminUsers = lazy(() => import('@/features/admin/UsersPage'));
const AdminCategories = lazy(() => import('@/features/admin/CategoriesPage'));
const AdminQuizzes = lazy(() => import('@/features/admin/QuizzesPage'));
const AdminQuizEditor = lazy(() => import('@/features/admin/QuizEditorPage'));
const AdminQuestions = lazy(() => import('@/features/admin/QuestionsPage'));
const AdminQuestionEditor = lazy(() => import('@/features/admin/QuestionEditorPage'));
const AdminImport = lazy(() => import('@/features/admin/ImportPage'));
const AdminReports = lazy(() => import('@/features/admin/ReportsPage'));
const AdminSettings = lazy(() => import('@/features/admin/SettingsPage'));
const AdminAudit = lazy(() => import('@/features/admin/AuditLogPage'));

const learnerNav: NavLinkDef[] = [
  { to: '/app', label: 'Home', icon: Home, end: true, mobile: true },
  { to: '/app/categories', label: 'Explore', icon: BookOpen, mobile: true },
  { to: '/app/history', label: 'My quizzes', icon: History, mobile: true },
  { to: '/app/achievements', label: 'Badges', icon: Award, mobile: true },
  { to: '/app/leaderboard', label: 'Leaderboard', icon: Trophy, mobile: true },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];
const parentNav: NavLinkDef[] = [
  { to: '/parent', label: 'My family', icon: Users, end: true, mobile: true },
  { to: '/parent/notifications', label: 'Notifications', icon: ClipboardList, mobile: true },
  { to: '/parent/settings', label: 'Settings', icon: Settings, mobile: true },
];
function adminNav(isAdmin: boolean): NavLinkDef[] {
  const all: (NavLinkDef & { adminOnly?: boolean })[] = [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true, mobile: true },
    { to: '/admin/users', label: 'Users', icon: Users, adminOnly: true, mobile: true },
    { to: '/admin/categories', label: 'Categories', icon: FolderTree, adminOnly: true },
    { to: '/admin/quizzes', label: 'Quizzes', icon: ListChecks, adminOnly: true, mobile: true },
    { to: '/admin/questions', label: 'Questions', icon: FileQuestion, mobile: true },
    { to: '/admin/import', label: 'Import', icon: Upload, adminOnly: true },
    { to: '/admin/reports', label: 'Reports', icon: BarChart3, mobile: true },
    { to: '/admin/settings', label: 'Settings', icon: Settings, adminOnly: true, end: true },
    { to: '/admin/audit', label: 'Audit log', icon: ScrollText, adminOnly: true },
    { to: '/admin/settings/account', label: 'My account', icon: UserCog },
  ];
  return all.filter((n) => isAdmin || !n.adminOnly);
}

function PageFallback() {
  return <div className="grid min-h-[40vh] place-items-center"><Spinner /></div>;
}
const S = ({ children }: { children: ReactNode }) => <Suspense fallback={<PageFallback />}>{children}</Suspense>;

/** Sends a signed-in user to the right home for their account. */
function HomeRedirect() {
  const auth = useAuth();
  if (auth.loading) return <FullPageSpinner />;
  if (!auth.session) return <Navigate to="/login" replace />;
  return <Navigate to={homePathFor(auth)} replace />;
}
function LearnerHome() {
  const { isParent } = useAuth();
  return isParent ? <Navigate to="/parent" replace /> : <S><DashboardPage /></S>;
}
function AdminShell() {
  const { isAdmin } = useAuth();
  return <AppShell base="/admin" title={isAdmin ? 'Administration' : 'Content review'} nav={adminNav(isAdmin)} footer={<Button asChild variant="ghost" size="sm" className="w-full text-purple-200 hover:bg-white/10 hover:text-white"><Link to="/app">Open learner view</Link></Button>} />;
}

function NotFound() {
  return (
    <div className="mx-auto max-w-lg py-24 text-center">
      <p className="font-display text-6xl font-bold text-gold">404</p>
      <h1 className="mt-4 text-2xl font-bold">We couldn't find that page</h1>
      <p className="mt-2 text-ink-500">It may have moved, or the link may be mistyped.</p>
      <Button asChild className="mt-6"><Link to="/">Back to the home page</Link></Button>
    </div>
  );
}

function ConfigWarning() {
  if (isConfigured) return null;
  return (
    <div role="alert" className="fixed inset-x-0 top-0 z-[100] bg-rose-600 px-4 py-2 text-center text-sm font-semibold text-white">
      This site is not connected to its database: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY were not set when it was built. Add them in your hosting settings and redeploy.
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <ConfigWarning />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<S><LandingPage /></S>} />
          <Route path="privacy" element={<S><PrivacyPage /></S>} />
          <Route path="terms" element={<S><TermsPage /></S>} />
          <Route path="contact" element={<S><ContactPage /></S>} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="login" element={<RedirectIfAuthed><LoginPage /></RedirectIfAuthed>} />
        <Route path="register" element={<RedirectIfAuthed><RegisterPage /></RedirectIfAuthed>} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route path="verify-email" element={<VerifyEmailPage />} />
        <Route path="auth/callback" element={<AuthCallbackPage />} />

        <Route path="app/redirect" element={<HomeRedirect />} />
        <Route path="app/play/:attemptId" element={<RequireAuth><S><QuizPlayerPage /></S></RequireAuth>} />
        <Route path="app" element={<RequireAuth><AppShell base="/app" title="My learning" nav={learnerNav} /></RequireAuth>}>
          <Route index element={<LearnerHome />} />
          <Route path="categories" element={<S><CategoriesPage /></S>} />
          <Route path="categories/:slug" element={<S><CategoryPage /></S>} />
          <Route path="quiz/:quizId" element={<S><QuizIntroPage /></S>} />
          <Route path="results/:attemptId" element={<S><ResultsPage /></S>} />
          <Route path="history" element={<S><HistoryPage /></S>} />
          <Route path="achievements" element={<S><AchievementsPage /></S>} />
          <Route path="leaderboard" element={<S><LeaderboardPage /></S>} />
          <Route path="notifications" element={<S><NotificationsPage /></S>} />
          <Route path="settings" element={<S><AccountSettingsPage /></S>} />
        </Route>

        <Route path="parent" element={<RequireAuth parentOnly><AppShell base="/parent" title="Parent area" nav={parentNav} /></RequireAuth>}>
          <Route index element={<S><ParentDashboard /></S>} />
          <Route path="child/:childId" element={<S><ChildReportPage /></S>} />
          <Route path="attempt/:attemptId" element={<S><ResultsPage readOnly /></S>} />
          <Route path="notifications" element={<S><NotificationsPage /></S>} />
          <Route path="settings" element={<S><AccountSettingsPage /></S>} />
        </Route>

        <Route path="admin" element={<RequireAuth roles={['admin', 'reviewer']}><AdminShell /></RequireAuth>}>
          <Route index element={<S><AdminOverview /></S>} />
          <Route path="questions" element={<S><AdminQuestions /></S>} />
          <Route path="questions/:questionId" element={<S><AdminQuestionEditor /></S>} />
          <Route path="reports" element={<S><AdminReports /></S>} />
          <Route path="notifications" element={<S><NotificationsPage /></S>} />
          <Route path="settings/account" element={<S><AccountSettingsPage /></S>} />
          <Route path="users" element={<AdminOnly><AdminUsers /></AdminOnly>} />
          <Route path="categories" element={<AdminOnly><AdminCategories /></AdminOnly>} />
          <Route path="quizzes" element={<AdminOnly><AdminQuizzes /></AdminOnly>} />
          <Route path="quizzes/:quizId" element={<AdminOnly><AdminQuizEditor /></AdminOnly>} />
          <Route path="import" element={<AdminOnly><AdminImport /></AdminOnly>} />
          <Route path="settings" element={<AdminSettingsOrAccount />} />
          <Route path="audit" element={<AdminOnly><AdminAudit /></AdminOnly>} />
        </Route>
      </Routes>
    </Suspense>
  );
}

function AdminOnly({ children }: { children: ReactNode }) {
  return <RequireAuth roles={['admin']}><S>{children}</S></RequireAuth>;
}
/** Admins see platform settings; reviewers (who can't change them) see their account settings. */
function AdminSettingsOrAccount() {
  const { isAdmin } = useAuth();
  return <S>{isAdmin ? <AdminSettings /> : <AccountSettingsPage />}</S>;
}
