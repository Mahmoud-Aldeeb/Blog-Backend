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
