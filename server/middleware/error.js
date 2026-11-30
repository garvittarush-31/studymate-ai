// Wraps async route handlers so thrown errors reach the error handler
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  console.error("Error:", err.message);
  let status = err.status || 500;
  let message = err.message || "Something went wrong";

  if (err.name === "ValidationError") status = 400;
  if (err.name === "CastError") { status = 400; message = "Invalid id"; }
  if (err.code === 11000) { status = 400; message = "Email is already registered"; }
  if (err.code === "LIMIT_FILE_SIZE") { status = 400; message = "File too large (max 50 MB)"; }
  if (message === "Only PDF files are allowed") status = 400;

  res.status(status).json({ message });
}
