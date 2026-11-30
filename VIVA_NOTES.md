# Viva Notes — StudyMate AI

Har change ke baad yahan naye tips add hote rahenge. Viva se pehle yeh file ek baar zaroor padhna.

---

## 1. Galaxy theme (design tokens)

**Teacher puche: "Poori website ka color ek saath kaise badla?"**

> "Maine saare colors CSS variables (design tokens) mein rakhe hain, `client/src/index.css` ki `@theme` block mein.
> Jaise `--color-ink` (main accent), `--color-graphite` (text), `--color-sheet` (panels).
> Saare pages yahi naam use karte hain, isliye ek file badal ke poori theme change ho gayi."

**Galaxy background kaise bana?**
- `html` pe kai `radial-gradient` lagaye hain. Har ek ek rangeen nebula (baingani, neela, gulabi) banata hai.
- Taare `body::before` aur `body::after` (CSS pseudo-elements) pe chhote-chhote `radial-gradient` dots hain.
- `body::after` pe `@keyframes twinkle` animation hai, jo opacity badal ke taaron ko timtimata hai.
- `prefers-reduced-motion` respect kiya hai, yaani jin users ne animation band ki hai, unke liye animation nahi chalegi (accessibility).

**Glass (frosted) panels kaise bane?**
- Semi-transparent background `rgba(20, 26, 60, 0.62)` + `backdrop-filter: blur(14px)`.

**Chamakdaar buttons?**
- `linear-gradient` (baingani → gulabi) + `box-shadow` se glow. Hover pe `filter: brightness(1.12)`.

---

## 1b. Moving space background (`client/src/components/SpaceBackground.jsx`)

**Teacher puche: "Background move kaise ho raha hai?"**

> "Maine HTML5 `<canvas>` pe JavaScript se starfield banaya hai. `requestAnimationFrame` har frame (~60 per second) pe taaron ko thoda sa khiskata aur dobara draw karta hai."

- **3D depth (parallax):** har taare ki ek `z` value hai (0 = door, 1 = paas). Paas wale taare bade, chamakdaar aur tez chalte hain, door wale chhote aur dheere. Isse depth ka illusion banta hai.
- **Mouse parallax:** mouse hilane pe paas wale taare zyada khiskte hain, door wale kam, jaise asli 3D mein hota hai.
- **Twinkle:** har taare ki brightness `Math.sin(time)` se upar-neeche hoti hai.
- **Shooting star:** har 4–10 second mein ek random toota taara, `createLinearGradient` se uski chamakti poonch banti hai.
- **Nebula clouds aur planet:** yeh CSS se bane hain (`radial-gradient` + `filter: blur` + `@keyframes`), aur 50–70 second mein dheere-dheere tairte hain.
- **Performance:** tab chhupa ho toh animation ruk jaata hai (`visibilitychange` event), aur `devicePixelRatio` se screen sharp dikhti hai.
- **Accessibility:** agar user ne system mein "reduce motion" on kiya hai, toh taare sirf ek baar draw hote hain aur hilte nahi.

## 1c. "Add notes" warp animation (`client/src/components/Warp.jsx`)

**Teacher puche: "Yeh button bada hoke page kaise khulta hai?"**

> "Click hone pe main button ki position `getBoundingClientRect()` se nikaalta hoon. Phir ek full-screen overlay usi jagah se shuru hota hai aur **Web Animations API** (`element.animate()`) se poori screen tak bada hota hai. Screen poori dhak jaane ke baad React Router se page badalta hoon, aur phir overlay fade-out ho jaata hai. Isliye user ko naya page seedha 'portal' se nikalta dikhta hai."

- **Timing:** 0.7s grow + 0.8s hyperspace jump + 0.4s fade, total lagbhag 1.9 second.
- **Hyperspace kaise bana:** 320 "streaks" (lines) center se bahar udti hain. Har frame unki speed `boost = 1 + t*t*10` se badhti hai (light-speed spool up), aur line ki length speed ke hisaab se lambi hoti jaati hai.

- **React Context (`WarpProvider`):** overlay ko app ke sabse upar rakha hai, taaki page badalne pe bhi animation chalti rahe aur beech mein band na ho.
- **Ctrl + click** karne pe animation skip hoti hai, taaki "new tab mein kholo" kaam kare.

---

## 2. Project ke basic sawaal (README section 6 mein detail hai)

