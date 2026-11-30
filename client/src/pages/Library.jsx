import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { WarpLink } from "../components/Warp";
import { FileText, Layers, ListChecks, Plus, Search, Type } from "lucide-react";
import api, { errorMessage, formatDate } from "../lib/api";
import { ErrorNote, PageHeader, PageLoader, SubjectTag } from "../components/ui";

export default function Library() {
  const [notes, setNotes] = useState(null);
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("All");
  const [error, setError] = useState("");

  // Search on the server, with a small delay so we don't call the API on every keystroke
  useEffect(() => {
    const t = setTimeout(() => {
      api
        .get("/notes", { params: { search } })
        .then((r) => setNotes(r.data))
        .catch((e) => setError(errorMessage(e)));
    }, 250);
    return () => clearTimeout(t);
  }, [search]);

  const subjects = ["All", ...new Set((notes || []).map((n) => n.subject))];
  const shown = (notes || []).filter((n) => subject === "All" || n.subject === subject);

  return (
    <>
      <PageHeader
        title="My notes"
        subtitle="Everything you've uploaded, with its summary, flashcards and quizzes."
        action={<WarpLink to="/notes/new" className="btn-primary"><Plus className="h-4 w-4" /> Add notes</WarpLink>}
      />

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            className="input pl-9"
            placeholder="Search by title"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search notes by title"
          />
        </div>
        {subjects.length > 2 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by subject">
            {subjects.map((s) => (
              <button
                key={s}
                onClick={() => setSubject(s)}
                aria-pressed={subject === s}
                className={`rounded-full border px-3 py-1 text-sm font-bold ${
                  subject === s ? "border-ink-strong bg-ink-strong text-white" : "border-line bg-sheet text-muted hover:border-ink hover:text-ink"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      <ErrorNote>{error}</ErrorNote>

      {!notes && !error && <PageLoader />}

      {notes && shown.length === 0 && (
        <div className="rounded-xl border border-dashed border-line bg-sheet px-6 py-14 text-center">
          <p className="font-bold">{search ? `No notes match “${search}”.` : "Your library is empty."}</p>
          <p className="mt-1 text-muted">{search ? "Try a different title." : "Add a PDF or paste some notes to begin."}</p>
          {!search && <WarpLink to="/notes/new" className="btn-primary mt-5"><Plus className="h-4 w-4" /> Add notes</WarpLink>}
        </div>
      )}

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((n) => (
          <li key={n._id}>
            <Link
              to={`/notes/${n._id}`}
              className="group flex h-full flex-col rounded-xl border border-line bg-sheet p-5 transition-colors hover:border-ink"
            >
              <div className="flex items-start justify-between gap-3">
                <SubjectTag>{n.subject}</SubjectTag>
                {n.source === "pdf" ? (
                  <FileText className="h-4 w-4 text-muted" aria-label="From PDF" />
                ) : (
                  <Type className="h-4 w-4 text-muted" aria-label="From pasted text" />
                )}
              </div>
              <h2 className="mt-3 text-lg font-bold leading-snug group-hover:text-ink">{n.title}</h2>
              <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-muted">
                {n.status === "processing"
                  ? `⏳ AI is reading these notes… ${n.progress?.total > 1 ? `(${n.progress.done}/${n.progress.total})` : ""}`
                  : n.status === "failed"
                    ? "⚠️ Couldn't finish reading — open to retry."
                    : n.summary}
              </p>
              <div className="mt-4 flex items-center gap-4 border-t border-line pt-3 text-sm text-muted">
                <span className="inline-flex items-center gap-1.5"><Layers className="h-4 w-4" /> {n.flashcardCount}</span>
                <span className="inline-flex items-center gap-1.5"><ListChecks className="h-4 w-4" /> {n.quizCount}</span>
                <span className="ml-auto">{formatDate(n.createdAt)}</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
