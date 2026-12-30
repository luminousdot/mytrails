# Messages: plan

**Goal:** a coach and a runner write to each other, and comment on and react to finished runs. Part 2 of the [spec](../specs/2026-12-30-finished-runs-and-messages-design.md). Built inline on `feat/messages`.

**Shape:** one conversation is a coach and runner pair. A comment on a run is a message with `run_id`, so it shows in both places from one row. The browser makes each message's id, so sending again after a dropped connection can't post it twice.

## Decisions made while planning

- Removing a report keeps the messages about it, without the run's name. Its reactions go with it.
- An open, visible conversation counts as reading: it clears the unread mark, and no email is sent to someone who had it open in the last 2 minutes.
- The email switch is on the Messages page for both sides, not in Settings, because a coach has no Settings page.
- Demo runners keep the made-up conversation. The server refuses real messages to them.
- After coaching ends the runner reads the last coach's conversation. Older ones are in the download.

## Tasks

- [x] 1. `db/coaching/006_messages.sql`; `src/lib/coaching/messages.ts` (`sendMessage`, `conversation`, `newer`, `unread`, `runTalk`, `react`, `claimMail`, `setMail`); export and delete in `plan.ts`. Tests in `tests/coaching-messages.test.mjs`.
- [x] 2. Routes: `me/messages`, `athletes/[id]/messages`, `runs/[run]/reactions`, `unread`, `mail`; the email.
- [x] 3. The conversation, with polling, failed sends and earlier messages.
- [x] 4. Comments and reactions in both feeds.
- [x] 5. Unread marks: menu, phone bar, runner list, coach's Home.
- [x] 6. Words, Privacy texts, privacy draft, checks.

## Most likely to bite

1. Another coach's or runner's conversation or run: never read, written or counted.
2. Coaching ends while a conversation is open: the coach is refused at once, the runner's field goes away.
3. A send whose answer is lost: sending again stores one message.
4. Two messages at once: one email.
5. Deleting coaching data removes messages, read marks and reactions.

The live database needs `006_messages.sql` before this is merged.
