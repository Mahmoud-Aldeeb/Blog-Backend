// Not Found Middleware
const notFound = (req, res, next) => {
  const error = new Error(`Not Found - ${req.originalUrl}`);
  res.status(404);
  next(error);
};

// Error Handler Middleware
// Always answer with JSON that carries a message the client can show, so an
// upload that fails never reaches the user as a silent no-op.
const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  const isTooLarge =
    err.type === "entity.too.large" || err.status === 413 || err.statusCode === 413;

  const statusCode = isTooLarge
    ? 413
    : res.statusCode && res.statusCode !== 200
      ? res.statusCode
      : 500;

  res.status(statusCode).json({
    message: isTooLarge
      ? "That photo is too large. Please choose one under 4 MB."
      : err.message || "Something went wrong on the server.",
    stack: process.env.NODE_ENV === "production" ? null : err.stack,
  });
};

module.exports = { notFound, errorHandler };
