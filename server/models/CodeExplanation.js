import mongoose from "mongoose";

const codeExplanationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, trim: true },
    language: String, // programming language, e.g. "C", "Python"
    code: { type: String, required: true },

    // Which human language the explanation below is written in.
    // Old explanations (made before this field existed) were all Hinglish.
    explainLang: { type: String, enum: ["english", "hinglish"], default: "hinglish" },

    oneLine: String, // what the code does, in one line
    overview: String, // the overall flow
    lines: [{ _id: false, code: String, explanation: String }], // line-by-line explanation
    concepts: [{ _id: false, name: String, explanation: String }],
    mistakes: [String], // common beginner mistakes
    quiz: [
      {
        _id: false,
        question: String,
        options: [String],
        correctIndex: Number,
        explanation: String,
      },
    ],

    // Converted copies, made on demand and saved so switching back is instant.
    // Shape: { english: { oneLine, overview, lines, concepts, mistakes, quiz }, hinglish: {...} }
    translations: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, minimize: false }
);

export default mongoose.model("CodeExplanation", codeExplanationSchema);
