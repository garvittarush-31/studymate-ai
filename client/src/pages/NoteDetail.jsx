import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ChevronLeft, ChevronRight, RefreshCw, RotateCcw, Send, Trash2 } from "lucide-react";
import api, { errorMessage, formatDate } from "../lib/api";
import { ErrorNote, PageLoader, ScoreBadge, Spinner, SubjectTag } from "../components/ui";

const TABS = ["Summary", "Flashcards", "Quizzes", "Ask"];

/* ---------- Summary ---------- */
function SummaryTab({ note }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <article className="ruled rounded-xl border border-line py-3 pr-6">
        <h2 className="font-display text-xl font-bold text-ink">Summary</h2>
        {(note.summary || "").split(/\n+/).map((p, i) => (
          <p key={i} className="max-w-[68ch] text-[16px]">{p}</p>
        ))}
      </article>
      <aside className="panel p-5">
        <h2 className="text-lg font-bold">Remember these</h2>
        <ul className="mt-3 space-y-3">
          {note.keyPoints.map((k, i) => (
            <li key={i} className="flex gap-3 leading-relaxed">
              <span className="mt-2.5 h-1.5 w-3 shrink-0 rounded-full bg-ink" aria-hidden="true" />
              <span>{k}</span>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}

/* ---------- Flashcards ---------- */
function FlashcardsTab({ cards }) {
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  if (!cards.length) return <p className="text-muted">No flashcards for this note. Use “Regenerate” to try again.</p>;

  const go = (d) => { setFlipped(false); setI((i + d + cards.length) % cards.length); };
  const card = cards[i];

  return (
    <div className="mx-auto max-w-xl">
      <button
        onClick={() => setFlipped(!flipped)}
        className={`flip block h-72 w-full text-left ${flipped ? "flipped" : ""}`}
        aria-label={flipped ? "Show question" : "Show answer"}
      >
        <div className="flip-inner">
          <div className="flip-face flex flex-col rounded-2xl border border-line bg-sheet p-8">
            <span className="text-sm font-bold text-muted">Question</span>
            <p className="m-auto text-center font-display text-2xl font-bold leading-snug">{card.front}</p>
            <span className="text-center text-sm text-muted">Tap to see the answer</span>
          </div>
          <div className="flip-face flip-back flex flex-col rounded-2xl border border-ink bg-ink-strong p-8 text-white">
            <span className="text-sm font-bold text-white/70">Answer</span>
            <p className="m-auto text-center text-xl leading-relaxed">{card.back}</p>
          </div>
        </div>
      </button>

      <div className="mt-5 flex items-center justify-between">
        <button className="btn-ghost" onClick={() => go(-1)} aria-label="Previous card"><ChevronLeft className="h-4 w-4" /> Previous</button>
        <span className="text-sm font-bold tabular-nums text-muted">{i + 1} / {cards.length}</span>
        <button className="btn-ghost" onClick={() => go(1)} aria-label="Next card">Next <ChevronRight className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

/* ---------- Quizzes ---------- */
function QuizzesTab({ note, onChange }) {
  const navigate = useNavigate();
  const [count, setCount] = useState(10);
  const [difficulty, setDifficulty] = useState("medium");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const generate = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await api.post(`/notes/${note._id}/quiz`, { count, difficulty });
      navigate(`/quiz/${res.data._id}`);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  const remove = async (id) => {
    if (!confirm("Delete this quiz and its results?")) return;
    try {
      await api.delete(`/quizzes/${id}`);
      onChange();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
      <section className="panel h-fit p-5">
        <h2 className="text-lg font-bold">New quiz</h2>
        <p className="text-sm text-muted">Multiple choice, generated from this note.</p>

        <label htmlFor="count" className="label mt-5">Number of questions</label>
        <select id="count" className="input" value={count} onChange={(e) => setCount(Number(e.target.value))}>
          {[5, 10, 15, 20].map((n) => <option key={n} value={n}>{n} questions</option>)}
        </select>

        <p className="label mt-5" id="difficulty-label">Difficulty</p>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-labelledby="difficulty-label">
          {["easy", "medium", "hard"].map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={difficulty === d}
              onClick={() => setDifficulty(d)}
              className={`rounded-lg border py-2 text-sm font-bold capitalize ${
                difficulty === d ? "border-ink bg-ink-soft text-ink" : "border-line text-muted hover:border-ink"
              }`}
            >
              {d}
            </button>
          ))}
        </div>

        <div className="mt-5"><ErrorNote>{error}</ErrorNote></div>

        <button className="btn-primary mt-5 w-full py-3" onClick={generate} disabled={busy}>
          {busy ? <><Spinner className="h-4 w-4" /> Writing questions…</> : "Generate and start quiz"}
        </button>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">Your quizzes</h2>
        {note.quizzes.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line bg-sheet px-5 py-10 text-center text-muted">
            No quizzes yet. Generate one to test yourself on this note.
          </p>
        ) : (
          <ul className="space-y-3">
            {note.quizzes.map((q) => (
              <li key={q._id} className="panel flex flex-wrap items-center gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{q.title}</p>
                  <p className="text-sm capitalize text-muted">
                    {q.difficulty} · {q.questionCount} questions · {q.attempts} attempt{q.attempts === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted">Best</p>
                  <ScoreBadge value={q.bestScore} />
                </div>
                <Link to={`/quiz/${q._id}`} className="btn-primary px-3 py-2 text-sm">
                  {q.attempts ? <><RotateCcw className="h-4 w-4" /> Retake</> : "Start"}
                </Link>
                <button onClick={() => remove(q._id)} className="rounded-lg p-2 text-muted hover:bg-pen-soft hover:text-pen" aria-label={`Delete ${q.title}`}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ---------- Ask AI ---------- */
function AskTab({ note }) {
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);

  useEffect(() => endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), [messages, busy]);

  const ask = async (e) => {
    e.preventDefault();
    const q = question.trim();
    if (!q || busy) return;
    setMessages((m) => [...m, { role: "you", text: q }]);
    setQuestion("");
    setBusy(true);
    try {
      const res = await api.post(`/notes/${note._id}/ask`, { question: q });
      setMessages((m) => [...m, { role: "ai", text: res.data.answer }]);
    } catch (err) {
      setMessages((m) => [...m, { role: "error", text: errorMessage(err) }]);
    } finally {
      setBusy(false);
    }
  };

  const suggestions = ["Explain the main idea simply", "What could come in the exam from this?", "Give me a real-life example"];

  return (
    <div className="panel mx-auto flex max-w-3xl flex-col">
      <div className="max-h-[28rem] min-h-64 space-y-4 overflow-y-auto p-5" aria-live="polite">
        {messages.length === 0 && (
          <div className="py-6 text-center">
            <p className="font-bold">Ask anything about “{note.title}”</p>
            <p className="mt-1 text-sm text-muted">Answers are based on your notes.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {suggestions.map((s) => (
                <button key={s} onClick={() => setQuestion(s)} className="rounded-full border border-line px-3 py-1.5 text-sm hover:border-ink hover:text-ink">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "you" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 leading-relaxed ${
                m.role === "you" ? "rounded-br-sm bg-ink-strong text-white" : m.role === "error" ? "bg-pen-soft text-pen" : "rounded-bl-sm bg-ink-soft text-graphite"
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}
        {busy && (
          <div className="dot-pulse flex gap-1 px-2 text-2xl leading-none text-ink" aria-label="Thinking">
            <span>•</span><span>•</span><span>•</span>
          </div>
        )}
        <div ref={endRef} />
      </div>
      <form onSubmit={ask} className="flex gap-2 border-t border-line p-3">
        <input className="input" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Type your question" aria-label="Your question" />
        <button className="btn-primary" disabled={busy || !question.trim()} aria-label="Send question">
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}

/* ---------- Processing (shown while the AI reads the notes in the background) ---------- */
function ProcessingPanel({ note, onRetry, retrying }) {
  const { done = 0, total = 1 } = note.progress || {};
  const pct = total ? Math.round((done / total) * 100) : 0;
  const parts = Math.max(total - 1, 1);
  const big = total > 1;

  if (note.status === "failed") {
    return (
      <div className="panel max-w-2xl p-6">
        <h2 className="text-xl font-bold text-pen">Couldn't finish reading these notes</h2>
        <p className="mt-2 text-muted">{note.error || "Something went wrong."}</p>
        <button className="btn-primary mt-5" onClick={onRetry} disabled={retrying}>
          {retrying ? <Spinner className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />} Retry
        </button>
      </div>
    );
  }

  const label = !big
    ? "Writing your summary, key points and flashcards…"
    : done < parts
      ? `Reading part ${Math.min(done + 1, parts)} of ${parts}…`
      : "Putting it all together…";

  return (
    <div className="panel max-w-2xl p-6" role="status" aria-live="polite">
      <div className="flex items-center gap-3">
        <Spinner className="h-6 w-6 text-ink" />
        <h2 className="text-xl font-bold">{label}</h2>
      </div>
      <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-ink-strong transition-[width] duration-500" style={{ width: `${Math.max(pct, 4)}%` }} />
      </div>
      <p className="mt-3 text-sm text-muted">
        {big
          ? `This is a big document (${(note.length || 0).toLocaleString()} characters), so the AI reads it part by part and then combines everything. It can take a few minutes — you can leave this page and come back.`
          : "This usually takes 10–30 seconds."}
      </p>
    </div>
  );
}

/* ---------- Page ---------- */
export default function NoteDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [note, setNote] = useState(null);
  const [tab, setTab] = useState("Summary");
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);

  const load = () => api.get(`/notes/${id}`).then((r) => setNote(r.data)).catch((e) => setError(errorMessage(e)));
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // While the AI is still reading the notes, check progress every 3 seconds
  const processing = note?.status === "processing";
  useEffect(() => {
    if (!processing) return;
    const t = setInterval(async () => {
      try {
        const { data } = await api.get(`/notes/${id}/status`);
        if (data.status === "processing") setNote((n) => ({ ...n, progress: data.progress }));
        else load();
      } catch {
        /* keep polling */
      }
    }, 3000);
    return () => clearInterval(t);
  }, [processing, id]); // eslint-disable-line react-hooks/exhaustive-deps

  const regenerate = async () => {
    if (note.status !== "failed" && !confirm("Replace the summary, key points and flashcards with new ones?")) return;
    setWorking(true);
    try {
      await api.post(`/notes/${id}/regenerate`);
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setWorking(false);
    }
  };

  const remove = async () => {
    if (!confirm("Delete this note, its quizzes and all results? This can't be undone.")) return;
    try {
      await api.delete(`/notes/${id}`);
      navigate("/notes");
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  if (error && !note) return <ErrorNote>{error}</ErrorNote>;
  if (!note) return <PageLoader />;

  return (
    <>
      <Link to="/notes" className="mb-5 inline-flex items-center gap-1.5 text-sm font-bold text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> My notes
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
            <SubjectTag>{note.subject}</SubjectTag>
            <span>Added {formatDate(note.createdAt)}</span>
            {note.fileName && <span className="truncate">from {note.fileName}</span>}
          </div>
          <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">{note.title}</h1>
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={regenerate} disabled={working || processing}>
            {working ? <Spinner className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />} Regenerate
          </button>
          <button className="btn-danger" onClick={remove} aria-label="Delete note"><Trash2 className="h-4 w-4" /></button>
        </div>
      </div>

      {error && <div className="mb-4"><ErrorNote>{error}</ErrorNote></div>}

      {note.status === "processing" || note.status === "failed" ? (
        <ProcessingPanel note={note} onRetry={regenerate} retrying={working} />
      ) : (
      <>
      {note.parts > 0 && (
        <p className="mb-4 text-sm text-muted">
          📚 Big document: read in {note.parts} parts ({(note.length || 0).toLocaleString()} characters) and combined into one summary.
        </p>
      )}
      <div role="tablist" className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`-mb-px whitespace-nowrap border-b-[3px] px-4 py-2.5 font-bold transition-colors ${
              tab === t ? "border-ink text-ink" : "border-transparent text-muted hover:text-graphite"
            }`}
          >
            {t === "Ask" ? "Ask AI" : t}
            {t === "Flashcards" && <span className="ml-1.5 text-sm font-normal">{note.flashcards.length}</span>}
            {t === "Quizzes" && <span className="ml-1.5 text-sm font-normal">{note.quizzes.length}</span>}
          </button>
        ))}
      </div>

      {tab === "Summary" && <SummaryTab note={note} />}
      {tab === "Flashcards" && <FlashcardsTab cards={note.flashcards} />}
      {tab === "Quizzes" && <QuizzesTab note={note} onChange={load} />}
      {tab === "Ask" && <AskTab note={note} />}
      </>
      )}
    </>
  );
}
