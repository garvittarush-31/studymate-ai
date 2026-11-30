import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { WarpLink } from "../components/Warp";
import { FileText, Flame, Plus } from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import api, { errorMessage, formatDate } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { ErrorNote, PageHeader, PageLoader, ScoreBadge, SubjectTag } from "../components/ui";

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

function Stat({ label, value, hint }) {
  return (
    <div className="px-5 py-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-display text-3xl font-extrabold tabular-nums text-graphite">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-sheet px-3 py-2 text-sm shadow-sm">
      <p className="font-bold">{p.quiz || p.subject}</p>
      <p className="text-muted">{p.score ?? p.avg}%{p.date ? ` on ${formatDate(p.date)}` : ` average over ${p.attempts} attempt${p.attempts > 1 ? "s" : ""}`}</p>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/stats").then((r) => setStats(r.data)).catch((e) => setError(errorMessage(e)));
  }, []);

  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!stats) return <PageLoader />;

  const firstName = user?.name?.split(" ")[0];

  if (stats.noteCount === 0) {
    return (
      <>
        <PageHeader title={`${greeting()}, ${firstName}`} />
        <div className="ruled max-w-2xl rounded-xl border border-line py-6 pr-8">
          <h2 className="text-2xl font-extrabold">Start with one set of notes</h2>
          <p className="text-muted">
            Upload a PDF or paste text from a chapter you're studying. You'll get a summary, flashcards and a quiz in under a minute.
          </p>
          <WarpLink to="/notes/new" className="btn-primary mt-4">
            <Plus className="h-4 w-4" /> Add your first notes
          </WarpLink>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${firstName}`}
        subtitle="Here's how your revision is going."
        action={<WarpLink to="/notes/new" className="btn-primary"><Plus className="h-4 w-4" /> Add notes</WarpLink>}
      />

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-4 [&>*]:bg-sheet">
        <Stat label="Notes" value={stats.noteCount} />
        <Stat label="Quizzes made" value={stats.quizCount} hint={`${stats.attemptCount} attempts`} />
        <Stat label="Average score" value={stats.attemptCount ? `${stats.avgScore}%` : "–"} />
        <Stat
          label="Study streak"
          value={
            <span className="inline-flex items-center gap-1.5">
              {stats.streak}
              {stats.streak > 0 && <Flame className="h-6 w-6 text-pen" aria-hidden="true" />}
            </span>
          }
          hint={stats.streak === 1 ? "day" : "days in a row"}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="panel p-5">
          <h2 className="text-lg font-bold">Quiz scores over time</h2>
          <p className="text-sm text-muted">Your last {stats.scoreHistory.length || 0} attempts</p>
          {stats.scoreHistory.length ? (
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stats.scoreHistory} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                  <XAxis dataKey="n" tickLine={false} axisLine={false} tick={{ fill: "#a6a6b0", fontSize: 12 }} />
                  <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickLine={false} axisLine={false} tick={{ fill: "#a6a6b0", fontSize: 12 }} />
                  <Tooltip content={<ChartTooltip />} cursor={{ stroke: "rgba(255,255,255,0.25)" }} />
                  <Line type="monotone" dataKey="score" stroke="#e8818d" strokeWidth={2.5} dot={{ r: 4, fill: "#e8818d" }} activeDot={{ r: 6, fill: "#f5f5f6", stroke: "#8e1b2e", strokeWidth: 2 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="mt-10 text-center text-muted">Take a quiz and your scores will appear here.</p>
          )}
        </section>

        <section className="panel p-5">
          <h2 className="text-lg font-bold">Strongest subjects</h2>
          <p className="text-sm text-muted">Average quiz score per subject</p>
          {stats.bySubject.length ? (
            <div className="mt-4" style={{ height: Math.max(120, stats.bySubject.length * 44) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.bySubject} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
                  <XAxis type="number" domain={[0, 100]} hide />
                  <YAxis type="category" dataKey="subject" width={96} tickLine={false} axisLine={false} tick={{ fill: "#f5f5f6", fontSize: 13 }} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(255,255,255,0.05)" }} />
                  <Bar dataKey="avg" fill="#8e1b2e" radius={[0, 4, 4, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="mt-10 text-center text-muted">No attempts yet.</p>
          )}
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="panel">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="text-lg font-bold">Recent notes</h2>
            <Link to="/notes" className="text-sm font-bold text-ink hover:underline">See all</Link>
          </div>
          <ul className="divide-y divide-line">
            {stats.recentNotes.map((n) => (
              <li key={n._id}>
                <Link to={`/notes/${n._id}`} className="flex items-center gap-3 px-5 py-3.5 hover:bg-ink-soft/50">
                  <FileText className="h-5 w-5 shrink-0 text-ink" />
                  <span className="min-w-0 flex-1 truncate font-bold">{n.title}</span>
                  <SubjectTag>{n.subject}</SubjectTag>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <div className="border-b border-line px-5 py-4">
            <h2 className="text-lg font-bold">Recent quiz results</h2>
          </div>
          {stats.recentAttempts.length ? (
            <ul className="divide-y divide-line">
              {stats.recentAttempts.map((a) => (
                <li key={a._id}>
                  <Link to={`/results/${a._id}`} className="flex items-center gap-3 px-5 py-3.5 hover:bg-ink-soft/50">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{a.quiz}</p>
                      <p className="truncate text-sm text-muted">{a.note} · {formatDate(a.createdAt)}</p>
                    </div>
                    <ScoreBadge value={a.percentage} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-8 text-center text-muted">Open a note and generate a quiz to get started.</p>
          )}
        </section>
      </div>
    </>
  );
}
