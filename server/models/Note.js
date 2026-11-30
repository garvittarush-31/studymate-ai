import mongoose from "mongoose";

const flashcardSchema = new mongoose.Schema(
  { front: String, back: String },
  { _id: false }
);

const noteSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true },
    subject: { type: String, default: "General", trim: true },
    source: { type: String, enum: ["pdf", "text"], default: "text" },
    fileName: String,
    content: { type: String, required: true }, // extracted text of the notes
    summary: String,
    keyPoints: [String],
    flashcards: [flashcardSchema],

    // Background processing (long documents are read part by part)
    status: { type: String, enum: ["processing", "ready", "failed"], default: "ready", index: true },
    progress: { done: { type: Number, default: 0 }, total: { type: Number, default: 0 } },
    error: String,
    chunkSummaries: [String], // one short summary per part of a long document (map step)
  },
  { timestamps: true }
);

export default mongoose.model("Note", noteSchema);
