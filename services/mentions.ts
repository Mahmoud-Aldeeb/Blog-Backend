import type { Types } from "mongoose";
import * as userRepository from "../repositories/userRepository";

/** The characters a name is made of: a match has to end where the word ends. */
const NAME_CHAR = /[A-Za-z0-9_.-]/;
/** Usernames may be 100 characters long (see the Joi schemas). */
const MAX_NAME_LENGTH = 100;

/** The first word after each @ in the text, ignoring an @ inside a word. */
const mentionPrefixes = (text: string): string[] => {
  const prefixes = new Set<string>();
  for (let at = text.indexOf("@"); at !== -1; at = text.indexOf("@", at + 1)) {
    // "someone@example.com" is an address, not a mention.
    if (at > 0 && NAME_CHAR.test(text[at - 1])) continue;
    const word = /^[A-Za-z0-9_.-]{2,}/.exec(text.slice(at + 1))?.[0];
    if (word) prefixes.add(word.toLowerCase());
  }
  return [...prefixes];
};

export type MentionedUser = {
  _id: Types.ObjectId;
  username: string;
  email: string;
  notificationEmails?: boolean;
  emailUnsubToken?: string | null;
};

/**
 * The people a comment mentions, each once. A mention is the longest real
 * username the text spells out after the @: "@Mahmoud Aldeeb" is one person
 * even when somebody else is called "Mahmoud", and a half-typed name that is
 * only the start of a longer one mentions nobody.
 */
export const resolveMentions = async (text: string): Promise<MentionedUser[]> => {
  const prefixes = mentionPrefixes(text);
  if (!prefixes.length) return [];
  const candidates = await userRepository.findByUsernamePrefixes(prefixes);
  if (!candidates.length) return [];

  const people = new Map<string, MentionedUser>();
  for (let at = text.indexOf("@"); at !== -1; at = text.indexOf("@", at + 1)) {
    if (at > 0 && NAME_CHAR.test(text[at - 1])) continue;
    const written = text.slice(at + 1, at + 1 + MAX_NAME_LENGTH).toLowerCase();
    let match: MentionedUser | undefined;
    for (const person of candidates) {
      const name = person.username.toLowerCase();
      if (!written.startsWith(name)) continue;
      // The name has to end the word: "@Mahmoud Aldeebi" is not Mahmoud Aldeeb.
      if (written.length > name.length && NAME_CHAR.test(written[name.length])) continue;
      if (!match || name.length > match.username.length) match = person;
    }
    if (match) people.set(match._id.toString(), match);
  }
  return [...people.values()];
};
