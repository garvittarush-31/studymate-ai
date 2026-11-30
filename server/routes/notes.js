import { Router } from "express";
import Note from "../models/Note.js";
import Quiz from "../models/Quiz.js";
import Attempt from "../models/Attempt.js";
import protect from "../middleware/auth.js";
import upload from "../middleware/upload.js";
import { asyncHandler } from "../middleware/error.js";
import { extractPdfText, cleanText } from "../services/pdf.js";
import { generateQuiz, askNotes } from "../services/gemini.js";
import { processInBackground, materialForQuiz, materialForQuestion } from "../services/longdoc.js";

const router = Router();
router.use(protect);

// Find a note that belongs to the logged-in user (or send 404)
async function findOwnNote(req, res) {
  const note = await Note.findOne({ _id: req.params.id, user: req.user._id });
  if (!note) res.status(404).json({ message: "Note not found" });
  return note;
}

// GET /api/notes  -> list of the user's notes (without the full text)
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { search = "" } = req.query;
    const filter = { user: req.user._id };
    if (search) filter.title = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };

    const notes = await Note.find(filter)
      .select("title subject source summary createdAt flashcards status progress")
      .sort({ createdAt: -1 })
      .lean();

    // attach quiz counts
    const counts = await Quiz.aggregate([
      { $match: { user: req.user._id } },
      { $group: { _id: "$note", count: { $sum: 1 } } },
    ]);
    const countMap = Object.fromEntries(counts.map((c) => [String(c._id), c.count]));

    res.json(
      notes.map((n) => ({
        ...n,
        flashcardCount: n.flashcards?.length || 0,
        flashcards: undefined,
        quizCount: countMap[String(n._id)] || 0,
      }))
    );
  })
);

// POST /api/notes  -> upload a PDF (field "file") or paste text (field "text")
router.post(
  "/",
  upload.single("file"),
  asyncHandler(async (req, res) => {
    const { title, subject } = req.body;
    let content = "";
    let source = "text";

    if (req.file) {
      content = await extractPdfText(req.file.buffer);
      source = "pdf";
    } else {
      content = cleanText(req.body.text || "");
    }

    if (content.length < 100)
      return res.status(400).json({
        message:
          source === "pdf"
            ? "Could not read enough text from this PDF (scanned image PDFs are not supported)."
            : "Please paste at least 100 characters of notes.",
      });

    const note = await Note.create({
      user: req.user._id,
      title: title?.trim() || req.file?.originalname?.replace(/\.pdf$/i, "") || "Untitled notes",
      subject: subject?.trim() || "General",
      source,
      fileName: req.file?.originalname,
      content,
      status: "processing",
      progress: { done: 0, total: 1 },
    });

    // AI work happens in the background (big documents can take a few minutes);
    // the frontend polls GET /api/notes/:id/status to show progress.
    processInBackground(note._id);
    res.status(202).json({ _id: note._id, title: note.title, status: note.status, length: content.length });
  })
);

// GET /api/notes/:id/status  -> lightweight progress check used while processing
router.get(
  "/:id/status",
  asyncHandler(async (req, res) => {
    const note = await Note.findOne({ _id: req.params.id, user: req.user._id }).select("status progress error").lean();
    if (!note) return res.status(404).json({ message: "Note not found" });
    res.json({ status: note.status || "ready", progress: note.progress, error: note.error });
  })
);

// GET /api/notes/:id
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const note = await findOwnNote(req, res);
    if (!note) return;
    const quizzes = await Quiz.find({ note: note._id }).select("title difficulty questions createdAt").sort({ createdAt: -1 }).lean();
    const attempts = await Attempt.find({ note: note._id, user: req.user._id }).select("quiz percentage createdAt").lean();

    const quizList = quizzes.map((q) => {
      const mine = attempts.filter((a) => String(a.quiz) === String(q._id));
      return {
        _id: q._id,
        title: q.title,
        difficulty: q.difficulty,
        questionCount: q.questions.length,
        createdAt: q.createdAt,
        attempts: mine.length,
        bestScore: mine.length ? Math.max(...mine.map((a) => a.percentage)) : null,
      };
    });

    const { content, chunkSummaries, ...rest } = note.toObject();
    res.json({ ...rest, status: rest.status || "ready", length: content.length, parts: chunkSummaries?.length || 0, quizzes: quizList });
  })
);

// DELETE /api/notes/:id  -> also removes its quizzes and attempts
router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const note = await findOwnNote(req, res);
    if (!note) return;
    await Promise.all([
      Quiz.deleteMany({ note: note._id }),
      Attempt.deleteMany({ note: note._id }),
      note.deleteOne(),
    ]);
    res.json({ message: "Note deleted" });
  })
);

// POST /api/notes/:id/regenerate  -> redo summary + flashcards
router.post(
  "/:id/regenerate",
  asyncHandler(async (req, res) => {
    const note = await findOwnNote(req, res);
    if (!note) return;
    if (note.status === "processing") return res.status(409).json({ message: "These notes are still being read." });
    await Note.updateOne({ _id: note._id }, { status: "processing", error: "" });
    processInBackground(note._id);
    res.status(202).json({ status: "processing" });
  })
);

// POST /api/notes/:id/quiz  { count, difficulty }
router.post(
  "/:id/quiz",
  asyncHandler(async (req, res) => {
    const note = await findOwnNote(req, res);
    if (!note) return;
    const count = Math.min(Math.max(parseInt(req.body.count) || 10, 3), 20);
    const difficulty = ["easy", "medium", "hard"].includes(req.body.difficulty) ? req.body.difficulty : "medium";

    if (note.status === "processing") return res.status(409).json({ message: "Wait until the notes finish processing." });

    const { title, questions } = await generateQuiz(materialForQuiz(note), { count, difficulty });
    const quiz = await Quiz.create({ user: req.user._id, note: note._id, title, difficulty, questions });
    res.status(201).json({ _id: quiz._id, title: quiz.title, questionCount: questions.length });
  })
);

// POST /api/notes/:id/ask  { question }
router.post(
  "/:id/ask",
  asyncHandler(async (req, res) => {
    const note = await findOwnNote(req, res);
    if (!note) return;
    const question = (req.body.question || "").trim();
    if (!question) return res.status(400).json({ message: "Please type a question" });
    const answer = await askNotes(materialForQuestion(note, question), question);
    res.json({ answer });
  })
);

export default router;
