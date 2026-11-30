import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import { PageLoader } from "./components/ui";
import Landing from "./pages/Landing";
import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";
import Library from "./pages/Library";
import NewNote from "./pages/NewNote";
import NoteDetail from "./pages/NoteDetail";
import TakeQuiz from "./pages/TakeQuiz";
import Result from "./pages/Result";
import CodeExplainer from "./pages/CodeExplainer";
import CodeDetail from "./pages/CodeDetail";
import Profile from "./pages/Profile";

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;

  return (
    <Routes>
      <Route path="/" element={user ? <Navigate to="/dashboard" replace /> : <Landing />} />
      <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <AuthPage mode="login" />} />
      <Route path="/register" element={user ? <Navigate to="/dashboard" replace /> : <AuthPage mode="register" />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/notes" element={<Library />} />
          <Route path="/notes/new" element={<NewNote />} />
          <Route path="/notes/:id" element={<NoteDetail />} />
          <Route path="/results/:attemptId" element={<Result />} />
          <Route path="/code" element={<CodeExplainer />} />
          <Route path="/code/:id" element={<CodeDetail />} />
          <Route path="/profile" element={<Profile />} />
        </Route>
        {/* Quiz runs full-screen, without the sidebar, to reduce distraction */}
        <Route path="/quiz/:id" element={<TakeQuiz />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
