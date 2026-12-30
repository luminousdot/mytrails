// What messages and reactions look like on screen. Pure: no database, no React.

export type Side = "runner" | "coach";
export type Message = {
  id: string;
  /** Its place in the order of all messages. 0 for a made-up one. */
  seq: number;
  from: Side;
  day: string;
  /** "14:05", in Belgrade. None on a made-up message. */
  time?: string;
  text: string;
  /** The name of the run it is about. */
  run?: string;
};
export type Conversation = { messages: Message[]; /** There are older ones. */ more: boolean; /** False once coaching has ended. */ open: boolean; /** The coach's name. */ coach: string };
export type Comment = { id: string; from: Side; name: string; text: string };
export type RunTalk = { comments: Comment[]; counts: Record<string, number>; mine: string[] };
/** By run id. A run without any isn't there. */
export type Talk = Record<string, RunTalk>;
export type Unread = { /** From the runner's own coach. */ mine: number; /** From each of a coach's runners. */ runners: Record<string, number> };

export const MAX_MESSAGE = 2000;
export const REACTIONS = ["👍", "👏", "💪", "🔥", "❤️"];

/** The text as it will be stored, or null when there is nothing to send or too much. */
export function cleanText(x: unknown): string | null {
  const text = typeof x === "string" ? x.replace(/\u0000/g, "").trim() : "";
  // Counted as Postgres does: an emoji is one.
  return text && [...text].length <= MAX_MESSAGE ? text : null;
}
