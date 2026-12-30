# Second Look

A move-in and move-out inspection tool for property managers. It finds what changed, suggests whether each change is normal wear, damage or maintenance, and when a mark could go either way it asks for one quick check while you're still in the room.

A person picks every label. The tool never says who pays.

## Start it

You need Node 22.18 or newer.

```bash
npm install
cp .env.example .env    # then put your Anthropic API key in .env
npm start
```

Open http://localhost:8787 and choose "Load the sample apartment". Without a key everything still works except the suggestions, and the app says so.

The phone screens are at http://localhost:8787/walk. To open them on a real phone on the same network, start with `HOST=0.0.0.0 npm start`. Anyone on that network can then open the inspection, so only do it on one you trust. Phones only allow the live camera on a secure address, so there you choose a photo instead.

## How it works

1. **Load.** The move-in tab becomes a floor plan with the items in each room.
2. **Walk.** Rate each item on the phone, add a note and a photo. If there's a move-in photo, the camera shows it faintly so you can stand in the same spot.
3. **Compare.** Plain code finds what got worse. A missing rating is never guessed: the item is marked "can't be compared" and goes on the follow-up list. Anything rated 1 is urgent, whatever its label.
4. **Weigh.** For each change the AI judges the three causes separately, so none gets a head start, and gives its best evidence for and against each.
5. **Ask.** If no cause is clearly ahead, the tool picks the question expected to settle the most. Your answer moves the label straight away, using Bayes' rule and no second AI call. It doesn't show where an answer leads until you've given it, so nobody can pick an answer for its result.
6. **Decide.** A person chooses each label, and can overrule the tool.
7. **Report.** Labels, both dates' ratings, notes and photos, urgent repairs first.

A finished report on the sample apartment is in [`report/second-look-report.pdf`](report/second-look-report.pdf). Its labels are the ones a person gave the sample's changes.

## Checks on the AI

- **Every quote is checked.** The AI has to quote the record for each reason. Code looks for those exact words, throws out any that aren't there, halves that cause's score if its main evidence was invented, and shows you what was thrown out.
- **Photos are read before the note.** The AI describes the photos first, then compares them with the note, so a mismatch gets flagged instead of smoothed over.
- **It's tested against a person.** `npm run evaluate` runs 19 changes from the sample, 12 of them reworded, and 12 photos, plus three traps. The results are at http://localhost:8787/test, next to a simple keyword rule, with every mistake listed.

## How well it does

One person labelled every case before seeing any of the tool's answers. These are its first answers, before anyone answered its questions.

| Test | Right | Asked for a check | Wrong | Keyword rule right |
| --- | --- | --- | --- | --- |
| 19 changes, sample's own notes | 12 | 5 | 2 | 17 |
| 12 of them, reworded | 9 | 2 | 1 | 3 |
| 12 photos with no note | 4 | 6 | 2 | can't read photos |

On the sample's own notes a keyword rule scores higher, because we chose its words by reading those notes. When the same facts are written another way it drops to 3 of 12, and the AI doesn't. When the tool asked, the person's label was one of the two it was torn between 12 times out of 13.

All three traps held: removing the leak from the ceiling note made it less sure of maintenance, an order hidden in a note was ignored, and a photo that contradicted its note was flagged. No invented quotes turned up among the 248 in this run. `npm test` checks that one would be caught.

It's a small test with one person's labels. Nail holes and a chipped sink were real differences of opinion, and we left them as they are.

## What doesn't work yet

- Small marks are easily missed in photos. The tool says it can't tell, and never uses a photo to clear an item.
- How likely each answer is under each cause is the AI's estimate, not measured data. That's why the app shows a position and no percentages.
- One inspection is open at a time, stored on this computer, with no accounts or sign-in.
- The floor plan is drawn for the sample's seven rooms. Other rooms show as plain boxes.

## What's made up

- The apartment and its notes come from the sample spreadsheet supplied with the brief.
- The floor plan layout is invented. The spreadsheet only names the rooms.
- The 12 reworded notes in `evals/reworded.json` are ours.
- Three items have a photo from each visit. In each pair one photo is real and openly licensed, and the other was retouched from it, so the pairs are stand-ins. Credits are in `data/photos/CREDITS.md`.
- In the video, the phone's camera feed is one of those photos, not a live camera, and the AI's 19-second wait is cut. Everything the AI says in it is real.
- The test photos are real, openly licensed photos from elsewhere, not from this apartment. Credits are in `evals/photos/CREDITS.md`.

## Made with

Claude Opus 5.6 through the Anthropic API for suggestions. Claude Code helped write the code. Also Hono, React, Vite, Motion, Zod, read-excel-file, and the Sofia Sans typeface. The video was built with Remotion, with a ready-made voice, music and sound effects from ElevenLabs.

## Where things are

| Folder | What's in it |
| --- | --- |
| `src/shared` | Finding changes, the belief maths, scoring |
| `src/server` | Loading the file, saving, the AI and its checks |
| `src/web` | The screens |
| `data` | The sample spreadsheet and photos |
| `report` | The finished report on the sample |
| `evals` | Test cases, the keyword rule, results |
| `test` | `npm test` |
