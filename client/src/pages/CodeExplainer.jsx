import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Code, Languages, Sparkles } from "lucide-react";
import api, { errorMessage, formatDate } from "../lib/api";
import { ErrorNote, PageHeader, Spinner, SubjectTag } from "../components/ui";

const LANGUAGES = [
  ["auto", "Auto-detect"],
  ["C", "C"],
  ["C++", "C++"],
  ["Java", "Java"],
  ["Python", "Python"],
  ["JavaScript", "JavaScript"],
  ["SQL", "SQL"],
  ["HTML/CSS", "HTML / CSS"],
  ["Other", "Other"],
];

const SAMPLE = `#include <stdio.h>

int main() {
    int n = 5, fact = 1;
    for (int i = 1; i <= n; i++) {
        fact = fact * i;
    }
    printf("Factorial of %d is %d", n, fact);
    return 0;
}`;

const WAIT = ["Reading your code", "Explaining each line", "Finding the concepts used", "Making a mini quiz"];

// The language the AI writes the explanation in. The website itself stays in English.
const EXPLAIN_LANGS = [
  { value: "english", label: "English", hint: "Simple, friendly English" },
  { value: "hinglish", label: "Hinglish", hint: "Hindi + English mix, like a friend explains" },
];

function readSavedLang() {
  try {
    return localStorage.getItem("explainLang") === "hinglish" ? "hinglish" : "english";
  } catch {
    return "english";
  }
}

export default function CodeExplainer() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [language, setLanguage] = useState("auto");
  const [title, setTitle] = useState("");
  const [explainLang, setExplainLang] = useState(readSavedLang);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [history, setHistory] = useState(null);

  useEffect(() => {
    api.get("/code").then((r) => setHistory(r.data)).catch(() => setHistory([]));
  }, []);

  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => setStep((s) => Math.min(s + 1, WAIT.length - 1)), 4000);
    return () => clearInterval(t);
  }, [busy]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (code.trim().length < 10) return setError("Paste some code first (at least one line).");
    setBusy(true);
    setStep(0);
    try {
      const res = await api.post("/code", { code, language, title, explainLang });
      navigate(`/code/${res.data._id}`);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  const chooseLang = (value) => {
    setExplainLang(value);
    try {
      localStorage.setItem("explainLang", value); // remember the choice for next time
    } catch {
      /* private mode: just don't remember */
    }
  };

  // Tab key inserts spaces instead of leaving the box
  const onKeyDown = (e) => {
    if (e.key !== "Tab") return;
    e.preventDefault();
    const { selectionStart: a, selectionEnd: b } = e.target;
    const next = code.slice(0, a) + "    " + code.slice(b);
    setCode(next);
    requestAnimationFrame(() => e.target.setSelectionRange(a + 4, a + 4));
  };

  if (busy) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center text-center" role="status" aria-live="polite">
        <Spinner className="h-10 w-10 text-ink" />
        <p className="mt-6 font-display text-2xl font-bold">{WAIT[step]}…</p>
        <p className="mt-2 text-muted">This usually takes 10–30 seconds.</p>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Code Explainer"
        subtitle="Paste any code — C, C++, Java, Python, JavaScript. AI explains every line in simple words, in English or Hinglish."
      />

      <form onSubmit={submit} className="max-w-3xl space-y-5">
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="code" className="label mb-0">Your code</label>
            {!code && (
              <button type="button" onClick={() => { setCode(SAMPLE); setLanguage("C"); }} className="text-sm font-bold text-ink hover:underline">
                Try a sample
              </button>
            )}
          </div>
          <textarea
            id="code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={onKeyDown}
            spellCheck={false}
            placeholder="// Paste your code here…"
            className="input min-h-72 resize-y font-mono text-[14.5px] leading-[1.65]"
          />
          <p className="mt-1.5 text-xs text-muted tabular-nums">{code.split("\n").length} lines · up to ~300 lines at a time</p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="lang" className="label">Language</label>
            <select id="lang" className="input" value={language} onChange={(e) => setLanguage(e.target.value)}>
              {LANGUAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="ctitle" className="label">Title (optional)</label>
            <input id="ctitle" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Factorial using loop" />
          </div>
        </div>

        <fieldset>
          <legend className="label flex items-center gap-1.5">
            <Languages className="h-4 w-4 text-ink" /> Explanation language
          </legend>
          <div role="radiogroup" className="grid gap-3 sm:grid-cols-2">
            {EXPLAIN_LANGS.map((opt) => {
              const active = explainLang === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => chooseLang(opt.value)}
                  className={`rounded-xl border px-4 py-3 text-left transition-colors ${
                    active ? "border-ink bg-ink-soft" : "border-line hover:border-ink"
                  }`}
                >
                  <span className="flex items-center gap-2 font-bold">
                    <span
                      className={`h-3.5 w-3.5 rounded-full border-2 ${active ? "border-ink bg-ink-strong" : "border-muted"}`}
                      aria-hidden="true"
                    />
                    {opt.label}
                  </span>
                  <span className="mt-0.5 block text-sm text-muted">{opt.hint}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs text-muted">You can convert it to the other language later, on the result page.</p>
        </fieldset>

        <ErrorNote>{error}</ErrorNote>

        <button type="submit" className="btn-primary px-6 py-3">
          <Sparkles className="h-4 w-4" /> Explain my code
        </button>
      </form>

      <section className="mt-12 max-w-3xl">
        <h2 className="mb-3 text-xl font-bold">Your explanations</h2>
        {history === null ? (
          <Spinner className="h-5 w-5 text-ink" />
        ) : history.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-5 py-8 text-center text-muted">
            No explanations yet. Paste some code above to get started.
          </p>
        ) : (
          <ul className="space-y-3">
            {history.map((h) => (
              <li key={h._id}>
                <Link to={`/code/${h._id}`} className="panel flex items-center gap-4 p-4 transition-colors hover:border-ink">
                  <Code className="h-5 w-5 shrink-0 text-ink" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{h.title}</p>
                    <p className="truncate text-sm text-muted">{h.oneLine}</p>
                  </div>
                  <SubjectTag>{h.language}</SubjectTag>
                  <span className="hidden text-xs font-bold uppercase tracking-wide text-muted sm:inline">
                    {h.explainLang === "english" ? "EN" : "Hinglish"}
                  </span>
                  <span className="hidden text-sm text-muted sm:inline">{formatDate(h.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
