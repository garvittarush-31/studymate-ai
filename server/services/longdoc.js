import Note from "../models/Note.js";
import { analyzeNotes, summarizeChunk } from "./gemini.js";

/*
  Long-document pipeline (works for 1 page or 400+ pages)

  1. SPLIT   the text into chunks of ~CHUNK_CHARS characters (on paragraph boundaries)
  2. MAP     ask the AI to summarise every chunk (2 at a time)
  3. REDUCE  join all chunk summaries and ask the AI for the final summary,
             15–20 key points and flashcards for the WHOLE document

  It runs in the background: the upload request returns immediately and the note's
  `status` / `progress` fields are updated in MongoDB, which the frontend polls.
*/

export const CHUNK_CHARS = 24000; // ~8–10 pages per chunk
const SHORT_LIMIT = 28000; // notes shorter than this are analysed in one AI call
const PARALLEL = 2; // chunks summarised at the same time (keeps us under free-tier limits)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Split text into chunks of about `size` characters without cutting paragraphs in half */
export function splitIntoChunks(text, size = CHUNK_CHARS) {
  const paragraphs = text.split(/\n\s*\n/);
  const chunks = [];
  let current = "";
  for (const p of paragraphs) {
    if (current && current.length + p.length > size) {
      chunks.push(current);
      current = "";
    }
    // a single huge paragraph is cut into pieces
    if (p.length > size) {
      for (let i = 0; i < p.length; i += size) chunks.push(p.slice(i, i + size));
      continue;
    }
    current += (current ? "\n\n" : "") + p;
  }
  if (current.trim()) chunks.push(current);
  return chunks;
}

// Retry AI calls that fail because of rate limits or a busy model
async function withRetry(fn, label) {
  const waits = [15000, 30000, 45000];
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (e) {
      const retryable = [429, 503, 504].includes(e?.status);
      if (!retryable || attempt >= waits.length) throw e;
      console.log(`   ${label}: AI busy/limited, waiting ${waits[attempt] / 1000}s then retrying`);
      await sleep(waits[attempt]);
    }
  }
}

/** Run the whole pipeline for one note and store the result */
export async function processNote(noteId) {
  const note = await Note.findById(noteId);
  if (!note) return;
  const text = note.content;
  const started = Date.now();

  try {
    let ai;
    if (text.length <= SHORT_LIMIT) {
      // small notes: one AI call
      await Note.updateOne({ _id: noteId }, { status: "processing", progress: { done: 0, total: 1 }, chunkSummaries: [] });
      ai = await withRetry(() => analyzeNotes(text), "analyse");
      await Note.updateOne({ _id: noteId }, { ...ai, chunkSummaries: [], status: "ready", progress: { done: 1, total: 1 }, error: "" });
    } else {
      // big notes: map-reduce
      const chunks = splitIntoChunks(text);
      const total = chunks.length + 1; // +1 for the final reduce step
      const summaries = new Array(chunks.length);
      let done = 0;
      await Note.updateOne({ _id: noteId }, { status: "processing", progress: { done, total }, chunkSummaries: [] });
      console.log(`📚 Long note "${note.title}": ${text.length.toLocaleString()} chars → ${chunks.length} parts`);

      // MAP: summarise chunks, PARALLEL at a time
      let next = 0;
      const worker = async () => {
        while (next < chunks.length) {
          const i = next++;
          summaries[i] = await withRetry(() => summarizeChunk(chunks[i], i + 1, chunks.length), `part ${i + 1}`);
          done++;
          await Note.updateOne({ _id: noteId }, { progress: { done, total } });
        }
      };
      await Promise.all(Array.from({ length: PARALLEL }, worker));

      // REDUCE: final summary of the whole document
      const combined = summaries.map((s, i) => `Part ${i + 1}: ${s}`).join("\n\n");
      ai = await withRetry(() => analyzeNotes(combined, { long: true }), "final summary");
      await Note.updateOne(
        { _id: noteId },
        { ...ai, chunkSummaries: summaries, status: "ready", progress: { done: total, total }, error: "" }
      );
    }
    console.log(`✅ Note ready in ${((Date.now() - started) / 1000).toFixed(0)} s: ${note.title}`);
  } catch (e) {
    console.error(`❌ Processing failed for "${note.title}":`, e?.message || e);
    await Note.updateOne(
      { _id: noteId },
      { status: "failed", error: e?.message || "Something went wrong while reading these notes." }
    );
  }
}

/** Start processing without making the HTTP request wait for it */
export function processInBackground(noteId) {
  processNote(noteId).catch((e) => console.error("Background processing error:", e));
}

/** After a server restart, notes that were half-processed are marked as failed so the user can retry */
export async function recoverStuckNotes() {
  const r = await Note.updateMany(
    { status: "processing" },
    { status: "failed", error: "The server restarted while these notes were being read. Click Retry." }
  );
  if (r.modifiedCount) console.log(`   ${r.modifiedCount} unfinished note(s) marked for retry`);
}

/*
  Text the AI should use for quizzes / questions about a note.
  - short notes: the notes themselves
  - long notes: the chunk summaries (they cover the whole document), or the most
    relevant original chunks when answering a specific question (simple retrieval / RAG)
*/
const STOP = new Set(
  "what which when where why how does the and for are with that this from into about have been your their there explain kya hai kaise kyun".split(" ")
);
const words = (s) => (s.toLowerCase().match(/[a-z0-9]{3,}/g) || []).filter((w) => !STOP.has(w));

export function materialForQuiz(note) {
  if (note.chunkSummaries?.length) return note.chunkSummaries.map((s, i) => `Part ${i + 1}: ${s}`).join("\n\n");
  return note.content;
}

export function materialForQuestion(note, question) {
  if (note.content.length <= SHORT_LIMIT) return note.content;
  const qWords = new Set(words(question));
  const chunks = splitIntoChunks(note.content);
  // score each chunk by how many times the question's words appear in it
  const scored = chunks.map((text, i) => {
    let score = 0;
    for (const w of words(text)) if (qWords.has(w)) score++;
    return { i, text, score };
  });
  const best = scored.sort((a, b) => b.score - a.score).slice(0, 1);
  return `OVERALL SUMMARY:\n${note.summary}\n\nMOST RELEVANT PART OF THE DOCUMENT (part ${best[0].i + 1} of ${chunks.length}):\n${best[0].text}`;
}
