import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, KeyRound, Trash2, UserRound } from "lucide-react";
import api, { errorMessage, formatDate } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { ErrorNote, PageHeader, PageLoader, Spinner } from "../components/ui";

function SavedNote({ children }) {
  if (!children) return null;
  return (
    <p role="status" className="flex items-center gap-2 rounded-lg border border-ok/30 bg-ok-soft px-3.5 py-2.5 text-sm text-ok">
      <Check className="h-4 w-4 shrink-0" /> {children}
    </p>
  );
}

const initialsOf = (name = "") =>
  name.split(" ").filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase();

/* ---------- 1. Name ---------- */
function NameForm({ user }) {
  const { updateUser } = useAuth();
  const [name, setName] = useState(user.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const changed = name.trim() !== user.name;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setSaved("");
    setBusy(true);
    try {
      const r = await api.patch("/auth/me", { name });
      updateUser(r.data.user); // sidebar + dashboard greeting update right away
      setName(r.data.user.name);
      setSaved("Name updated");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold"><UserRound className="h-5 w-5 text-ink" /> Your details</h2>
      <form onSubmit={submit} className="mt-5 space-y-4">
        <div>
          <label htmlFor="pname" className="label">Full name</label>
          <input id="pname" className="input" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          <p className="mt-1.5 text-xs text-muted">This is how StudyMate greets you on the dashboard.</p>
        </div>
        <div>
          <label htmlFor="pemail" className="label">Email</label>
          <input id="pemail" className="input opacity-70" value={user.email} disabled />
          <p className="mt-1.5 text-xs text-muted">Your email is your login ID, so it can't be changed.</p>
        </div>
        <ErrorNote>{error}</ErrorNote>
        <SavedNote>{saved}</SavedNote>
        <button type="submit" className="btn-primary" disabled={busy || !changed || name.trim().length < 2}>
          {busy && <Spinner className="h-4 w-4" />} Save name
        </button>
      </form>
    </section>
  );
}

/* ---------- 2. Password ---------- */
function PasswordForm() {
  const empty = { currentPassword: "", newPassword: "", confirm: "" };
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setSaved("");
    if (form.newPassword.length < 6) return setError("New password must be at least 6 characters");
    if (form.newPassword !== form.confirm) return setError("The two new passwords don't match");
    setBusy(true);
    try {
      await api.patch("/auth/password", { currentPassword: form.currentPassword, newPassword: form.newPassword });
      setForm(empty);
      setSaved("Password changed. Use the new password next time you log in.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold"><KeyRound className="h-5 w-5 text-ink" /> Change password</h2>
      <form onSubmit={submit} className="mt-5 space-y-4">
        <div>
          <label htmlFor="cur" className="label">Current password</label>
          <input id="cur" name="currentPassword" type="password" className="input" value={form.currentPassword} onChange={update} autoComplete="current-password" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="newp" className="label">New password</label>
            <input id="newp" name="newPassword" type="password" className="input" value={form.newPassword} onChange={update} autoComplete="new-password" />
          </div>
          <div>
            <label htmlFor="conf" className="label">Confirm new password</label>
            <input id="conf" name="confirm" type="password" className="input" value={form.confirm} onChange={update} autoComplete="new-password" />
          </div>
        </div>
        <p className="text-xs text-muted">At least 6 characters.</p>
        <ErrorNote>{error}</ErrorNote>
        <SavedNote>{saved}</SavedNote>
        <button type="submit" className="btn-primary" disabled={busy || !form.currentPassword || !form.newPassword}>
          {busy && <Spinner className="h-4 w-4" />} Change password
        </button>
      </form>
    </section>
  );
}

/* ---------- 3. Delete account ---------- */
function DangerZone({ counts }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const remove = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api.delete("/auth/me", { data: { password } });
      logout();
      navigate("/", { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <section className="rounded-xl border border-pen/40 bg-pen-soft/40 p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold text-pen"><Trash2 className="h-5 w-5" /> Delete account</h2>
      <p className="mt-2 max-w-prose text-muted">
        This permanently deletes your account and everything in it: {counts.notes} notes, {counts.quizzes} quizzes,{" "}
        {counts.attempts} quiz attempts and {counts.codeExplanations} code explanations. It can't be undone.
      </p>
      {!open ? (
        <button className="btn-danger mt-4" onClick={() => setOpen(true)}>Delete my account…</button>
      ) : (
        <form onSubmit={remove} className="mt-5 max-w-md space-y-4">
          <div>
            <label htmlFor="dconf" className="label">Type DELETE to confirm</label>
            <input id="dconf" className="input" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" />
          </div>
          <div>
            <label htmlFor="dpass" className="label">Your password</label>
            <input id="dpass" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </div>
          <ErrorNote>{error}</ErrorNote>
          <div className="flex flex-wrap gap-3">
            <button type="submit" className="btn-danger" disabled={busy || confirmText !== "DELETE" || !password}>
              {busy && <Spinner className="h-4 w-4" />} Delete forever
            </button>
            <button type="button" className="btn-ghost" onClick={() => { setOpen(false); setConfirmText(""); setPassword(""); setError(""); }}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

export default function Profile() {
  const { user } = useAuth();
  const [counts, setCounts] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/auth/profile").then((r) => setCounts(r.data.counts)).catch((e) => setError(errorMessage(e)));
  }, []);

  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!counts) return <PageLoader />;

  const stats = [
    ["Notes", counts.notes],
    ["Quizzes", counts.quizzes],
    ["Quiz attempts", counts.attempts],
    ["Code explained", counts.codeExplanations],
  ];

  return (
    <>
      <PageHeader title="Profile" subtitle="Manage your name, password and account." />

      <div className="mb-8 flex flex-wrap items-center gap-5">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-ink-strong font-display text-2xl font-extrabold text-white">
          {initialsOf(user.name)}
        </span>
        <div>
          <p className="font-display text-2xl font-extrabold">{user.name}</p>
          <p className="text-muted">{user.email}</p>
          {user.createdAt && <p className="text-sm text-muted">Member since {formatDate(user.createdAt)}</p>}
        </div>
      </div>

      <div className="mb-8 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-4 [&>*]:bg-sheet">
        {stats.map(([label, value]) => (
          <div key={label} className="p-4">
            <p className="text-sm text-muted">{label}</p>
            <p className="font-display text-3xl font-extrabold tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid max-w-4xl gap-6">
        <NameForm user={user} />
        <PasswordForm />
        <DangerZone counts={counts} />
      </div>
    </>
  );
}
