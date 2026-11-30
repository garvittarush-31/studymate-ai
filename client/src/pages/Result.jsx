import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Check, RotateCcw, X } from "lucide-react";
import api, { errorMessage, formatDate } from "../lib/api";
import { ErrorNote, PageLoader } from "../components/ui";

const LETTERS = ["A", "B", "C", "D"];

function verdict(p) {
  if (p >= 90) return ["Excellent work", "You know this material well."];
  if (p >= 75) return ["Good job", "A few gaps left. Review the ones marked in red."];
  if (p >= 50) return ["Getting there", "Go through the explanations below, then retake the quiz."];
  return ["Needs another pass", "Re-read the summary and flashcards, then try again."];
}

export default function Result() {
  const { attemptId } = useParams();
  const [r, setR] = useState(null);
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");

  useEffect(() => {
    api.get(`/quizzes/attempts/${attemptId}`).then((res) => setR(res.data)).catch((e) => setError(errorMessage(e)));
  }, [attemptId]);

  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!r) return <PageLoader />;

  const [title, line] = verdict(r.percentage);
  const wrong = r.review.filter((q) => q.chosenIndex !== q.correctIndex).length;
  const shown = r.review.map((q, i) => ({ ...q, n: i + 1 })).filter((q) => filter === "all" || q.chosenIndex !== q.correctIndex);
  const tone = r.percentage >= 75 ? "text-ok" : r.percentage >= 50 ? "text-graphite" : "text-pen";

  return (
    <>
      <Link to={`/notes/${r.noteId}`} className="mb-5 inline-flex items-center gap-1.5 text-sm font-bold text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> {r.noteTitle}
      </Link>

      <section className="ruled flex flex-wrap items-center gap-x-12 gap-y-4 rounded-xl border border-line py-6 pr-8">
        <p className={`font-display text-7xl font-extrabold leading-none tabular-nums ${tone}`}>
          {r.percentage}<span className="text-4xl">%</span>
        </p>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold">{title}</h1>
          <p className="text-muted">{line}</p>
          <p className="text-sm text-muted">
            {r.score} of {r.total} correct · {Math.floor(r.timeTaken / 60)}m {r.timeTaken % 60}s · {formatDate(r.createdAt)}
          </p>
        </div>
        <Link to={`/quiz/${r.quiz}`} className="btn-primary"><RotateCcw className="h-4 w-4" /> Retake quiz</Link>
      </section>

      <div className="mb-4 mt-10 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Review answers</h2>
        <div className="inline-flex rounded-lg border border-line bg-sheet p-1" role="group" aria-label="Filter questions">
          {[["all", `All (${r.total})`], ["wrong", `Mistakes (${wrong})`]].map(([v, label]) => (
            <button
              key={v}
              onClick={() => setFilter(v)}
              aria-pressed={filter === v}
              className={`rounded-md px-3 py-1.5 text-sm font-bold ${filter === v ? "bg-ink-strong text-white" : "text-muted hover:text-ink"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 && <p className="panel px-5 py-10 text-center text-muted">No mistakes. Every answer was right.</p>}

      <ol className="space-y-4">
        {shown.map((q) => {
          const correct = q.chosenIndex === q.correctIndex;
          return (
            <li key={q.n} className="panel p-5">
              <div className="flex items-start gap-3">
                <span
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${correct ? "bg-ok text-white" : "bg-pen text-white"}`}
                  aria-label={correct ? "Correct" : "Incorrect"}
                >
                  {correct ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                </span>
                <p className="font-bold leading-snug">
                  <span className="text-muted">{q.n}.</span> {q.question}
                </p>
              </div>

              <ul className="mt-4 space-y-2 pl-9">
                {q.options.map((opt, i) => {
                  const isCorrect = i === q.correctIndex;
                  const isChosen = i === q.chosenIndex;
                  return (
                    <li
                      key={i}
                      className={`flex items-start gap-3 rounded-lg border px-3 py-2 text-[15px] ${
                        isCorrect ? "border-ok bg-ok-soft" : isChosen ? "border-pen bg-pen-soft" : "border-line"
                      }`}
                    >
                      <span className="font-display font-bold text-muted">{LETTERS[i]}</span>
                      <span className="flex-1">{opt}</span>
                      {isCorrect && <span className="text-xs font-bold text-ok">Correct answer</span>}
                      {isChosen && !isCorrect && <span className="text-xs font-bold text-pen">Your answer</span>}
                    </li>
                  );
                })}
              </ul>
              {q.chosenIndex === -1 && <p className="mt-2 pl-9 text-sm font-bold text-pen">You skipped this question.</p>}
              {q.explanation && (
                <p className="mt-3 ml-9 border-l-[3px] border-ink-strong pl-3 text-[15px] leading-relaxed text-muted">{q.explanation}</p>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
