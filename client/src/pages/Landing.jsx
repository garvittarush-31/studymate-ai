import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { Logo } from "../components/ui";

const steps = [
  {
    title: "Add your notes",
    text: "Upload a PDF of your class notes or paste text from anywhere. Your notes stay in your private library.",
  },
  {
    title: "Get the short version",
    text: "StudyMate writes a plain-language summary, pulls out the points worth remembering and makes flashcards.",
  },
  {
    title: "Test yourself",
    text: "Generate multiple-choice quizzes at the difficulty you want, see what you got wrong and why, and track your scores.",
  },
];

/* A notebook page showing what the app produces — the hero's one memorable element */
function NotebookDemo() {
  return (
    <div className="relative mx-auto w-full max-w-md">
      <div className="ruled rounded-xl border border-line py-3 pr-6">
        <p className="font-display text-lg font-bold text-ink">Unit 3 — Operating Systems</p>
        <p className="text-[15px] text-graphite">
          A <span className="hl">deadlock occurs when every process in a set waits for a resource held by another</span> process
          in the same set. Four conditions must hold together: mutual exclusion, hold and wait, no preemption and circular wait.
        </p>
      </div>

      <div className="relative -mt-6 ml-6 rounded-xl border border-line bg-sheet p-5 sm:ml-12">
        <p className="mb-3 text-sm font-bold text-muted">Question 4 of 10</p>
        <p className="mb-4 font-bold leading-snug">Which condition is broken if the OS can take a resource away from a process?</p>
        <ul className="space-y-2 text-[15px]">
          {["Mutual exclusion", "No preemption", "Circular wait"].map((o) => {
            const right = o === "No preemption";
            return (
              <li
                key={o}
                className={`flex items-center justify-between rounded-lg border px-3 py-2 ${
                  right ? "border-ok bg-ok-soft font-bold text-ok" : "border-line text-graphite"
                }`}
              >
                {o}
                {right && <Check className="h-4 w-4" aria-label="Correct answer" />}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export default function Landing() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-8">
        <Logo />
        <div className="flex items-center gap-2">
          <Link to="/login" className="btn-ghost border-transparent">Log in</Link>
          <Link to="/register" className="btn-primary">Sign up</Link>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-14 px-4 pb-20 pt-10 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pt-20">
        <div>
          <h1 className="text-[2.6rem] font-extrabold leading-[1.05] text-graphite sm:text-6xl">
            Your notes, turned into a revision partner.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted">
            Upload the PDF your professor shared. StudyMate summarises it, makes flashcards and quizzes you on it — then shows
            you which topics need another look before the exam.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link to="/register" className="btn-primary px-6 py-3 text-base">Create a free account</Link>
            <Link to="/login" className="btn-ghost px-6 py-3 text-base">I already have one</Link>
          </div>
        </div>
        <NotebookDemo />
      </section>

      <section className="border-t border-line bg-sheet">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-8">
          <h2 className="max-w-md text-3xl font-extrabold">From a 30-page PDF to a practice test in three steps</h2>
          <ol className="mt-12 grid gap-10 md:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title} className="border-l-2 border-ink pl-5">
                <span className="font-display text-4xl font-extrabold text-ink/25">{i + 1}</span>
                <h3 className="mt-2 text-xl font-bold">{s.title}</h3>
                <p className="mt-2 leading-relaxed text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-muted sm:px-8">
        <Logo className="text-base" />
        <p>Built with React, Node.js, Express, MongoDB and Google Gemini.</p>
      </footer>
    </div>
  );
}
