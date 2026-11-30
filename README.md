# StudyMate AI — AI-Powered Study Assistant

A full-stack web app where students upload their notes (PDF or text) and get:

- an **AI summary** and **key points** to remember
- **flashcards** with a flip animation
- **auto-generated multiple-choice quizzes** (easy / medium / hard) with timer and scoring
- a **result review** showing correct answers and explanations
- an **"Ask AI" chat** that answers questions using the student's own notes
- a **progress dashboard** with score charts, subject-wise performance and a study streak

**Tech stack:** React + Tailwind CSS (frontend) · Node.js + Express (backend) · MongoDB + Mongoose (database) · Google Gemini API (AI) · JWT + bcrypt (authentication)

---

## 1. Setup on your laptop

### Things to install first
1. **Node.js 18 or newer**: https://nodejs.org (choose the LTS version)
2. **MongoDB**, either option works:
   - **Local:** install MongoDB Community Server (https://www.mongodb.com/try/download/community)
   - **Cloud (easier, free):** create a free cluster on MongoDB Atlas (https://www.mongodb.com/atlas), then copy its connection string
3. **A free Gemini API key**: https://aistudio.google.com/apikey

### Run the backend
```bash
cd server
npm install
cp .env.example .env        # on Windows: copy .env.example .env
```
Open `server/.env` and fill in `MONGO_URI`, `JWT_SECRET` (any long random text) and `GEMINI_API_KEY`. Then:
```bash
npm run dev
```
You should see `✅ MongoDB connected` and `🚀 Server running on http://localhost:5000`.

### Run the frontend (in a second terminal)
```bash
cd client
npm install
npm run dev
```
Open **http://localhost:5173**, create an account and add your first notes.

### Common problems
| Problem | Fix |
|---|---|
| `MongoDB connection failed` | MongoDB isn't running, or `MONGO_URI` is wrong. On Atlas, also allow your IP under *Network Access*. |
| `GEMINI_API_KEY is missing` | Add the key to `server/.env` and restart the server. |
| Model not found error | Google renames models from time to time. Set `GEMINI_MODEL` in `.env` to a current one listed at https://ai.google.dev/gemini-api/docs/models |
| "Can't reach the server" in the browser | The backend isn't running on port 5000. |
| PDF says "could not read enough text" | The PDF is a scanned image. Use a text-based PDF or paste the text. |

---

## 2. Project structure

```
studymate/
├── server/                     # Backend (Node + Express)
│   ├── server.js               # App entry: middleware, routes, starts server
│   ├── config/db.js            # MongoDB connection
│   ├── models/                 # Mongoose schemas
│   │   ├── User.js             #   name, email, hashed password
│   │   ├── Note.js             #   text, summary, keyPoints, flashcards
│   │   ├── Quiz.js             #   questions with options + correct answer
│   │   └── Attempt.js          #   a student's answers and score
│   ├── middleware/
│   │   ├── auth.js             # verifies JWT, protects routes
│   │   ├── upload.js           # multer config for PDF upload
│   │   └── error.js            # central error handling
│   ├── routes/
│   │   ├── auth.js             # register, login, current user
│   │   ├── notes.js            # notes CRUD, quiz generation, Ask AI
│   │   ├── quizzes.js          # take quiz, submit, view result
│   │   └── stats.js            # dashboard analytics
│   └── services/
│       ├── gemini.js           # all prompts sent to Google Gemini
│       └── pdf.js              # extracts text from PDFs
│
└── client/                     # Frontend (React + Vite + Tailwind)
    └── src/
        ├── App.jsx             # all routes
        ├── lib/api.js          # axios instance, adds JWT to requests
        ├── context/AuthContext.jsx  # login state shared across the app
        ├── components/         # Layout (sidebar), ProtectedRoute, UI pieces
        └── pages/
            ├── Landing.jsx     # public home page
            ├── AuthPage.jsx    # login + register
            ├── Dashboard.jsx   # stats + charts (Recharts)
            ├── Library.jsx     # all notes, search + subject filter
            ├── NewNote.jsx     # PDF drag-and-drop / paste text
            ├── NoteDetail.jsx  # Summary, Flashcards, Quizzes, Ask AI tabs
            ├── TakeQuiz.jsx    # full-screen quiz with timer
            └── Result.jsx      # score + answer review
```

---

## 3. How it works (architecture)

```
 React (browser)  ──HTTP/JSON + JWT──▶  Express API  ──Mongoose──▶  MongoDB
                                             │
                                             └──── prompt ────▶  Google Gemini API
```

**Uploading notes**
1. The React page sends the PDF as `multipart/form-data` to `POST /api/notes`.
2. `multer` keeps the file in memory and `pdf-parse` extracts its text.
3. The text goes to Gemini with a prompt asking for **JSON**: summary, key points and flashcards.
4. The result is saved as one `Note` document in MongoDB and returned to the browser.

**Quizzes**
1. `POST /api/notes/:id/quiz` asks Gemini for N questions in a fixed JSON format. The server **validates** every question (exactly 4 options, a valid correct index) before saving.
2. `GET /api/quizzes/:id` sends the questions **without the correct answers**, so they can't be seen in the browser's network tab.
3. `POST /api/quizzes/:id/submit` scores the answers **on the server** and stores an `Attempt`.
4. The result page then loads the correct answers and explanations.

**Security**
- Passwords are hashed with **bcrypt** (never stored as plain text).
- Login returns a **JWT** valid for 7 days; the frontend stores it and sends it as `Authorization: Bearer <token>`.
- Every query includes `user: req.user._id`, so a student can only see their own notes, quizzes and results.

---

## 4. API reference

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Create an account |
| POST | `/api/auth/login` | Log in, returns JWT |
| GET | `/api/auth/me` | Current user |
| GET | `/api/notes?search=` | List notes |
| POST | `/api/notes` | Upload PDF (`file`) or text (`text`) + `title`, `subject` |
| GET | `/api/notes/:id` | Note with summary, flashcards and its quizzes |
| DELETE | `/api/notes/:id` | Delete note with its quizzes and attempts |
| POST | `/api/notes/:id/regenerate` | Regenerate summary and flashcards |
| POST | `/api/notes/:id/quiz` | Generate quiz `{ count, difficulty }` |
| POST | `/api/notes/:id/ask` | Ask a question `{ question }` |
| GET | `/api/quizzes/:id` | Quiz questions (no answers) |
| POST | `/api/quizzes/:id/submit` | Submit `{ answers, timeTaken }` |
| DELETE | `/api/quizzes/:id` | Delete a quiz |
| GET | `/api/quizzes/attempts/:attemptId` | Result with review |
| GET | `/api/stats` | Dashboard data |

All routes except register/login need the JWT header.

---

## 5. Deploying for a live demo link (free)

1. **Database:** MongoDB Atlas free cluster. Under *Network Access*, allow `0.0.0.0/0`.
2. **Backend on Render** (https://render.com): New → Web Service → connect your GitHub repo.
   Root directory `server`, build `npm install`, start `npm start`. Add the same variables as in `.env`, with `CLIENT_URL` set to your Vercel URL.
3. **Frontend on Vercel** (https://vercel.com): import the repo, root directory `client`.
   Add the environment variable `VITE_API_URL=https://<your-render-app>.onrender.com/api`.
   `client/vercel.json` is already included so refreshing on any page works.

Note: Render's free tier sleeps after inactivity, so the first request can take ~50 seconds. Open the site a minute before your demo.

---

## 6. Viva preparation — likely questions

**Why MongoDB instead of MySQL?**
The AI returns nested JSON (a quiz contains questions, each with options). MongoDB stores that as one document without splitting it into several tables and joining them back.

**What is JWT and why use it?**
JSON Web Token: a signed string the server gives after login. The server checks its signature on each request, so it doesn't need to store sessions. It is "stateless" authentication.

**Why hash passwords? Why bcrypt?**
If the database leaks, hashed passwords can't be read. bcrypt adds a salt and is deliberately slow, which makes brute-force attacks expensive.

**How do you make sure the AI output is usable?**
The prompt asks for a strict JSON shape, Gemini is called with `responseMimeType: "application/json"`, and the server validates every question before saving. Bad output gives a clear error instead of breaking the app.

**How do you stop students from seeing answers?**
The quiz endpoint removes `correctIndex` and `explanation` before sending questions. Scoring happens on the server.

**What is middleware?**
Functions that run before the route handler. Here: `cors`, `express.json`, `protect` (checks JWT), `multer` (handles uploads) and the error handler.

**What does the aggregation pipeline in `stats.js` do?**
It joins attempts with notes (`$lookup`), groups by subject (`$group`) and calculates the average score (`$avg`). This powers the "Strongest subjects" chart.

**What is React Context used for?**
`AuthContext` keeps the logged-in user available to every page without passing props through every component.

**Limitations / future scope**
Scanned PDFs need OCR; spaced-repetition scheduling for flashcards; sharing quizzes with classmates; a teacher role that creates quizzes for a class; supporting PPT/DOCX uploads.


---

## 🌐 Going live (Render, free)

One web service runs **both** the API and the website, so students get one link.

1. Push this repo to GitHub.
2. On [render.com](https://render.com) sign in with GitHub → **New → Blueprint** → pick this repo.
   Render reads `render.yaml` and asks for:
   - `MONGO_URI`: your MongoDB Atlas connection string
   - `GEMINI_API_KEY`: from Google AI Studio
   - `GEMINI_MODEL`: the model name you use locally
   (`JWT_SECRET` is generated automatically.)
3. In MongoDB Atlas → **Network Access**, allow `0.0.0.0/0` so Render can connect.
4. Wait for the build (about 3–5 minutes), then open the `onrender.com` link.

**Built for many students**
- Rate limits per student (not per IP, so a whole class on college Wi-Fi works):
  40 AI requests per hour (change with `AI_REQUESTS_PER_HOUR`), 10 login attempts per 15 minutes.
- Security headers, `trust proxy`, cached static assets.
- Free plan note: the service sleeps after 15 minutes without visitors; the first visit
  after that takes about a minute to wake up.

Local development is unchanged: `start-studymate.bat` (or `npm run dev` in `server` and `client`).
