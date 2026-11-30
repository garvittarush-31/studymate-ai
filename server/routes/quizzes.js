import { Router } from "express";
import Quiz from "../models/Quiz.js";
import Attempt from "../models/Attempt.js";
import protect from "../middleware/auth.js";
import { asyncHandler } from "../middleware/error.js";

const router = Router();
router.use(protect);

// GET /api/quizzes/:id  -> questions WITHOUT the answers (so students can't cheat)
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const quiz = await Quiz.findOne({ _id: req.params.id, user: req.user._id }).populate("note", "title subject").lean();
    if (!quiz) return res.status(404).json({ message: "Quiz not found" });

    res.json({
      _id: quiz._id,
      title: quiz.title,
      difficulty: quiz.difficulty,
      note: quiz.note,
      questions: quiz.questions.map((q) => ({ _id: q._id, question: q.question, options: q.options })),
    });
  })
);

// DELETE /api/quizzes/:id
router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const quiz = await Quiz.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!quiz) return res.status(404).json({ message: "Quiz not found" });
    await Attempt.deleteMany({ quiz: quiz._id });
    res.json({ message: "Quiz deleted" });
  })
);

// POST /api/quizzes/:id/submit  { answers: [optionIndex...], timeTaken }
// Scoring happens on the server, then we return the full review
router.post(
  "/:id/submit",
  asyncHandler(async (req, res) => {
    const quiz = await Quiz.findOne({ _id: req.params.id, user: req.user._id });
    if (!quiz) return res.status(404).json({ message: "Quiz not found" });

    const given = Array.isArray(req.body.answers) ? req.body.answers : [];
    const answers = quiz.questions.map((_, i) => (Number.isInteger(given[i]) ? given[i] : -1));
    const score = quiz.questions.reduce((s, q, i) => s + (answers[i] === q.correctIndex ? 1 : 0), 0);
    const total = quiz.questions.length;

    const attempt = await Attempt.create({
      user: req.user._id,
      quiz: quiz._id,
      note: quiz.note,
      answers,
      score,
      total,
      percentage: Math.round((score / total) * 100),
      timeTaken: Math.max(0, parseInt(req.body.timeTaken) || 0),
    });

    res.status(201).json({ attemptId: attempt._id });
  })
);

// GET /api/quizzes/attempts/:attemptId  -> result with correct answers + explanations
router.get(
  "/attempts/:attemptId",
  asyncHandler(async (req, res) => {
    const attempt = await Attempt.findOne({ _id: req.params.attemptId, user: req.user._id }).lean();
    if (!attempt) return res.status(404).json({ message: "Result not found" });
    const quiz = await Quiz.findById(attempt.quiz).populate("note", "title").lean();
    if (!quiz) return res.status(404).json({ message: "Quiz was deleted" });

    res.json({
      ...attempt,
      quizTitle: quiz.title,
      difficulty: quiz.difficulty,
      noteTitle: quiz.note?.title,
      noteId: quiz.note?._id,
      review: quiz.questions.map((q, i) => ({
        question: q.question,
        options: q.options,
        correctIndex: q.correctIndex,
        chosenIndex: attempt.answers[i],
        explanation: q.explanation,
      })),
    });
  })
);

export default router;
