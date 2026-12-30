# Door of roses, the clickable trace map, is part of every project

Thread: "Build door of roses for any project". Status: asked for by the kit's owner on 2026-12-28 and 2026-12-30. It took effect with [PR 25](https://github.com/lavrenti73/loop-kit/pull/25).

## The kit owner's words

- 2026-12-28, 16:58 CET: "door of roses - should be part of any project".
- 2026-12-30, 09:07 CET: "DoR yes". Read as a yes to Door of roses.
- 2026-12-30, 09:44 CET, on the card "Merge PR 25, so Door of roses becomes part of The Loop?": "Merge it".

## Facts given before the question

- The first map was made for one project. Its gate code wrote the links as data. A separate script, which is not in that project's repository, added the pictures and the page.
- That code names one project's containers, routes and prompts, so it cannot run elsewhere.

## Decisions

1. **The kit makes the map from the project's own files,** with one command, `npm run roses`. Method: [vv-method.md](../verification/vv-method.md) s. 12.

## Choices beyond the decisions

The owner allowed the merge on the card above, which did not name these choices one by one. The owner may still correct any of them.

- **One new line, `Zooms in on:`,** in the head of a drawing names the component it opens. The first map had these places written in its code.
- **Pictures are drawn in the browser.** The first map stored one picture file per drawing, which needs a browser on the machine that builds it. The price: the page carries the drawing library and is about 3 MB. The first build loaded it from a public address. The kit's owner then saw the text of a drawing instead of the picture.
- **The page asks no other address.** It uses the reader's own fonts. Its policy refuses pictures and styles from outside, also in a drawing.
- **The matrix can show only the rows that break at one stop,** and the checks are a stop of their own.
- **The page is not stored in the repository.** It names its commit, so each build differs. The daily count publishes it as a private page, and only when something changed.
- **Gates G9 and G10 are not part of this.** The first map also showed the code behind each call of a sequence, which came from G9. The kit's map shows the code of the participants instead.
- **It reports and never blocks.** What the map cannot place is a list, not a failure.
- **Threat rows are on the map,** as NF rows of area SEC.

## Norms and risks touched

NF-OPS30 (new). NF-OPS1 (same links, no change). Threat 6: the library is a development dependency, fixed by version, and by hash in `package-lock.json`.
