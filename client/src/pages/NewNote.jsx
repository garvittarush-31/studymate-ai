import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileUp, X } from "lucide-react";
import api, { errorMessage } from "../lib/api";
import { ErrorNote, PageHeader, Spinner } from "../components/ui";

const SUBJECTS = ["DBMS", "Operating Systems", "Computer Networks", "Data Structures", "Software Engineering", "Mathematics", "General"];

const PROGRESS = ["Uploading your notes", "Reading the text", "Almost there"];

export default function NewNote() {
  const navigate = useNavigate();
  const fileInput = useRef(null);
  const [mode, setMode] = useState("pdf");
  const [file, setFile] = useState(null);
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("General");
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");

  // Cycle the progress message while the AI works
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => setStep((s) => Math.min(s + 1, PROGRESS.length - 1)), 3000);
    return () => clearInterval(t);
  }, [busy]);

  const pickFile = (f) => {
    setError("");
    if (!f) return;
    if (f.type !== "application/pdf") return setError("That file isn't a PDF. Choose a .pdf file.");
    if (f.size > 50 * 1024 * 1024) return setError("That PDF is larger than 50 MB. Choose a smaller file.");
    setFile(f);
    if (!title) setTitle(f.name.replace(/\.pdf$/i, ""));
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (mode === "pdf" && !file) return setError("Choose a PDF to upload.");
    if (mode === "text" && text.trim().length < 100) return setError("Paste at least 100 characters of notes.");

    const data = new FormData();
    data.append("title", title);
    data.append("subject", subject);
    if (mode === "pdf") data.append("file", file);
    else data.append("text", text);

    setBusy(true);
    setStep(0);
    try {
      const res = await api.post("/notes", data);
      navigate(`/notes/${res.data._id}`);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  if (busy) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center text-center" role="status" aria-live="polite">
        <Spinner className="h-10 w-10 text-ink" />
        <p className="mt-6 font-display text-2xl font-bold">{PROGRESS[step]}…</p>
        <p className="mt-2 text-muted">Big PDFs (hundreds of pages) can take a little longer to upload.</p>
      </div>
    );
  }

  return (
    <>
      <PageHeader title="Add notes" subtitle="Upload a PDF or paste text. We'll create a summary, key points and flashcards from it." />

      <form onSubmit={submit} className="max-w-2xl space-y-6">
        <div role="tablist" aria-label="How do you want to add notes?" className="inline-flex rounded-lg border border-line bg-sheet p-1">
          {[["pdf", "Upload PDF"], ["text", "Paste text"]].map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={mode === value}
              onClick={() => { setMode(value); setError(""); }}
              className={`rounded-md px-4 py-2 text-sm font-bold ${mode === value ? "bg-ink-strong text-white" : "text-muted hover:text-ink"}`}
            >
              {label}
            </button>
          ))}
        </div>

        {mode === "pdf" ? (
          file ? (
            <div className="flex items-center gap-3 rounded-xl border border-ink bg-ink-soft px-4 py-4">
              <FileUp className="h-6 w-6 text-ink" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{file.name}</p>
                <p className="text-sm text-muted">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
              </div>
              <button type="button" onClick={() => setFile(null)} className="rounded-lg p-2 hover:bg-sheet/10" aria-label="Remove file">
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); pickFile(e.dataTransfer.files[0]); }}
              className={`flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-14 text-center transition-colors ${
                dragging ? "border-ink bg-ink-soft" : "border-line bg-sheet hover:border-ink"
              }`}
            >
              <FileUp className="h-9 w-9 text-ink" />
              <p className="mt-3 font-bold">Drop a PDF here, or click to choose one</p>
              <p className="mt-1 text-sm text-muted">Text-based PDFs up to 50 MB — even 400+ page books. Scanned photos of pages won't work.</p>
            </button>
          )
        ) : (
          <div>
            <label htmlFor="text" className="label">Your notes</label>
            <textarea
              id="text"
              className="input min-h-64 resize-y leading-relaxed"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste a chapter, lecture notes or an article…"
            />
            <p className="mt-1.5 text-xs text-muted tabular-nums">{text.length.toLocaleString()} characters</p>
          </div>
        )}
        <input ref={fileInput} type="file" accept="application/pdf" className="hidden" onChange={(e) => pickFile(e.target.files[0])} />

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="title" className="label">Title</label>
            <input id="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Unit 3 – Deadlocks" />
          </div>
          <div>
            <label htmlFor="subject" className="label">Subject</label>
            <input id="subject" className="input" list="subjects" value={subject} onChange={(e) => setSubject(e.target.value)} />
            <datalist id="subjects">{SUBJECTS.map((s) => <option key={s} value={s} />)}</datalist>
          </div>
        </div>

        <ErrorNote>{error}</ErrorNote>

        <button type="submit" className="btn-primary px-6 py-3">Create study material</button>
      </form>
    </>
  );
}
