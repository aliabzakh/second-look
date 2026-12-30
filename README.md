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

## Checks on the AI

- **Every quote is checked.** The AI has to quote the record for each reason. Code looks for those exact words, throws out any that aren't there, halves that cause's score if its main evidence was invented, and shows you what was thrown out.
- **Photos are read before the note.** The AI describes the photos first, then compares them with the note, so a mismatch gets flagged instead of smoothed over.
- **It's tested against a person.** `npm run evaluate` runs 19 changes from the sample, 12 of them reworded, and 12 photos, plus three traps. The results are at http://localhost:8787/test, next to a simple keyword rule, with every mistake listed.

## What doesn't work yet

- Small marks are easily missed in photos. The tool says it can't tell, and never uses a photo to clear an item.
- How likely each answer is under each cause is the AI's estimate, not measured data. That's why the app shows a position and no percentages.
- One inspection is open at a time, stored on this computer, with no accounts or sign-in.
- The floor plan is drawn for the sample's seven rooms. Other rooms show as plain boxes.

## What's made up

- The apartment and its notes come from the sample spreadsheet supplied with the brief.
- The floor plan layout is invented. The spreadsheet only names the rooms.
- The 12 reworded notes in `evals/reworded.json` are ours.
- The test photos are real, openly licensed photos from elsewhere, not from this apartment. Credits are in `evals/photos/CREDITS.md`.

## Made with

Claude Opus 5.6 through the Anthropic API for suggestions. Claude Code helped write the code. Also Hono, React, Vite, Motion, Zod, read-excel-file, and the Sofia Sans typeface.

## Where things are

| Folder | What's in it |
| --- | --- |
| `src/shared` | Finding changes, the belief maths, scoring |
| `src/server` | Loading the file, saving, the AI and its checks |
| `src/web` | The screens |
| `evals` | Test cases, the keyword rule, results |
| `test` | `npm test` |
