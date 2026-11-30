import { Router } from "express";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Note from "../models/Note.js";
import Quiz from "../models/Quiz.js";
import Attempt from "../models/Attempt.js";
import CodeExplanation from "../models/CodeExplanation.js";
import protect from "../middleware/auth.js";
import { asyncHandler } from "../middleware/error.js";

const router = Router();

const signToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "7d" });
const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, createdAt: u.createdAt });

// POST /api/auth/register
router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const { name, email, password } = req.body;
    if (!name || !email || !password)
      return res.status(400).json({ message: "Name, email and password are required" });
    if (password.length < 6)
      return res.status(400).json({ message: "Password must be at least 6 characters" });

    const user = await User.create({ name, email, password });
    res.status(201).json({ token: signToken(user._id), user: publicUser(user) });
  })
);

// POST /api/auth/login
router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ message: "Email and password are required" });

    const user = await User.findOne({ email: email.toLowerCase() }).select("+password");
    if (!user || !(await user.comparePassword(password)))
      return res.status(401).json({ message: "Invalid email or password" });

    res.json({ token: signToken(user._id), user: publicUser(user) });
  })
);

// GET /api/auth/me
router.get("/me", protect, (req, res) => res.json({ user: publicUser(req.user) }));

/* ------------------------------ Profile ------------------------------ */

const cleanName = (n) => String(n || "").replace(/\s+/g, " ").trim();

// GET /api/auth/profile  -> my details + how much I have stored
router.get(
  "/profile",
  protect,
  asyncHandler(async (req, res) => {
    const mine = { user: req.user._id };
    const [notes, quizzes, attempts, codeExplanations] = await Promise.all([
      Note.countDocuments(mine),
      Quiz.countDocuments(mine),
      Attempt.countDocuments(mine),
      CodeExplanation.countDocuments(mine),
    ]);
    res.json({ user: publicUser(req.user), counts: { notes, quizzes, attempts, codeExplanations } });
  })
);

// PATCH /api/auth/me  { name }  -> change my display name
router.patch(
  "/me",
  protect,
  asyncHandler(async (req, res) => {
    const name = cleanName(req.body.name);
    if (name.length < 2 || name.length > 50)
      return res.status(400).json({ message: "Name must be 2 to 50 characters" });
    req.user.name = name;
    await req.user.save();
    res.json({ user: publicUser(req.user) });
  })
);

// PATCH /api/auth/password  { currentPassword, newPassword }
router.patch(
  "/password",
  protect,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword)
      return res.status(400).json({ message: "Enter your current password and a new password" });
    if (String(newPassword).length < 6)
      return res.status(400).json({ message: "New password must be at least 6 characters" });

    const user = await User.findById(req.user._id).select("+password");
    if (!(await user.comparePassword(currentPassword)))
      return res.status(400).json({ message: "Current password is wrong" });
    if (await user.comparePassword(newPassword))
      return res.status(400).json({ message: "New password must be different from the current one" });

    user.password = newPassword; // hashed by the pre-save hook in User.js
    await user.save();
    res.json({ message: "Password changed" });
  })
);

// DELETE /api/auth/me  { password }  -> delete my account and ALL my data
router.delete(
  "/me",
  protect,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id).select("+password");
    if (!req.body?.password || !(await user.comparePassword(req.body.password)))
      return res.status(400).json({ message: "Password is wrong" });

    const mine = { user: user._id };
    await Promise.all([
      Attempt.deleteMany(mine),
      Quiz.deleteMany(mine),
      Note.deleteMany(mine),
      CodeExplanation.deleteMany(mine),
    ]);
    await user.deleteOne();
    res.json({ message: "Account deleted" });
  })
);

export default router;
