import { GoogleGenAI } from "@google/genai";

const MAX_CHARS = 60000; // max characters sent in one prompt (long documents are split into parts first)

let client;
function getClient() {
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY.startsWith("your_")) {
    const err = new Error("GEMINI_API_KEY is missing. Add it to server/.env");
    err.status = 500;
    throw err;
  }
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

const configuredModel = () => process.env.GEMINI_MODEL || "gemini-2.5-flash";
// If the main model stops answering, we switch to a backup and keep using it ("sticky")
let workingModel = null;
const model = () => workingModel || configuredModel();

const AI_TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS) || 35000; // stop waiting after 35 s, then try a backup model
let lowThinkingSupported = true; // turned off automatically if the model rejects it

function withTimeout(promise, ms) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => {
        const err = new Error("The AI is taking too long right now. Please try again in a minute.");
        err.status = 504;
        reject(err);
      }, ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

/*
  One place for every Gemini call:
  - asks the model to "think" less (much faster for simple study tasks)
  - if Google is busy (503), waits a little and retries, then tries backup models
  - gives up after AI_TIMEOUT_MS instead of spinning forever
  - turns API errors into clear messages
  - logs how long each call took in the server window
*/
const RETRY_DELAYS_MS = [0, 2000, 5000]; // 3 tries per model
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errCode = (e) => e?.status || e?.code;
const isBusy = (e) =>
  [500, 503].includes(errCode(e)) || /UNAVAILABLE|overloaded|high demand|INTERNAL/i.test(String(e?.message || ""));

