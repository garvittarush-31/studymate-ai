import mongoose from "mongoose";

const attemptSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    quiz: { type: mongoose.Schema.Types.ObjectId, ref: "Quiz", required: true },
    note: { type: mongoose.Schema.Types.ObjectId, ref: "Note", required: true },
    answers: [Number], // index of option chosen for each question (-1 = skipped)
    score: Number, // number correct
    total: Number,
    percentage: Number,
    timeTaken: Number, // seconds
  },
  { timestamps: true }
);

export default mongoose.model("Attempt", attemptSchema);
