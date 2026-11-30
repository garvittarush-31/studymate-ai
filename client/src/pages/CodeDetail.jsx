import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Check, Languages, Lightbulb, Trash2, X } from "lucide-react";
import api, { errorMessage, formatDate } from "../lib/api";
import { ErrorNote, PageLoader, Spinner, SubjectTag } from "../components/ui";

const LETTERS = ["A", "B", "C", "D"];
const LANG_LABEL = { english: "English", hinglish: "Hinglish" };
const CONTENT_FIELDS = ["oneLine", "overview", "lines", "concepts", "mistakes", "quiz"];
const pick = (obj) => Object.fromEntries(CONTENT_FIELDS.map((f) => [f, obj[f]]));

/* English | Hinglish switch for the explanation text */
function LangSwitch({ value, onChange, busy }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex items-center gap-1.5 text-sm font-bold text-muted">
        <Languages className="h-4 w-4" /> Explanation in
      </span>
      <div role="radiogroup" aria-label="Explanation language" className="inline-flex rounded-xl border border-line p-1">
        {Object.entries(LANG_LABEL).map(([v, label]) => (
          <button
            key={v}
            role="radio"
            aria-checked={value === v}
            disabled={busy}
            onClick={() => onChange(v)}
            className={`rounded-lg px-3.5 py-1.5 text-sm font-bold transition-colors disabled:cursor-wait ${
              value === v ? "bg-ink-strong text-white" : "text-muted hover:text-graphite"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {busy && <Spinner className="h-4 w-4 text-ink" />}
    </div>
  );
}

/* One quiz question: pick an option, see right/wrong + explanation instantly */
function QuizQuestion({ q, n }) {
  const [picked, setPicked] = useState(null);
  const answered = picked !== null;
  return (
    <li className="panel p-5">
      <p className="font-bold leading-snug"><span className="text-muted">{n}.</span> {q.question}</p>
      <div className="mt-3 space-y-2">
        {q.options.map((opt, i) => {
          const correct = i === q.correctIndex;
          const tone = !answered
            ? "border-line hover:border-ink"
            : correct
              ? "border-ok bg-ok-soft"
              : i === picked
                ? "border-pen bg-pen-soft"
                : "border-line opacity-60";
          return (
            <button
              key={i}
              disabled={answered}
              onClick={() => setPicked(i)}
              className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left text-[15px] transition-colors ${tone}`}
            >
              <span className="font-display font-bold text-muted">{LETTERS[i]}</span>
              <span className="flex-1">{opt}</span>
              {answered && correct && <Check className="h-4 w-4 text-ok" />}
              {answered && i === picked && !correct && <X className="h-4 w-4 text-pen" />}
            </button>
          );
        })}
      </div>
      {answered && (
        <p className="mt-3 border-l-[3px] border-ink-strong pl-3 text-[15px] leading-relaxed text-muted">
          <b className={picked === q.correctIndex ? "text-ok" : "text-pen"}>
            {picked === q.correctIndex ? "Correct! " : "Not quite. "}
          </b>
          {q.explanation}
        </p>
      )}
    </li>
  );
}

