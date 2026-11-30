import { Router } from "express";
import Note from "../models/Note.js";
import Quiz from "../models/Quiz.js";
import Attempt from "../models/Attempt.js";
import protect from "../middleware/auth.js";
import { asyncHandler } from "../middleware/error.js";

const router = Router();
router.use(protect);

// GET /api/stats  -> everything the dashboard needs in one request
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const user = req.user._id;

    const [noteCount, quizCount, attempts, recentNotes, bySubject] = await Promise.all([
      Note.countDocuments({ user }),
      Quiz.countDocuments({ user }),
      Attempt.find({ user }).sort({ createdAt: 1 }).populate("quiz", "title").populate("note", "title subject").lean(),
      Note.find({ user }).select("title subject createdAt source").sort({ createdAt: -1 }).limit(5).lean(),
      // MongoDB aggregation pipeline: average score per subject
      Attempt.aggregate([
        { $match: { user } },
        { $lookup: { from: "notes", localField: "note", foreignField: "_id", as: "note" } },
        { $unwind: "$note" },
        { $group: { _id: "$note.subject", avg: { $avg: "$percentage" }, attempts: { $sum: 1 } } },
        { $sort: { avg: -1 } },
      ]),
    ]);

    const avgScore = attempts.length
      ? Math.round(attempts.reduce((s, a) => s + a.percentage, 0) / attempts.length)
      : 0;

    // Study streak: consecutive days (ending today or yesterday) with at least one attempt
    const days = new Set(attempts.map((a) => new Date(a.createdAt).toDateString()));
    let streak = 0;
    const d = new Date();
    if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1);
    while (days.has(d.toDateString())) {
      streak++;
      d.setDate(d.getDate() - 1);
    }

    res.json({
      noteCount,
      quizCount,
      attemptCount: attempts.length,
      avgScore,
      streak,
      scoreHistory: attempts.slice(-15).map((a, i) => ({
        n: i + 1,
        score: a.percentage,
        quiz: a.quiz?.title || "Deleted quiz",
        date: a.createdAt,
      })),
      bySubject: bySubject.map((s) => ({ subject: s._id, avg: Math.round(s.avg), attempts: s.attempts })),
      recentNotes,
      recentAttempts: attempts
        .slice(-5)
        .reverse()
        .map((a) => ({
          _id: a._id,
          quiz: a.quiz?.title || "Deleted quiz",
          note: a.note?.title,
          percentage: a.percentage,
          createdAt: a.createdAt,
        })),
    });
  })
);

export default router;
