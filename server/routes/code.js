import { Router } from "express";
import CodeExplanation from "../models/CodeExplanation.js";
import protect from "../middleware/auth.js";
import { asyncHandler } from "../middleware/error.js";
import { explainCode, translateExplanation } from "../services/gemini.js";

const router = Router();
router.use(protect);

const LANGUAGES = ["auto", "C", "C++", "Java", "Python", "JavaScript", "SQL", "HTML/CSS", "Other"];
const EXPLAIN_LANGS = ["english", "hinglish"];
const CONTENT_FIELDS = ["oneLine", "overview", "lines", "concepts", "mistakes", "quiz"];
const pickContent = (doc) => Object.fromEntries(CONTENT_FIELDS.map((f) => [f, doc[f]]));

// GET /api/code  -> my saved explanations (newest first)
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const list = await CodeExplanation.find({ user: req.user._id })
      .select("title language explainLang oneLine createdAt")
      .sort({ createdAt: -1 })
      .lean();
    res.json(list);
  })
);

// POST /api/code  { code, language, title, explainLang } -> explain (English or Hinglish) and save
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const code = String(req.body.code || "").replace(/\r/g, "").trimEnd();
    const language = LANGUAGES.includes(req.body.language) ? req.body.language : "auto";
    const explainLang = EXPLAIN_LANGS.includes(req.body.explainLang) ? req.body.explainLang : "english";
    if (code.trim().length < 10) return res.status(400).json({ message: "Paste some code first (at least one line)." });
    if (code.length > 12000)
      return res.status(400).json({ message: "Code is too long. Paste up to about 300 lines at a time." });

    const ai = await explainCode(code, language, explainLang);
    const doc = await CodeExplanation.create({
      user: req.user._id,
      code,
      ...ai,
      title: req.body.title?.trim() || ai.title,
    });
    res.status(201).json(doc);
  })
);

// GET /api/code/:id
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const doc = await CodeExplanation.findOne({ _id: req.params.id, user: req.user._id }).lean();
    if (!doc) return res.status(404).json({ message: "Explanation not found" });
    res.json(doc);
  })
);

// POST /api/code/:id/translate  { to: "english" | "hinglish" }
// -> the same explanation in the other language. Made once by AI, then saved,
//    so switching back and forth later is instant and costs no AI call.
router.post(
  "/:id/translate",
  asyncHandler(async (req, res) => {
    const to = req.body.to;
    if (!EXPLAIN_LANGS.includes(to)) return res.status(400).json({ message: "Choose english or hinglish." });

    const doc = await CodeExplanation.findOne({ _id: req.params.id, user: req.user._id });
    if (!doc) return res.status(404).json({ message: "Explanation not found" });

    const original = doc.explainLang || "hinglish";
    if (to === original) return res.json({ lang: to, cached: true, ...pickContent(doc) });

    const saved = doc.translations?.[to];
    if (saved) return res.json({ lang: to, cached: true, ...saved });

    const converted = await translateExplanation(pickContent(doc.toObject()), to);
    doc.translations = { ...(doc.translations || {}), [to]: converted };
    doc.markModified("translations");
    await doc.save();
    res.json({ lang: to, cached: false, ...converted });
  })
);

// DELETE /api/code/:id
router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const doc = await CodeExplanation.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!doc) return res.status(404).json({ message: "Explanation not found" });
    res.json({ message: "Deleted" });
  })
);

export default router;