export default function CodeDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  const [showFull, setShowFull] = useState(false);
  const [lang, setLang] = useState(null); // language currently shown
  const [versions, setVersions] = useState({}); // { english: {...}, hinglish: {...} }
  const [converting, setConverting] = useState(false);

  useEffect(() => {
    api
      .get(`/code/${id}`)
      .then((r) => {
        const doc = r.data;
        const original = doc.explainLang || "hinglish";
        setD(doc);
        setLang(original);
        // the original text + any conversions already saved on the server
        setVersions({ ...(doc.translations || {}), [original]: pick(doc) });
      })
      .catch((e) => setError(errorMessage(e)));
  }, [id]);

  const switchLang = async (to) => {
    if (to === lang || converting) return;
    setError("");
    if (versions[to]) return setLang(to); // already have it: instant
    setConverting(true);
    try {
      const r = await api.post(`/code/${id}/translate`, { to });
      setVersions((v) => ({ ...v, [to]: pick(r.data) }));
      setLang(to);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setConverting(false);
    }
  };

  const remove = async () => {
    if (!confirm("Delete this explanation?")) return;
    try {
      await api.delete(`/code/${id}`);
      navigate("/code");
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  if (error && !d) return <ErrorNote>{error}</ErrorNote>;
  if (!d || !lang) return <PageLoader />;
  const v = versions[lang]; // the text to show, in the chosen language

  return (
    <>
      <Link to="/code" className="mb-5 inline-flex items-center gap-1.5 text-sm font-bold text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Code Explainer
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm text-muted">
            <SubjectTag>{d.language}</SubjectTag>
            <span>{formatDate(d.createdAt)}</span>
          </div>
          <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">{d.title}</h1>
        </div>
        <button className="btn-danger" onClick={remove} aria-label="Delete explanation"><Trash2 className="h-4 w-4" /></button>
      </div>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <LangSwitch value={lang} onChange={switchLang} busy={converting} />
        {converting && (
          <p className="text-sm text-muted" role="status" aria-live="polite">
            Converting to {LANG_LABEL[lang === "english" ? "hinglish" : "english"]}… (10–20 seconds, only the first time)
          </p>
        )}
      </div>
      {error && <div className="mb-6"><ErrorNote>{error}</ErrorNote></div>}

      {/* In one line + overview */}
      <section className={`ruled mb-8 rounded-xl border border-line py-3 pr-6 transition-opacity ${converting ? "opacity-50" : ""}`}>
        <p className="font-display text-xl font-bold text-graphite">
          <span className="hl">{v.oneLine}</span>
        </p>
        <p className="max-w-[72ch] text-[16px]">{v.overview}</p>
      </section>

      {/* Line by line */}
      <section className="mb-10">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">Line-by-line explanation</h2>
          <button onClick={() => setShowFull(!showFull)} className="text-sm font-bold text-ink hover:underline">
            {showFull ? "Hide full code" : "Show full code"}
          </button>
        </div>
        {showFull && (
          <pre className="mb-4 overflow-x-auto rounded-xl border border-line bg-black/40 p-4 font-mono text-[14.5px] leading-[1.65] text-graphite">{d.code}</pre>
        )}
        <ol className="space-y-3">
          {v.lines.map((l, i) => (
            <li key={i} className="panel grid gap-0 overflow-hidden md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
              <pre className="overflow-x-auto border-b border-line bg-black/35 px-4 py-3 font-mono text-[14.5px] leading-[1.65] text-graphite md:border-b-0 md:border-r">
                {l.code}
              </pre>
              <p className="px-4 py-3 text-[15px] leading-relaxed">
                <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-ink-soft text-xs font-bold text-ink">{i + 1}</span>
                {l.explanation}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <div className="mb-10 grid gap-6 lg:grid-cols-2">
        {/* Concepts */}
        <section className="panel p-5">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Lightbulb className="h-5 w-5 text-hl" /> Concepts used</h2>
          <ul className="mt-3 space-y-3">
            {v.concepts.map((c, i) => (
              <li key={i}>
                <p className="font-bold text-ink">{c.name}</p>
                <p className="leading-relaxed text-muted">{c.explanation}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Common mistakes */}
        <section className="panel p-5">
          <h2 className="flex items-center gap-2 text-lg font-bold"><AlertTriangle className="h-5 w-5 text-pen" /> Common mistakes</h2>
          <ul className="mt-3 space-y-3">
            {v.mistakes.map((m, i) => (
              <li key={i} className="flex gap-3 leading-relaxed">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-pen" aria-hidden="true" />
                <span>{m}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Mini quiz */}
      {v.quiz.length > 0 && (
        <section>
          <h2 className="mb-1 text-xl font-bold">Test yourself</h2>
          <p className="mb-4 text-muted">Pick an answer to see if you got it right.</p>
          <ol className="space-y-4">
            {v.quiz.map((q, i) => <QuizQuestion key={`${lang}-${i}`} q={q} n={i + 1} />)}
          </ol>
        </section>
      )}
    </>
  );
}
