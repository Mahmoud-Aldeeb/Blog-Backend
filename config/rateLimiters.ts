import rateLimit from "express-rate-limit";

const WINDOW_MS = 15 * 60 * 1000;

/** Generous global budget: this only slows a flood down. */
export const apiLimiter = rateLimit({
  windowMs: WINDOW_MS,
  max: 1000,
  message: { error: "Too many requests, please try again later." },
});

/**
 * Sign-in and password reset get their own, much tighter budget. The global
 * limiter is deliberately loose, so guessing passwords there would only be
 * slowed down, not stopped.
 */
/**
 * Subscribing sends an email, so it gets a tight budget of its own: enough for
 * a real person who mistyped their address, not enough to mail a stranger.
 */
export const subscribeLimiter = rateLimit({
  windowMs: WINDOW_MS,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts. Try again in 15 minutes." },
});

export const authLimiter = rateLimit({
  windowMs: WINDOW_MS,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts. Try again in 15 minutes." },
});