// Backup models: from GEMINI_FALLBACK_MODELS in .env, or discovered automatically from your API key
let discovered = null;
async function discoverBackupModels() {
  if (discovered) return discovered;
  discovered = [];
  try {
    const pager = await getClient().models.list();
    const found = [];
    for await (const m of pager) {
      const name = String(m.name || "").replace(/^models\//, "");
      const actions = m.supportedActions || [];
      const textModel = /flash/i.test(name) && !/image|tts|audio|live|embedding|preview|exp/i.test(name);
      if (textModel && actions.includes("generateContent") && name !== configuredModel()) found.push(name);
    }
    // newest first, "lite" (fastest) models first, keep at most 3
    discovered = found
      .sort()
      .reverse()
      .sort((a, b) => /lite/i.test(b) - /lite/i.test(a))
      .slice(0, 3);
    console.log(`   backup AI models found: ${discovered.join(", ") || "none"}`);
  } catch (e) {
    console.log("   could not list backup models:", e?.message || e);
  }
  return discovered;
}

async function modelsToTry() {
  const fromEnv = (process.env.GEMINI_FALLBACK_MODELS || "").split(",").map((m) => m.trim()).filter(Boolean);
  return [configuredModel(), ...(fromEnv.length ? fromEnv : await discoverBackupModels())];
}

async function callModel(name, contents, config) {
  const run = (cfg) =>
    withTimeout(getClient().models.generateContent({ model: name, contents, config: cfg }), AI_TIMEOUT_MS);
  if (lowThinkingSupported) {
    try {
      return await run({ ...config, thinkingConfig: { thinkingLevel: "low" } });
    } catch (e) {
      if (errCode(e) !== 400) throw e;
      lowThinkingSupported = false; // this model doesn't accept the setting: retry without it
      console.log("   (model does not support thinkingLevel — continuing without it)");
    }
  }
  return run(config);
}

async function callAI(contents, config = {}) {
  const started = Date.now();
  let lastError;
  try {
    // 1) main model, with up to 3 tries if Google says it is busy
    for (const delay of RETRY_DELAYS_MS) {
      if (delay) {
        console.log(`   ${model()} is busy — retrying in ${delay / 1000} s`);
        await sleep(delay);
      }
      try {
        return await callModel(model(), contents, config);
      } catch (e) {
        lastError = e;
        if (errCode(e) === 504) break; // model not answering at all: go straight to a backup
        if (!isBusy(e)) throw e; // real error: don't retry
      }
    }
    // 2) still failing → try the other models once each
    const current = model();
    const backups = (await modelsToTry()).filter((n) => n !== current);
    for (const name of backups) {
      console.log(`   trying backup model ${name}`);
      try {
        const res = await callModel(name, contents, config);
        workingModel = name === configuredModel() ? null : name;
        console.log(`   ✅ switched to ${name} for the next requests`);
        return res;
      } catch (e) {
        lastError = e;
        console.log(`   ${name} failed: ${String(e?.message || e).slice(0, 120)}`);
      }
    }
    if (errCode(lastError) === 504) throw lastError; // "taking too long" message
    const err = new Error("Google's AI is very busy right now. Please try again in a minute or two.");
    err.status = 503;
    throw err;
  } catch (e) {
    if (e.status === 503 && e.message.startsWith("Google's AI")) throw e;
    if (e.status === 504) throw e;
    const code = errCode(e);
    const msg = String(e?.message || "");
    if (code === 429 || /RESOURCE_EXHAUSTED/i.test(msg)) {
      const err = new Error("The free AI limit is used up for now. Wait a minute and try again.");
      err.status = 429;
      throw err;
    }
    if (code === 404 || /no longer available|is not found/i.test(msg)) {
      const err = new Error(`AI model is not available. Update GEMINI_MODEL in server/.env.`);
      err.status = 500;
      throw err;
    }
    if (isBusy(e)) {
      const err = new Error("Google's AI is very busy right now. Please try again in a minute or two.");
      err.status = 503;
      throw err;
    }
    throw e;
  } finally {
    console.log(`   AI call took ${((Date.now() - started) / 1000).toFixed(1)} s${lastError && isBusy(lastError) ? " (with retries)" : ""}`);
  }
}

// Ask Gemini for JSON and parse it safely
async function generateJSON(prompt) {
  const res = await callAI(prompt, { responseMimeType: "application/json", temperature: 0.4 });
  const raw = (res.text || "").replace(/^```json\s*|```$/g, "").trim();
  try {
    return JSON.parse(raw);
  } catch {
    const err = new Error("AI returned an unexpected response. Please try again.");
    err.status = 502;
    throw err;
  }
}

const trim = (text) => text.slice(0, MAX_CHARS);

/**
 * Summary, key points and flashcards for a set of notes.
 * `long: true` is used for 400-page documents: the text is then the combined chunk summaries,
 * and we ask for a longer summary and more key points.
 */
export async function analyzeNotes(text, { long = false } = {}) {
  const summaryWords = long ? "300-450" : "150-250";
  const points = long ? "15 to 20" : "6 to 10";
  const cards = long ? "15 to 20" : "8 to 12";
  const source = long
    ? "The text below is a set of section-by-section summaries of a long document (it may be hundreds of pages). Treat it as the whole document."
    : "Read the study notes below.";
  const prompt = `You are an expert teacher helping a college student revise.
${source}
Return ONLY valid JSON in exactly this shape:
{
  "summary": "a clear ${summaryWords} word summary in simple language",
  "keyPoints": ["${points} short, important points to remember — the ones most likely to come in an exam"],
  "flashcards": [{"front": "a question or term", "back": "a short answer or definition"}]
}
Create ${cards} flashcards covering the whole material, not just the beginning. Base everything strictly on the text.

TEXT:
"""${trim(text)}"""`;

  const data = await generateJSON(prompt);
  return {
    summary: String(data.summary || ""),
    keyPoints: Array.isArray(data.keyPoints) ? data.keyPoints.map(String) : [],
    flashcards: Array.isArray(data.flashcards)
      ? data.flashcards.filter((f) => f && f.front && f.back).map((f) => ({ front: String(f.front), back: String(f.back) }))
      : [],
  };
}

/** MAP step for long documents: a compact summary of one part of the document */
export async function summarizeChunk(text, part, totalParts) {
  const prompt = `You are summarising part ${part} of ${totalParts} of a long study document for a college student.
Return ONLY valid JSON in exactly this shape:
{ "summary": "120-200 words covering every important idea, definition, formula and fact in this part" }
Do not add anything that is not in the text.

TEXT (part ${part} of ${totalParts}):
"""${trim(text)}"""`;
  const data = await generateJSON(prompt);
  return String(data.summary || "").trim();
}

/** Multiple-choice quiz generated from notes */
export async function generateQuiz(text, { count = 10, difficulty = "medium" } = {}) {
  const prompt = `You are an examiner creating a multiple-choice quiz for a college student.
Using ONLY the notes below, create exactly ${count} ${difficulty}-difficulty questions.
Spread the questions across the whole material. Each question must have exactly 4 options with one correct answer.
Vary which option position is correct.
Return ONLY valid JSON in exactly this shape:
{
  "title": "a short quiz title",
  "questions": [
    {"question": "...", "options": ["A", "B", "C", "D"], "correctIndex": 0, "explanation": "1-2 sentences on why it is correct"}
  ]
}

NOTES:
"""${trim(text)}"""`;

  const data = await generateJSON(prompt);
  const questions = cleanQuestions(data.questions);
  if (questions.length === 0) {
    const err = new Error("Could not generate questions from these notes. Try again.");
    err.status = 502;
    throw err;
  }
  return { title: String(data.title || "Practice Quiz"), questions };
}

// Keep only well-formed multiple-choice questions
function cleanQuestions(list) {
  return (Array.isArray(list) ? list : [])
    .filter(
      (q) =>
        q &&
        q.question &&
        Array.isArray(q.options) &&
        q.options.length === 4 &&
        Number.isInteger(q.correctIndex) &&
        q.correctIndex >= 0 &&
        q.correctIndex < 4
    )
    .map((q) => ({
      question: String(q.question),
      options: q.options.map(String),
      correctIndex: q.correctIndex,
      explanation: String(q.explanation || ""),
    }));
}

/** Answer a student's question using only their notes */
export async function askNotes(text, question) {
  const prompt = `You are a friendly tutor. Answer the student's question using the notes below.
If the answer is not in the notes, say so briefly and then give a short general explanation.
Keep the answer under 200 words and use simple language.

NOTES:
"""${trim(text)}"""

QUESTION: ${question}`;

  const res = await callAI(prompt);
  return (res.text || "").trim();
}

/** Explain code line by line in friendly Hinglish for beginners */
const STYLE = {
  english: `- Write every explanation in simple, friendly ENGLISH, like a senior explaining to a junior.
  Example tone: "Here we run a loop that counts from 1 to 10. Each time, i goes up by 1."`,
  hinglish: `- Write every explanation in HINGLISH (Hindi + English mix, in Roman script), like a friend explaining.
  Example tone: "Yahan hum ek loop chala rahe hain jo 1 se 10 tak ginti karega, har baar i ki value 1 badhegi."
- Keep technical words (loop, array, function, variable, return) in English, but explain what they mean simply.`,
};
const LANG_NAME = { english: "simple English", hinglish: "Hinglish (Hindi + English mix, Roman script)" };
const normLang = (l) => (l === "english" ? "english" : "hinglish");

// Turn whatever the AI sent back into the exact shape we store
function cleanExplanation(data) {
  return {
    oneLine: String(data.oneLine || ""),
    overview: String(data.overview || ""),
    lines: (Array.isArray(data.lines) ? data.lines : [])
      .filter((l) => l && l.code && l.explanation)
      .map((l) => ({ code: String(l.code), explanation: String(l.explanation) })),
    concepts: (Array.isArray(data.concepts) ? data.concepts : [])
      .filter((c) => c && c.name)
      .map((c) => ({ name: String(c.name), explanation: String(c.explanation || "") })),
    mistakes: (Array.isArray(data.mistakes) ? data.mistakes : []).map(String),
    quiz: cleanQuestions(data.quiz),
  };
}

/** Explain a piece of code line by line, for beginners, in English or Hinglish */
export async function explainCode(code, language = "auto", explainLang = "english") {
  const lang = normLang(explainLang);
  const prompt = `You are a friendly coding teacher for Indian college students who are weak at coding.
Explain the code below ${language === "auto" ? "(detect the programming language yourself)" : `(it is ${language})`}.

RULES:
${STYLE[lang]}
- Assume the student knows nothing. Short sentences. No heavy jargon.
- In "lines", give each important line or small block (2-4 lines): the exact code and its explanation, top to bottom.
  You may skip empty lines and lines with only brackets.
- If the code has a bug, mention it politely in "mistakes".

Return ONLY valid JSON in exactly this shape (all text in ${LANG_NAME[lang]}, except "language", "title" and concept names):
{
  "language": "detected programming language name",
  "title": "3-6 word English title for this code",
  "oneLine": "what this code does, in one line",
  "overview": "the whole flow in 3-5 sentences",
  "lines": [{"code": "exact line(s) from the code", "explanation": "explanation"}],
  "concepts": [{"name": "concept name in English", "explanation": "1-2 lines with a real-life example"}],
  "mistakes": ["a common mistake beginners make with this code"],
  "quiz": [{"question": "question about this code", "options": ["A", "B", "C", "D"], "correctIndex": 0, "explanation": "why"}]
}
Give 3 to 6 concepts, 2 to 4 mistakes and exactly 3 quiz questions.

CODE:
"""
${code.slice(0, 12000)}
"""`;

  const data = await generateJSON(prompt);
  const content = cleanExplanation(data);
  if (!content.lines.length) {
    const err = new Error("AI could not explain this code. Check that you pasted code and try again.");
    err.status = 502;
    throw err;
  }
  return {
    language: String(data.language || (language === "auto" ? "Code" : language)),
    title: String(data.title || "My code"),
    explainLang: lang,
    ...content,
  };
}

/**
 * Convert an existing explanation into the other language (English <-> Hinglish).
 * Only the explanation text changes: the code, the number of lines and the
 * correct quiz answers stay exactly the same.
 */
export async function translateExplanation(content, to) {
  const lang = normLang(to);
  const source = {
    oneLine: content.oneLine,
    overview: content.overview,
    lines: content.lines.map((l) => ({ code: l.code, explanation: l.explanation })),
    concepts: content.concepts,
    mistakes: content.mistakes,
    quiz: content.quiz,
  };
  const prompt = `Rewrite this code explanation in ${LANG_NAME[lang]} for a beginner student.
${STYLE[lang]}
STRICT RULES:
- Change ONLY the human-language text: oneLine, overview, every "explanation", concept explanations, mistakes,
  quiz questions and quiz options that are sentences.
- Do NOT change any "code" field, concept "name", or any "correctIndex". Keep code snippets inside text unchanged.
- Keep the same number of items in every list, in the same order.
- Keep the meaning exactly the same. Do not add or remove information.
Return ONLY valid JSON with exactly the same keys and structure as the input.

INPUT:
${JSON.stringify(source)}`;

  const data = await generateJSON(prompt);
  const out = cleanExplanation(data);

  // Safety: if the AI dropped or reordered lines, fall back to the original structure
  if (out.lines.length !== source.lines.length) {
    const err = new Error("Could not convert this explanation. Please try again.");
    err.status = 502;
    throw err;
  }
  out.lines = out.lines.map((l, i) => ({ code: source.lines[i].code, explanation: l.explanation }));
  out.concepts = out.concepts.map((c, i) => ({ ...c, name: source.concepts[i]?.name || c.name }));
  if (out.quiz.length === source.quiz.length) {
    out.quiz = out.quiz.map((q, i) => ({ ...q, correctIndex: source.quiz[i].correctIndex }));
  } else {
    out.quiz = source.quiz; // keep the original quiz rather than show a broken one
  }
  return out;
}
