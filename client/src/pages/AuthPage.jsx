import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../lib/api";
import { ErrorNote, Logo, Spinner } from "../components/ui";

export default function AuthPage({ mode }) {
  const isLogin = mode === "login";
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (isLogin) await login(form.email, form.password);
      else await register(form.name, form.email, form.password);
      navigate("/dashboard");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col px-4 py-6 sm:px-10">
        <Link to="/" className="self-start"><Logo /></Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="text-3xl font-extrabold">{isLogin ? "Welcome back" : "Create your account"}</h1>
          <p className="mt-2 text-muted">
            {isLogin ? "Log in to continue revising." : "It takes a few seconds. No card details needed."}
          </p>

          <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
            {!isLogin && (
              <div>
                <label htmlFor="name" className="label">Full name</label>
                <input id="name" name="name" className="input" value={form.name} onChange={update} autoComplete="name" required />
              </div>
            )}
            <div>
              <label htmlFor="email" className="label">College email</label>
              <input id="email" name="email" type="email" className="input" value={form.email} onChange={update} autoComplete="email" required />
            </div>
            <div>
              <label htmlFor="password" className="label">Password</label>
              <input
                id="password"
                name="password"
                type="password"
                className="input"
                value={form.password}
                onChange={update}
                autoComplete={isLogin ? "current-password" : "new-password"}
                required
              />
              {!isLogin && <p className="mt-1.5 text-xs text-muted">At least 6 characters.</p>}
            </div>

            <ErrorNote>{error}</ErrorNote>

            <button type="submit" className="btn-primary w-full py-3" disabled={busy}>
              {busy && <Spinner className="h-4 w-4" />}
              {isLogin ? "Log in" : "Create account"}
            </button>
          </form>

          <p className="mt-6 text-sm text-muted">
            {isLogin ? "New to StudyMate? " : "Already have an account? "}
            <Link to={isLogin ? "/register" : "/login"} className="font-bold text-ink hover:underline">
              {isLogin ? "Create an account" : "Log in"}
            </Link>
          </p>
        </div>
      </div>

      <div className="ruled hidden flex-col justify-center border-l border-line pr-16 lg:flex">
        <p className="max-w-md font-display text-3xl font-bold leading-[1.35] text-ink">
          “I uploaded my DBMS notes the night before the internal and <span className="hl">the quiz caught exactly the topics I had skipped.</span>”
        </p>
        <p className="mt-6 text-muted">The kind of evening StudyMate is built for.</p>
      </div>
    </div>
  );
}
