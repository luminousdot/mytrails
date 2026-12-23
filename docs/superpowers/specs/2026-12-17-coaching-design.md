# Coaching

Date: 17 Dec 2026 · Branch: `feat/coaching` · Status: approved by Vlada, 17 Dec 2026

Marked **(call)** = a decision made while writing this, not something Vlada or Željko said. Change any of them.

## Why

Željko coaches about 30 athletes, Vlada among them, in Final Surge. It works, but it feels old, its chat is poor, and he can't see an athlete's progress across months without opening every run. The newer tools solve that but cost a lot at his size: augo would be $360 a month for 30 athletes, against $39 for Final Surge.

Vlada is a product designer and Željko is a coach, so they want to build their own service: the signed-in side of mytrail.run, for trail, mountain and skyrace running. The site helps a runner find a race. Coaching gets them ready for it.

What they told us:

- Željko plans a week or a day ahead, depending on how the last run went.
- He drags saved workouts from his library into an athlete's calendar, then adjusts them.
- Workouts sync to Garmin, and the watch guides the run.
- He looks at pace, heart rate, elevation and effort (RPE).
- What impressed him in a newer app: he typed a workout in chat and it landed in his library, complete and ready to plan.
- What he misses in Final Surge: analysing many workouts together.
- In that same chat he then asked for "a complete plan based on my philosophy let's say for an ultra".

How he coaches trail, in short (from his messages):

- Uphill sessions are **always** set by RPE, with progressions across the intervals or depending on the target race.
- A mountain long run starts with the first part, or the first two thirds, at RPE 4–5. Then it becomes a progression, a fartlek or downhill work.
- There is no single progress number. It depends on the athlete: RPE for some, pace for others (mostly on asphalt), heart rate for those with an accurate sensor.
- After a run he compares it with what he set, picks out the parts that interest him, checks how even the effort was across intervals, uphill or flat, and asks what happened where.
- He values Final Surge for being simple and practical.

## Goals

1. Željko can plan, follow and adjust an athlete's training without opening Final Surge.
2. A typed sentence, in Serbian or English, becomes a complete workout he can check and save.
3. The planned workout reaches the athlete's Garmin watch.
4. After a run, effort and feeling take the athlete under 20 seconds to give.
5. "How have the last few months gone?" is answered on one screen.
6. Climb and descent are shown wherever distance is shown.

## Non-goals for version one