- **Why MongoDB?** AI JSON return karta hai (quiz → questions → options). MongoDB usse ek document mein seedha store kar leta hai, SQL mein 3–4 tables aur joins lagte.
- **JWT kya hai?** Login ke baad server ek signed token deta hai. Har request ke saath woh token jaata hai, server signature check karta hai. Session store nahi karna padta (stateless).
- **Password safe kaise?** `bcrypt` se hash karke store hota hai, plain text kabhi nahi.
- **Students answers kaise nahi dekh sakte?** Quiz bhejte waqt server `correctIndex` hata deta hai. Scoring server pe hoti hai.
- **AI output galat aaye toh?** Prompt mein fixed JSON format maanga hai, `responseMimeType: "application/json"` set hai, aur server har question validate karta hai (exactly 4 options, valid answer index).
- **Middleware kya hai?** Route se pehle chalne wale functions. Hamare project mein `cors`, `express.json`, `protect` (JWT check), `multer` (PDF upload) aur error handler hain.
- **.env file kyun?** Secrets (API key, DB password) code se alag rakhne ke liye. `.gitignore` mein hai, toh GitHub pe upload nahi hoti.

---

## 3. Setup mein aayi problems (yeh bhi bata sakte ho — teacher ko accha lagta hai)

- `npm` not recognized → Node.js install nahi tha.
- PowerShell "scripts disabled" → `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- MongoDB "SSL alert 80" → Atlas IP Access List mein laptop ka IP allowed nahi tha → `0.0.0.0/0` add kiya.
- Gemini "model no longer available" (404) → `.env` mein `GEMINI_MODEL` naye model pe update kiya. Isliye model ka naam code mein nahi, `.env` mein rakha hai.

---

## 4. Bade notes (400+ pages) — Map-Reduce (`server/services/longdoc.js`)

**Teacher puche: "400 pages ka PDF kaise handle karte ho?"**

> "Sir, AI ek baar mein limited text hi padh sakta hai. Isliye maine **Map-Reduce** lagaya hai:
> 1. **Split:** text ko ~24,000 characters (8–10 pages) ke parts mein todta hoon, paragraph beech se nahi katta.
> 2. **Map:** har part ka chhota summary AI se banwata hoon (2 parts ek saath, taaki free limit cross na ho).
> 3. **Reduce:** saare chhote summaries jod ke AI se final summary + 15–20 key points + flashcards banwata hoon."

- **Background processing:** upload turant `202 Accepted` return karta hai. Kaam background mein hota hai, aur note ka `status` (processing / ready / failed) aur `progress` (done/total) MongoDB mein update hota hai.
- **Polling:** frontend har 3 second `GET /api/notes/:id/status` call karke progress bar dikhata hai ("Reading part 12 of 40…").
- **Retry:** AI busy/limit pe 15s, 30s, 45s ruk ke dobara try. Server restart ho jaaye toh adhure notes "failed" mark hote hain aur **Retry** button aata hai.
- **Quiz poore document se:** quiz ab chunk summaries se banta hai, sirf pehle pages se nahi.
- **Ask AI = RAG (simple):** sawaal ke words se har part ko score karta hoon, sabse relevant part + overall summary AI ko bhejta hoon.
- Upload limit 10 MB se **50 MB** ki.

## 5. Code samjhao — Hinglish Code Explainer

**Teacher ko pitch:** *"Sir, weak coding students ke liye maine Hinglish code explainer banaya hai, kyunki English documentation samajhna mushkil hota hai."*

- Naya collection **CodeExplanation**: code, language, oneLine, overview, `lines[{code, explanation}]`, `concepts[]`, `mistakes[]`, `quiz[]`.
- Naye APIs: `GET/POST /api/code`, `GET/DELETE /api/code/:id` (total ab **20 endpoints**, **5 collections**).
- Prompt mein rules: Hinglish (Roman script), technical words English mein, beginner tone, har important line ka exact code + explanation, strict JSON.
- Page pe: ek line summary, line-by-line (code left, Hinglish right), concepts, common galtiyan, aur 3-question mini quiz (click karte hi sahi/galat).

## 6. 3D Planet (`index.css`)

- Surface ki width planet se **double** hai aur woh `translateX(-50%)` se lagatar khisakti hai, isliye planet **ghoomta** dikhta hai. Clouds alag speed se chalte hain.
- Upar-left roshni aur neeche-right andhera (`radial-gradient`), isliye **gol 3D** lagta hai.
- Ring do baar bani hai: **peeche wala aadha** planet ke peeche, **aage wala aadha** (`clip-path`) planet ke aage.
