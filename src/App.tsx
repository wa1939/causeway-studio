import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";

// Pages
import Login from "./pages/Login";
import Register from "./pages/Register";
import RegisterTaskLead from "./pages/RegisterTaskLead";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import AdminDashboard from "./pages/admin/Dashboard";
import AdminMembers from "./pages/admin/Members";
import MemberDetail from "./pages/admin/MemberDetail";
import ImportPage from "./pages/admin/Import";
import CostsPage from "./pages/admin/Costs";
import SettingsPage from "./pages/admin/Settings";
import GamificationPage from "./pages/admin/Gamification";
import AnalyticsPage from "./pages/admin/Analytics";
import CoordinatorGroup from "./pages/coordinator/Group";
import UserManagementPage from "./pages/admin/UserManagement";
import AdminTasksPage from "./pages/admin/Tasks";
import TaskLeadDashboard from "./pages/task-lead/Dashboard";
import TaskLeadTasks from "./pages/task-lead/Tasks";
import TaskLeadHistory from "./pages/task-lead/History";
import MemberDashboard from "./pages/member/Dashboard";
import MemberWelcome from "./pages/member/Welcome";
import MemberTerms from "./pages/member/Terms";
import MemberProfile from "./pages/member/Profile";
import MemberTracks from "./pages/member/Tracks";
import DocumentsPage from "./pages/member/Documents";
import LearningPage from "./pages/member/Learning";
import CheckinsPage from "./pages/member/Checkins";
import MemberTasksPage from "./pages/member/Tasks";
import PointsPage from "./pages/member/Points";
import DevelopmentPlanPage from "./pages/member/DevelopmentPlan";
import SessionPage from "./pages/member/Session";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            {/* Public Routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/register-task-lead" element={<RegisterTaskLead />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            {/* Admin Routes */}
            <Route
              path="/coordinator"
              element={
                <ProtectedRoute requireAdmin>
                  <CoordinatorGroup />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/members"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminMembers />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/members/:id"
              element={
                <ProtectedRoute requireAdmin>
                  <MemberDetail />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/import"
              element={
                <ProtectedRoute requireAdmin>
                  <ImportPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/costs"
              element={
                <ProtectedRoute requireAdmin>
                  <CostsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedRoute requireAdmin>
                  <SettingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/gamification"
              element={
                <ProtectedRoute requireAdmin>
                  <GamificationPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/analytics"
              element={
                <ProtectedRoute requireAdmin>
                  <AnalyticsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute requireAdmin>
                  <UserManagementPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/tasks"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminTasksPage />
                </ProtectedRoute>
              }
            />

            {/* TaskLead Routes */}
            <Route
              path="/task-lead"
              element={
                <ProtectedRoute requireTaskLead>
                  <TaskLeadDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/task-lead/tasks"
              element={
                <ProtectedRoute requireTaskLead>
                  <TaskLeadTasks />
                </ProtectedRoute>
              }
            />
            <Route
              path="/task-lead/history"
              element={
                <ProtectedRoute requireTaskLead>
                  <TaskLeadHistory />
                </ProtectedRoute>
              }
            />

            {/* Member Routes */}
            <Route
              path="/member"
              element={
                <ProtectedRoute requireMember requireTerms>
                  <MemberDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/member/welcome"
              element={
                <ProtectedRoute requireMember>
                  <MemberWelcome />
                </ProtectedRoute>
              }
            />
            <Route
              path="/member/terms"
              element={
                <ProtectedRoute requireMember>
                  <MemberTerms />
                </ProtectedRoute>
              }
            />
            <Route
              path="/member/profile"
              element={
                <ProtectedRoute requireMember requireTerms>
                  <MemberProfile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/member/tracks"
              element={
                <ProtectedRoute requireMember requireTerms>
                  <MemberTracks />
                </ProtectedRoute>
              }
            />
            <Route
              path="/member/documents"
              element={
                <ProtectedRoute requireMember requireTerms>
                  <DocumentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/member/learning"
              element={
                <ProtectedRoute requireMember requireTerms requireProfile>
                  <LearningPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/member/checkins"
              element={
                <ProtectedRoute requireMember requireTerms requireProfile>
                  <CheckinsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/member/tasks"
              element={
                <ProtectedRoute requireMember requireTerms requireProfile>
                  <MemberTasksPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/member/points"
              element={
                <ProtectedRoute requireMember requireTerms requireProfile>
                  <PointsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/member/development-plan"
              element={
                <ProtectedRoute requireMember requireTerms requireProfile>
                  <DevelopmentPlanPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/member/sessions"
              element={
                <ProtectedRoute requireMember requireTerms requireProfile>
                  <SessionPage />
                </ProtectedRoute>
              }
            />

            {/* Redirect root to login */}
            <Route path="/" element={<Navigate to="/login" replace />} />

            {/* 404 */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
