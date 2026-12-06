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

export const buildEmailUnsubscribeLink = (token: string): string =>
  `${frontendUrl()}/notifications/email-unsubscribe/${token}`;

/**
 * The only mail a comment sends: someone commented on your post, or answered
 * your comment. Likes and follows never send mail.
 */
export const commentNotificationEmail = (input: {
  kind: "comment" | "reply";
  actor: string;
  postTitle: string;
  commentText: string;
  postLink: string;
  unsubscribeLink: string;
}): { subject: string; html: string } => ({
  subject:
    input.kind === "comment"
      ? `${input.actor} commented on "${input.postTitle}"`
      : `${input.actor} replied to your comment`,
  html: `
    <div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#1b1b1b">
      <p>${
        input.kind === "comment"
          ? `<strong>${input.actor}</strong> commented on your post <strong>${input.postTitle}</strong>.`
          : `<strong>${input.actor}</strong> replied to your comment on <strong>${input.postTitle}</strong>.`
      }</p>
      <blockquote style="margin:0 0 18px;padding:10px 14px;border-left:3px solid #0E5C4A;color:#3c3c3c">${input.commentText}</blockquote>
      <p><a href="${input.postLink}" style="display:inline-block;padding:10px 18px;border-radius:999px;background:#0E5C4A;color:#fff;text-decoration:none">Read it and reply</a></p>
      <p style="color:#5b5b5b;font-size:12px;margin-top:26px">
        You get this because someone commented on your writing. To stop these emails,
        <a href="${input.unsubscribeLink}" style="color:#5b5b5b">turn them off here</a>.
        Your notifications in the app stay as they are.
      </p>
      <p style="color:#5b5b5b;font-size:12px">Blog - Cairo, Egypt</p>
    </div>`,
});

/** One post, sent to the list: the opening of it, a link, and a way out. */
export const postNewsletterEmail = (input: {
  title: string;
  description: string;
  imageUrl?: string;
  postLink: string;
  unsubscribeLink: string;
}): { subject: string; html: string } => ({
  subject: input.title,
  html: `
    <div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#1b1b1b">
      <p style="font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:#5b5b5b">New post</p>
      <h1 style="font-size:22px;line-height:1.3;margin:0 0 12px">${input.title}</h1>
      ${input.imageUrl ? `<p style="margin:0 0 16px"><img src="${input.imageUrl}" alt="" style="width:100%;max-width:560px;border-radius:10px"></p>` : ""}
      <p>${input.description.slice(0, 280)}${input.description.length > 280 ? "..." : ""}</p>
      <p><a href="${input.postLink}" style="display:inline-block;padding:10px 18px;border-radius:999px;background:#0E5C4A;color:#fff;text-decoration:none">Read the post</a></p>
      <p style="color:#5b5b5b;font-size:12px;margin-top:26px">
        You get these because you confirmed a subscription.
        <a href="${input.unsubscribeLink}" style="color:#5b5b5b">Leave the list</a>.
      </p>
      <p style="color:#5b5b5b;font-size:12px">Blog - Cairo, Egypt</p>
    </div>`,
});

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
