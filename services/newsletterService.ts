import { ApiError, errorMessage } from "../domain/errors";
import { frontendUrl } from "../config/env";
import * as subscriberRepository from "../repositories/subscriberRepository";
import sendEmail from "../utils/sendEmail";
import { buildConfirmLink, confirmationEmail } from "../utils/emails";
import { randomToken } from "../utils/randomToken";
import { validate } from "../validation/validate";
import { emailSchema } from "../validation/schemas";

/** A confirmation link that sits unanswered this long has to be asked for again. */
const CONFIRM_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Asking twice in a row must not turn into a stream of emails. */
const RESEND_PAUSE_MS = 5 * 60 * 1000;

/**
 * The same answer whether the address is new, waiting, or already on the list.
 * That keeps the form from telling anyone who is subscribed.
 */
const CHECK_INBOX = {
  message: "Check your inbox. If that address can be subscribed, a confirmation link is on its way.",
};

const normalize = (email: string) => email.trim().toLowerCase();

const sendConfirmation = async (email: string, token: string) => {
  const { subject, html } = confirmationEmail(buildConfirmLink(token));
  try {
    await sendEmail(email, subject, html);
  } catch (error) {
    // The row stays pending, so asking again sends a fresh link.
    console.error("Could not send the confirmation email:", errorMessage(error));
  }
};

const issueConfirmation = async (email: string) => {
  const token = randomToken();
  const existing = await subscriberRepository.findByEmail(email);
  const fields = {
    confirmToken: token,
    confirmSentAt: new Date(),
    status: "pending" as const,
  };
  if (existing) await subscriberRepository.update(existing._id, fields);
  else {
    await subscriberRepository.create({
      email,
      unsubscribeToken: randomToken(),
      ...fields,
    });
  }
  await sendConfirmation(email, token);
};

export const subscribe = async (body: unknown) => {
  const input = validate<{ email: string }>(emailSchema.validate(body));
  const email = normalize(input.email);

  const existing = await subscriberRepository.findByEmail(email);

  if (existing?.status === "confirmed") return CHECK_INBOX;

  // A link that is still fresh is not sent again; asking again later is fine.
  const sentAt = existing?.confirmSentAt ? new Date(existing.confirmSentAt).getTime() : 0;
  if (existing?.status === "pending" && Date.now() - sentAt < RESEND_PAUSE_MS) {
    return CHECK_INBOX;
  }

  await issueConfirmation(email);
  return CHECK_INBOX;
};

export const confirm = async (token: string) => {
  const row = await subscriberRepository.findByConfirmToken(token);
  if (!row) {
    throw ApiError.badRequest("This confirmation link is not valid any more.");
  }
  const sentAt = row.confirmSentAt ? new Date(row.confirmSentAt).getTime() : 0;
  if (!sentAt || Date.now() - sentAt > CONFIRM_WINDOW_MS) {
    throw ApiError.badRequest("This confirmation link has expired. Subscribe again for a new one.");
  }

  await subscriberRepository.update(row._id, {
    status: "confirmed",
    confirmedAt: new Date(),
    confirmToken: null,
    unsubscribedAt: null,
  });
  return { email: row.email, status: "confirmed" as const };
};

/**
 * What the link in an email points at, without changing anything. A mail
 * scanner or a link preview opens that link the moment the message arrives, so
 * a bare GET has to stay a read: it says whether the link is good, and never
 * whose address it belongs to.
 */
export const unsubscribeStatus = async (token: string) => {
  const row = await subscriberRepository.findByUnsubscribeToken(token);
  if (!row) return { status: "unknown" as const };
  if (row.status === "unsubscribed") return { status: "unsubscribed" as const };
  return { status: "confirm" as const };
};

/**
 * The confirm button: this address leaves the list. Works from any message
 * ever sent, and answering twice changes nothing. The answer carries no
 * address, so a forwarded link cannot be used to read one.
 */
export const unsubscribe = async (token: string) => {
  const row = await subscriberRepository.findByUnsubscribeToken(token);
  if (!row) return { status: "unknown" as const };

  if (row.status !== "unsubscribed") {
    await subscriberRepository.update(row._id, {
      status: "unsubscribed",
      unsubscribedAt: new Date(),
      confirmToken: null,
    });
  }
  return { status: "unsubscribed" as const };
};

export const list = async (page: number) => {
  const [rows, counts] = await Promise.all([
    subscriberRepository.findPage((page - 1) * subscriberRepository.PER_PAGE, subscriberRepository.PER_PAGE),
    subscriberRepository.countByStatus(),
  ]);
  const total = counts.pending + counts.confirmed + counts.unsubscribed;
  return {
    page,
    total,
    hasMore: page * subscriberRepository.PER_PAGE < total,
    counts,
    subscribers: rows,
  };
};

const SUBSCRIBER_STATES = ["pending", "confirmed", "unsubscribed"] as const;
type SubscriberState = (typeof SUBSCRIBER_STATES)[number];

/** Admin: move one address between waiting, confirmed and gone. */
export const setSubscriberStatus = async (id: string, status: unknown) => {
  const next = String(status ?? "").trim() as SubscriberState;
  if (!SUBSCRIBER_STATES.includes(next)) throw ApiError.badRequest("Unknown subscriber state");

  const fields: Record<string, unknown> = { status: next };
  if (next === "confirmed") {
    fields.confirmedAt = new Date();
    fields.unsubscribedAt = null;
    fields.confirmToken = null;
  }
  if (next === "unsubscribed") fields.unsubscribedAt = new Date();
  if (next === "pending") {
    fields.confirmedAt = null;
    fields.unsubscribedAt = null;
  }

  const row = await subscriberRepository.update(id, fields);
  if (!row) throw ApiError.notFound("Subscriber not found");
  return {
    id,
    email: row.email,
    status: row.status,
    confirmedAt: row.confirmedAt ?? null,
    unsubscribedAt: row.unsubscribedAt ?? null,
  };
};

/** Admin: take one address off the list for good. */
export const removeSubscriber = async (id: string) => {
  const row = await subscriberRepository.removeById(id);
  if (!row) throw ApiError.notFound("Subscriber not found");
  return { removed: true as const, id, email: row.email };
};

/** The addresses a send goes to, and the site they came from. */
export const audience = async () => ({
  emails: await subscriberRepository.confirmedEmails(),
  site: frontendUrl(),
});
