import { frontendUrl } from "../config/env";

const verificationTemplate = (link: string): string => `
    <div>
      <p>Click on the link below to verify your email</p>
      <a href="${link}">Verify</a>
    </div>`;

const resetTemplate = (link: string): string =>
  `<a href="${link}">Click here to reset your password</a>`;

export const buildVerificationLink = (userId: string, token: string): string =>
  `${frontendUrl()}/users/${userId}/verify/${token}`;

export const buildResetLink = (userId: string, token: string): string =>
  `${frontendUrl()}/reset-password/${userId}/${token}`;

export const verificationEmail = (link: string): { subject: string; html: string } => ({
  subject: "Verify Your Email",
  html: verificationTemplate(link),
});

export const resetPasswordEmail = (link: string): { subject: string; html: string } => ({
  subject: "Reset Password",
  html: resetTemplate(link),
});

/** The footer line every newsletter message carries until there is a domain. */
export const NEWSLETTER_FOOTER = "Blog - Cairo, Egypt";

export const buildConfirmLink = (token: string): string =>
  `${frontendUrl()}/newsletter/confirm/${token}`;

export const buildUnsubscribeLink = (token: string): string =>
  `${frontendUrl()}/newsletter/unsubscribe/${token}`;

export const confirmationEmail = (link: string): { subject: string; html: string } => ({
  subject: "Confirm your subscription to Blog",
  html: `
    <div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#1b1b1b">
      <p>One tap and you are on the list for new posts from Blog.</p>
      <p><a href="${link}" style="display:inline-block;padding:10px 18px;border-radius:999px;background:#0E5C4A;color:#fff;text-decoration:none">Confirm my subscription</a></p>
      <p style="color:#5b5b5b;font-size:13px">If you did not ask for this, ignore this email and nothing will happen.</p>
      <p style="color:#5b5b5b;font-size:12px;margin-top:24px">${NEWSLETTER_FOOTER}</p>
    </div>`,
});
