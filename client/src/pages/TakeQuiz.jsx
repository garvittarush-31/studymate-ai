import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Clock, X } from "lucide-react";
import api, { errorMessage } from "../lib/api";
import { ErrorNote, PageLoader, Spinner } from "../components/ui";

const LETTERS = ["A", "B", "C", "D"];
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default function TakeQuiz() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [quiz, setQuiz] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [current, setCurrent] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const started = useRef(Date.now());

  useEffect(() => {
    api
      .get(`/quizzes/${id}`)
      .then((r) => {
        setQuiz(r.data);
        setAnswers(Array(r.data.questions.length).fill(-1));
        started.current = Date.now();
      })
      .catch((e) => setError(errorMessage(e)));
  }, [id]);

  useEffect(() => {
    const t = setInterval(() => setSeconds(Math.floor((Date.now() - started.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, []);

  // Keyboard shortcuts: 1-4 / A-D to answer, arrow keys to move
  useEffect(() => {
    if (!quiz) return;
    const onKey = (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      const k = e.key.toUpperCase();
      const idx = ["1", "2", "3", "4"].indexOf(k) >= 0 ? Number(k) - 1 : LETTERS.indexOf(k);
      if (idx >= 0) choose(idx);
      if (e.key === "ArrowRight") setCurrent((c) => Math.min(c + 1, quiz.questions.length - 1));
      if (e.key === "ArrowLeft") setCurrent((c) => Math.max(c - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }); // re-bind each render so it sees the current question

  const choose = (opt) => setAnswers((a) => a.map((v, i) => (i === current ? opt : v)));

  const submit = async () => {
    const unanswered = answers.filter((a) => a === -1).length;
    if (unanswered && !confirm(`You haven't answered ${unanswered} question${unanswered > 1 ? "s" : ""}. Submit anyway?`)) return;
    setBusy(true);
    try {
      const res = await api.post(`/quizzes/${id}/submit`, { answers, timeTaken: seconds });
      navigate(`/results/${res.data.attemptId}`, { replace: true });
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  if (error && !quiz) return <div className="p-8"><ErrorNote>{error}</ErrorNote></div>;
  if (!quiz) return <PageLoader />;

  const q = quiz.questions[current];
  const total = quiz.questions.length;
  const answeredCount = answers.filter((a) => a !== -1).length;
  const isLast = current === total - 1;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line bg-space/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center gap-4 px-4 py-3 sm:px-6">
          <Link to={`/notes/${quiz.note?._id}`} className="rounded-lg p-2 text-muted hover:bg-ink-soft" aria-label="Leave quiz">
            <X className="h-5 w-5" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{quiz.title}</p>
            <p className="truncate text-xs capitalize text-muted">{quiz.note?.title} · {quiz.difficulty}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-bold tabular-nums text-muted" aria-label="Time elapsed">
            <Clock className="h-4 w-4" /> {fmtTime(seconds)}
          </span>
        </div>
        <div className="h-1 bg-line" role="progressbar" aria-valuenow={answeredCount} aria-valuemin={0} aria-valuemax={total}>
          <div className="h-full bg-ink-strong transition-[width] duration-300" style={{ width: `${(answeredCount / total) * 100}%` }} />
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <p className="text-sm font-bold text-muted">Question {current + 1} of {total}</p>
        <h1 className="mt-3 font-display text-2xl font-bold leading-snug sm:text-[1.7rem]">{q.question}</h1>

        <div className="mt-8 space-y-3" role="radiogroup" aria-label="Answer options">
          {q.options.map((opt, i) => {
            const selected = answers[current] === i;
            return (
              <button
                key={i}
                role="radio"
                aria-checked={selected}
                onClick={() => choose(i)}
                className={`flex w-full items-center gap-4 rounded-xl border-2 px-4 py-3.5 text-left transition-colors ${
                  selected ? "border-ink bg-ink-soft" : "border-line bg-sheet hover:border-ink/50"
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-display font-bold ${
                    selected ? "bg-ink-strong text-white" : "bg-paper text-muted ring-1 ring-line"
                  }`}
                >
                  {LETTERS[i]}
                </span>
                <span className="leading-snug">{opt}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-4 hidden text-xs text-muted sm:block">Tip: press A–D to answer and ← → to move between questions.</p>

        {error && <div className="mt-6"><ErrorNote>{error}</ErrorNote></div>}
      </main>

      <footer className="sticky bottom-0 border-t border-line bg-space/85 backdrop-blur-md">
        <div className="mx-auto max-w-3xl px-4 py-3 sm:px-6">
          <nav className="mb-3 flex flex-wrap gap-1.5" aria-label="Jump to question">
            {quiz.questions.map((_, i) => (
              <button
                key={i}
                onClick={() => setCurrent(i)}
                aria-label={`Question ${i + 1}${answers[i] !== -1 ? ", answered" : ""}`}
                aria-current={i === current}
                className={`h-8 w-8 rounded-md text-sm font-bold tabular-nums ${
                  i === current ? "bg-graphite text-space" : answers[i] !== -1 ? "bg-ink-soft text-ink" : "bg-paper text-muted ring-1 ring-line"
                }`}
              >
                {i + 1}
              </button>
            ))}
          </nav>
          <div className="flex items-center justify-between gap-3">
            <button className="btn-ghost" onClick={() => setCurrent(current - 1)} disabled={current === 0}>
              <ChevronLeft className="h-4 w-4" /> Previous
            </button>
            {isLast ? (
              <button className="btn-primary" onClick={submit} disabled={busy}>
                {busy && <Spinner className="h-4 w-4" />} Submit quiz
              </button>
            ) : (
              <div className="flex gap-2">
                <button className="btn-ghost hidden sm:inline-flex" onClick={submit} disabled={busy}>Submit now</button>
                <button className="btn-primary" onClick={() => setCurrent(current + 1)}>
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