- Teams, several coaches per athlete, group chats
- A general AI assistant, or AI reading athlete data
- Generating a whole plan (see *Right after version one*)
- Sleep, HRV and recovery data
- Cycling, swimming and triathlon
- Watches other than Garmin (others can upload files)
- Native iPhone or Android apps
- Payments, public coach profiles, a plan marketplace
- Strength sessions on the calendar. Link to `/tools/leg-strength` instead; that tool stays as it is.
- Later (Vlada, 18 Dec): sign-up and sign-in offer "For coaches" (`/coach`) and "For athletes" (`/athlete`); an athlete without a coach plans their own training (proposed: the coach's calendar and library pointed at themselves, no drafts); the runner's pages move to `/athlete`; the superadmin menu switches between the coach and athlete views.

## Anti-goals

- Željko needs Final Surge or a spreadsheet open next to it.
- Feedback feels like homework.
- The app changes a plan by itself. Željko always decides.
- It becomes a cheaper copy of augo with nothing for trail runners.

## Approaches

| | What | Trade-off |
|---|---|---|
| **A (picked)** | Signed-in area inside the mytrail.run codebase, phone first | Reuses accounts, races, database, Once UI and translations. A bad release can affect the public site, and notifications are weaker on iPhone. |
| B | Separate web app at `app.getmytrail.run` | Can't break the site, but accounts, races and design must be shared or built twice. |
| C | Web for the coach, native iPhone app for athletes | Best athlete experience, but leaves out Android, needs two codebases and App Store review. |

Vlada picked A on 17 Dec.

**Address:** `getmytrail.run/coach`. Vlada suggested this or `coach.getmytrail.run`. The path is the simpler start: sign-in, languages and links work as they do today. (call) The subdomain would need sign-in cookies shared across addresses and language routing that knows about the second address. Everything, athlete screens included, sits under `/coach`, so it can move to the subdomain later with redirects.

## People and access

- **Coach:** given by the superadmin in version one. No public coach sign-up. (call) An address listed in `COACH_EMAILS` becomes a coach at its first sign-in (Vlada, 23 Dec).
- **Athlete:** joins through a personal invite link from the coach, signs in with an email code or Google, and sees what the coach will be able to see before accepting.
- Runners who signed in with Strava have no real email on their account, so they can't get notifications. They accept the invite with an email code, which may create a second account. Joining the two accounts is not in version one. (call)
- One active coach per athlete. (call)
- Either side can end the coaching. The coach then loses access at once; the athlete keeps their own data.
- Adults only in version one, confirmed when accepting. (call)
- Joining asks for name, target race, weekly hours, running days and injuries. No birth date, gender, phone or country. Only the name is required. (call)
- Coaching needs the consent to share health data, so withdrawing it ends the coaching. (call)
- An invite works once. The coach sees the link only when making it, because we store a scrambled copy. (call)

Every read and write checks on the server that the user is that athlete or their active coach. Superadmins get no special access to training data. (call)

## Screens

Names are working titles. Every screen works on a phone and a desktop, in light and dark, in Serbian and English.

### Coach

**Today** (`/coach`, for a coach): athletes who need attention, each with the reason and a link to the run.

```
Danas                                   30 sportista
----------------------------------------------------
Ana M.     Napor 8, planirano 5         Jutros
Marko P.   Bol: levo koleno             Juče
Vlada D.   Nema plana posle petka
----------------------------------------------------
26 bez novosti
```

Reasons, as fixed rules rather than AI: (call)

1. Pain reported
2. Effort at least 2 above the target
3. Unread message from the athlete. Asking to move a workout is a message, not a separate feature. (call)
4. Planned workout not done by the next morning
5. Nothing published for the next 2 days, and not marked as rest. The reason says so when a draft is waiting.

Željko can dismiss an item. It returns only if something new happens.

**Athlete** (`/coach/athletes/[id]`): calendar, progress, conversation and private notes.

- Weeks start on Monday, with planned and completed totals: time, distance, climb, descent.
- A day is a workout, rest, or not planned, and the three look different. Clicking a day offers Workout, Rest, Note and Race, as in augo (Vlada, 18 Dec).
- A note has a title and text, and is either shared with the athlete or "only me". A private note never reaches the athlete, even when its week is published.
- Workouts are dragged from the library. On a phone, and for keyboard users, the same thing works by choosing a workout and then a day.
- A placed workout is a **draft** until the coach publishes it, one workout or a whole week at a time. Athletes don't see drafts, and drafts don't go to Garmin. Changes to a published workout go out when the coach saves them. A whole week or a single day can be published. (call)
- Placing a workout makes a copy. Adjusting it never changes the library, unless the coach chooses "Save and add to library", which adds a new library workout.
- The athlete or coach adds races from mytrail.run, or by hand with a name, date, distance and climb, any number of them, each with an optional note (target, start time). One is the main race. Races show on the calendar, and the main one comes with the season phases the site already calculates (`seasonBlocks`). The phases are a guide, not a generated plan.

**Library** (`/coach/library`): saved workouts with search, tags and when each was last used, and the box for typing a new one.

### Athlete

Opening `/coach` as an athlete goes to Training. Signed in without a coach, it explains the pilot and that an invite is needed. Signed out, it goes to sign-in and back.

**Training** (`/coach/training`): today's workout first, then the week. Each workout shows whether it has reached the watch.

**Run** (`/coach/training/[id]`): planned against completed, elevation profile, splits, feedback and the conversation about that run. The coach can select any part of the run on the chart, see its numbers, and start a comment tied to that part. Intervals show how even they were; uphill ones compare climb rate and heart rate instead of pace. (call)

**Settings** (`/coach/settings`): its own menu, one topic per screen, as in augo (Vlada, 17 Dec). Account, zones, watch and files, emails, privacy. Privacy holds what the coach can see, ending the coaching, download and delete. Each topic appears when the step that needs it is built.

### Progress (coach and athlete see the same)

- Period: 4 weeks, 3 months, 6 months, 12 months
- Per week: time, distance, climb, descent
- Effort per week: RPE × minutes, plus average RPE
- Pace against heart rate on easy, mostly flat runs only, because hills make raw pace misleading (call)
- Planned against completed
- The coach chooses which measures to show for each athlete: RPE, pace or heart rate. No overall score.
- The same or similar workouts side by side, interval by interval
- A missing value is shown as missing, never as zero

## Typing a workout

> "dužina + intervali: 40 min lagano RPE 5, pa 3x5 min na 5:20-5:40 RPE 6, pauza 3 min, 5 min hlađenje"

It also has to work from a loose request. Željko's own test was: "30min run workout with 4x 20s strides with 1min rest near the end of the workout".

1. The coach types or pastes it.
2. The server sends **only the coach's text**, plus the workout being changed if there is one, to a language model, which returns data in our workout format.
3. Our code validates it and does the sums. When the coach gives a total, the model marks which steps can stretch and our code fits them. For the request above, the strides and rests take 5:20, so the easy running fills the other 24:40.
4. The workout is saved to the library straight away, marked as new, with Undo. The automatic save is part of what impressed Željko, and it only touches his own library.
5. Anything the coach didn't say is listed in one line: "No targets given, so I used RPE."
6. The coach can change it by typing ("longer strides") or in the normal builder. Earlier versions can be restored until they leave the page. (call)

Nothing typed here ever reaches an athlete by itself.

If it fails, the text stays in the box and the normal builder opens. The model is chosen during planning by testing on at least 20 of Željko's real workouts. There is a daily limit per coach to cap cost.

## Workout format

A workout has a name, type, notes, tags and an ordered list of steps or repeats (one level of repeats). A step has:

| Field | Values |
|---|---|
| Kind | warm-up, run, recovery, rest, cool-down |
| Length | time, distance, climb in metres, or "until lap button" with an **estimated** time |
| Targets | any of RPE, pace range, heart rate range. RPE can build from one value to another within a step |
| Terrain | any, flat, uphill, downhill |
| Note | free text, shown on the watch if it fits |

In Final Surge, Željko writes "~40, RPE 5" as a note on an open step, so the plan has no duration. Here the estimate is a real value, so days and weeks add up. Estimated totals carry "~".

Example, a hill session: 20 min warm-up on the flat, 6 × (150 m climb uphill at RPE 8, easy descent until lap, ~4 min), 15 min cool-down.

## Garmin

Uses the Garmin Connect Developer Program, Starter level. Its [overview](https://developer.garmin.com/gc-developer-program/overview/) lists the Activity API (with .FIT files) and the Training API, push delivery only, with no historical data and limited users. [Press reports](https://www.dcrainmaker.com/2026/10/garmin-connect-api-revamps-connect-developer.html) say it is free up to 1,000 users.

- The athlete connects Garmin and can choose to share runs, receive workouts, or both.
- Publishing a future workout, or changing or removing a published one, updates Garmin. Status is *waiting*, *sent* or *failed, try again*. "Sent" means Garmin accepted it, not that the watch has synced, and the screen says so.
- Completed activities arrive by webhook. It answers quickly, ignores duplicates, and does the processing afterwards.
- Targets Garmin doesn't support, probably RPE and climb, go into the step note. **To confirm once we have the API documentation.**
- Disconnecting stops new data at once. The athlete chooses whether to delete runs already received, within what Garmin's agreement allows.

**Until approval, or if it is refused:** athletes upload .FIT files for completed runs. Workouts don't reach the watch, so nobody leaves Final Surge yet. Intervals.icu may work as a bridge; whether it can pass our workouts to Garmin is unconfirmed.

**Strava is not used for coaching.** Its [agreement](https://www.strava.com/legal/api) limits a runner's data to that runner. `/me/strava` stays separate and nothing is copied from it.

## Matching runs to the plan

- A run matches a planned run on the same local day. With several, the closest duration wins. (call)
- A second short run the same day is kept as an extra and counts in the totals.
- The athlete or coach can correct a match, and a correction is never overwritten.
- An unplanned run still appears and still asks for feedback.

## Feedback and conversation

When a run arrives, the athlete is asked for:

1. Effort, RPE 1–10
2. Feeling, 5 steps
3. Pain: no, or where and how much
4. Optional note

Runs over 90 minutes also ask about fuelling: carbs per hour, and whether the stomach caused problems. These matter more on long trail races than on the road, which is why augo's optional questions about them (what you ate before and during, total carbs, stomach) are worth more here than there. (call)

Each athlete has one conversation with the coach. Runs appear in it as cards (time, distance, pace, heart rate, climb, feedback), with "Comment" on each, and the thread can be filtered to messages or runs, as in augo. A reply can be a quick reaction (thumbs up and a few others), so the coach can acknowledge 30 athletes without typing. Text only in version one; voice notes come when Željko uses it daily and wants them. (call)

The coach's private notebook per athlete: a list with search, newest first, each note with a title and text. Calendar notes marked "only me" (step 2) are the first private notes.

A new run, message or plan change sends an email through Resend, at most one per event, and each kind can be turned off. Web push follows if email proves too slow. (call)

## Past runs

Garmin Starter has no history, so progress would start empty. Athletes can upload .FIT files, or a Garmin export .zip, in the background, with duplicates skipped. These runs never trigger feedback requests or coach alerts.

Željko's Final Surge library: no export has been confirmed. If there is none, he pastes workouts into the typing box.

## Data

New Postgres tables, all prefixed `coaching_`:

| Table | Holds |
|---|---|
| `coaches` | user, status |
| `links` | coach, athlete, status, consent time and version, assistant consent time, demo |
| `invites` | hashed token, coach, expiry (7 days), used time |
| `workouts` | library: coach, name, tags, steps (JSON) |
| `planned` | athlete, date, draft or published, workout or rest, copied steps, totals, Garmin id and status |
| `runs` | athlete, source, source id, start, time zone, totals, matched plan |
| `feedback` | run, RPE, feeling, pain, fuelling, note |
| `messages` | athlete, coach, optional run, text, read time |
| `notes` | coach, athlete, private text |
| `races` | athlete, race id or typed race details, date, note, main |
| `profiles` | athlete, name, weekly hours, running days, injuries |
| `dismissed` | coach, athlete, reason, the run or message it was about |
| `connections` | athlete, provider, encrypted tokens, permissions |
| `events` | received webhooks, for duplicates and retries |

- Second-by-second data and original files go to private Vercel Blob storage, read only through a route that checks access.
- Real tables rather than the `organizer_docs` JSON store, because progress and attention need queries across runs.
- Local development needs a `DATABASE_URL` pointing at a Neon development branch. Coaching has no file fallback. (call)
- Schema changes are numbered SQL files run by a script, not created on first request. (call)

## Privacy

Pain, heart rate and feedback about health are sensitive data.

- Separate, explicit consent to share them with the named coach, recorded with date and version. It can be withdrawn.
- Export and delete are in the athlete's settings.
- Coach notes are private from the athlete in the app. If an athlete formally requests their data, notes about them may have to be included, and Željko should know that.
- Joining also asks, separately and optionally, whether the coach may use an AI assistant (Anthropic's Claude) to review the athlete's training, feedback and notes, without the athlete's name (Vlada, 18 Dec). It can be changed in Privacy. Nothing about an athlete goes to a model before the assistant is built, and afterwards only for athletes who said yes.
- Emails say that something is new, never what it is.
- The privacy policy needs updating, and a qualified person should check it before anyone beyond Vlada joins.

## Design

- Once UI only, the mytrail.run theme, no component borders.
- Training graphs use colour for effort (Vlada, 17 Dec): blue warm-up, aqua easy, yellow steady, red hard, orange cool-down. This is an exception for training graphs only; the rest of the site keeps no red, orange or blue. Steps also differ by label, height and pattern, never only by colour.
- augo and Final Surge are references for functions, not for looks.
- The public site's menu is replaced inside these screens: the coach has two levels on the left (Vlada, 23 Dec; replaces the side menu of 17 Dec). The first is a rail that is the same everywhere: Home, Library, Assistant, invite. The second is a panel for the place you are in: the runners on Home, that runner's pages with a searchable switcher inside a runner, tags in the library. They follow Once UI's Sidebar9 and Sidebar5 blocks. On a phone the first level sits at the bottom of the screen. The athlete has the same left menu (Plan, Settings), and under Plan the same five pages a coach sees for a runner: Profile, Calendar, Activities, Goals, Messages (Vlada, 23 Dec). Their calendar is read-only and shows published items only; finished runs and messages are made up in development and empty on the live site until they can be stored. Both rails carry the public site's pages and tools as icons under a divider, never in a runner's panel; the public site itself keeps its top header.
- **Library layout, picked by Vlada 17 Dec (mockup "B: beside"):** the library list is on the left; typing, the open workout and the editor share one panel on the right, which stays in view. On phones and tablets the panel comes first, the list under it. Workouts are drawn as bars: wider is longer, higher is harder, a slope is effort that builds. The same panel is where changing a whole plan by typing will live.
- **Athlete calendar, joining and settings** follow the mockup of 17 Dec, which Vlada chose to build from. Today, Run and Progress are sketched there too, but wait for Željko's corrections.

## Build order

Each step is its own branch and pull request, and hidden behind a setting until ready.

0. **Garmin application** (Vlada). Starts now, runs alongside everything else.
1. **Library and typing a workout.** Željko tries it with his real workouts.
2. **Coach, invites, consent and calendar.**
3. **Runs by file upload, matching, feedback, conversation.**
4. **Garmin:** workouts to the watch, runs back. Needs approval.
5. **Today and Progress,** with import of past runs.

### Right after version one: plan drafts

Željko describes how he trains people once, in his own words, and edits it whenever he likes. Then he picks an athlete's target race and gets a draft plan for the weeks before it.

- It uses his text, his library, and the race's distance, climb and date from mytrail.run.
- It lands as drafts on the calendar. Nothing is published until he does it.
- It follows his library and his rules, and says where it had to guess.
- It sends no athlete health or run data to the model unless a later spec covers consent for that.

**Changing a plan by typing** belongs to the same spec. Željko, 17 Dec: what he expects to save the most time is adjusting the whole plan in words, without opening every workout to change paces or lengths. For example "make next week 20% shorter" or "her easy pace is now 5:40, update what's coming".

- The chat shows every workout it would change, before and after, and he accepts all or some.
- Published workouts that change are sent to the athlete again, and to the watch.
- Our code does the arithmetic, as it does for single workouts.

This is what impressed him in augo, so it ranks with plan drafts, not after them. He's testing augo now and will say what it lacks.

This is the strongest trail idea so far, because the race data is already ours. It comes second because it needs the library, calendar, drafts and race goals first. It gets its own spec.

Pilot: Vlada alone, then 3–5 athletes, then all 30. Free during the pilot.

## How we know it works

- Vlada trains for 4 weeks without Final Surge, and every planned workout reaches the watch.
- At least 18 of 20 of Željko's real workouts need no correction, or one small one, after typing.
- Athletes give feedback on 8 of 10 runs.
- Željko plans a week for 5 athletes at least as fast as in Final Surge.
- He answers a progress question from one screen.

Automated tests cover the workout format and totals, run matching, attention rules, duplicate webhooks, and that one athlete or coach can never read another's data.

## What augo shows

From 20 screenshots of its feature pages that Vlada sent on 17 Dec. These are marketing pages, not the product in use; Željko's own test of it will say more. Nothing here changes version one until Vlada and Željko decide.

| augo | Here | Suggestion |
|---|---|---|
| Typed workout drawn as bars with a step list | Step 1, same idea | Done |
| Planned bars behind the heart rate or pace line, feedback beside it | Run screen, planned against completed | Use it in the Run mockup (step 3) |
| Effort slider with words ("can still hold conversation") | RPE 1–10 | Add words to the scale, in Željko's terms (step 3) |
| Coach picks up to five feedback questions | Four fixed, plus fuelling on long runs | Keep fixed for the pilot, then ask Željko |
| Own zones, set from each athlete's threshold | Paces and heart rate typed as numbers | Decide before changing plans by typing: "her easy pace is now 5:40" needs each athlete's paces stored |
| "Who needs you today", private notes, chat per run, volume against earlier weeks | Today, notes, conversation, Progress | Already planned |
| Strength on the same calendar, with videos | Not in version one | First one to reconsider: ask Željko how many of his athletes get strength from him |
| Voice notes with transcript | Later | Keep for later |
| Sleep, resting heart rate, HRV, steps | Not in version one | Keep out: more sensitive data, and Željko hasn't asked for it |
| Teams, squads, group chat, other experts | Not in version one | Keep out: one coach |
| Connector for Claude and ChatGPT | Not planned | Keep out for now |

None of the 20 screenshots shows a step measured in climb, uphill or downhill terrain, or descent. Elevation appears once, as a weekly total. That fits our bet on trail, but doesn't prove it.

### The athlete's side

From 19 screenshots of Vlada's own new augo account, also 17 Dec. Sketched in the throwaway mockup; nothing decided until Vlada and Željko say so.

| augo | Here | Suggestion |
|---|---|---|
| Seven or eight sign-up steps, then an empty screen asking for a coach code | Personal invite link | Start from the link; ask name, race, hours, days and injuries; end on the plan |
| Date of birth, gender and phone required; also country and "how did you find us" | Not asked | Keep out |
| Settings with a menu, one topic per screen | Connections page | Use the structure (Vlada likes it): account, zones, watch and files, emails, privacy |
| "Performance anchors": test results the coach's zones are built from | Nothing stored | Ask Željko whether he sets zones, and from what |
| A question before connecting Garmin, with consent for augo's AI to use the data | Consent to share with the coach | Use the step, but ask about sharing runs and receiving workouts. Version one sends no watch data to a model; if plan drafts ever do, ask again first |
| Done, partially done, missed | Planned against completed | Use it; Željko sets the line for "partially" |
| Trends for feeling and for pain | Progress | Use it |

### augo in use (18 Dec)

From Vlada's tour of augo's demo athlete. Nothing here is decided beyond what Vlada approved on 18 Dec (marked).

| augo | Here | Decision |
|---|---|---|
| Day menu: workout, note, event | Workout, rest, note, race | Approved, step 2 |
| Notes with "coach and athlete" or "only me" | Same | Approved, step 2 |
| Any number of race events, each with a description | Any number, one main, each with a note | Approved, step 2 |
| Draft or scheduled per workout | Drafts until published, by week or by day | Approved, step 2 |
| Save a calendar workout to the library | "Save and add to library" | Approved, step 2 |
| Demo athlete with history, and a guided tour | A demo runner for each coach, no tour | Approved, step 2 (demo runner) |
| AI consent before sending data | Separate optional consent when joining | Approved, step 2 |
| Run page: totals, planned steps, intervals chart, stacked pace/heart rate/cadence/elevation with one hover, time in zones, feedback, comment, map | Run screen | Step 3. For trail: elevation as a full chart, climbing speed (m/h), pace adjusted for slope, and the hover also marks the map and the profile. Colours of run charts: decide then (Vlada) |
| Coach comment: text up to 5,000 or a voice note | Text first | Step 3; voice later |
| One message thread with run cards, filters, reactions | Same idea | Step 3 |
| Private notebook with search | Same | Step 3 |
| Feedback questions chosen by the coach: feel, pains, notes required; energy, RPE, fuel, stomach, recovery, performance optional | Four fixed plus fuelling | Step 3. Offer the fuel and stomach questions as standard for trail |
| Assistant review: plan against what happened, rep by rep, then feedback, then context (race in N days, earlier knee note, missing sleep data) | The assistant | Step 4. Judge climbs and descents separately; grade per interval |
| Assistant answers with run cards and charts; past conversations per athlete | Same idea | Step 4 |
| Week summary: weekly duration with a 4-week average | Progress | Step 5 |
| Coach home: athletes with unread counts, "signals" from messages, races in the next 2 weeks | Today | Step 5 |
| Zones from lactate threshold heart rate, targets as % of threshold pace | Typed numbers | After Željko says how he sets zones |
| Metric or imperial | Metric only | Keep out |
| 2-week calendar view | Month and week list | Later |
| $12 per athlete per month (about $360 for Željko's 30) | Free pilot | For pricing talks |
| Feedback widget (Featurebase) | Željko tells Vlada directly | Keep out during the pilot |

## Risks

- **The trail advantage is promising but unproven.** Željko's method (uphill by RPE, two-part mountain long runs, judging evenness on climbs) is trail-specific, but he hasn't said that current tools fail at it. augo shows elevation and supports RPE targets too. Climb-based steps, flat-only fitness trends and the race link are our bet. Test them with him in step 1.
- **Garmin** may refuse, or its Starter limits may not fit.
- **Hosting:** the Vercel plan in use is for non-commercial projects. Charging coaches means moving to Pro.
- **Dependence on one coach.** It may fit Željko and nobody else. Show it to a second trail coach before setting a price.

## Open questions

1. Who applies to Garmin: is there a registered company?
2. Who owns the service, and how would income be split?
3. Does Željko's work with Vert.run limit a competing product?
4. Which watches do the 30 athletes use?
5. Answered 17 Dec: uphill by RPE, see *Why*.
6. Answered 17 Dec: it depends on the athlete, see *Why*. He offered to show how he works in Final Surge. Do that before designing the Run and Progress screens.
7. What is his training philosophy, in his own words? Needed for plan drafts, not for version one.

Questions 1–3 need answers before anyone outside the pilot joins. Question 4 refines step 4 and doesn't block step 1.
