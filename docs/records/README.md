# {{APP}}: records, what is kept as evidence

Rule: [rules.md](../rules.md) s. 6, "Documents and records". Basis: ISO 9001, clause 7.5, "Documented information"; the loop follows it and is not certified. The entries are in [register.md](register.md).

## 1. Two words

- A **document** says how something is or should be. It changes, and it has one current version. Example: a mockup that is still being drawn.
- A **record** is evidence of what was approved or found. It never changes afterwards. Example: the mockup as {{OWNER}} approved it.

An approval turns the approved version into a record. The document may go on changing; its next approved version is a new record.

**Why a link is not enough.** A page on claude.ai can be published again at the same address. A thread cannot read the older version back. So the link shows what the page is now, not what was approved.

## 2. The rule

1. **Every version that {{OWNER}} approved has a row in the register, or is a dated file in a folder that is its own register** (section 3).
2. **In the same commit.** The thread that writes the approval down stores the version and adds the row in that commit, before anybody changes the page.
3. **The bytes are fixed.** A file in git is named by its commit and is not copied. A page or a document that lives outside git is copied to `pages/<id>/` or `documents/<id>/`, unchanged, with its checksums.
4. **A record is never edited or renamed.** A correction is a new record. The old row changes in one cell: its state becomes "Replaced by" with the new id. Section 6 has the one exception.
5. **Nothing is deleted.** Old records go to the archive (section 5). This rule covers how the app was designed and run. It does not touch the deletion of the app's own data (rules s. 2).
6. **No guess.** When nobody can find the approval, the row says "approval not found".
7. **States:** `Approved`; `Replaced by <id>`; `Kept, not approved`, for a page that led to a decision; `Archived in <zip>`; `Cleaned` (section 6).

## 3. The document types

| Type | Where | Document or record | Approved by |
|---|---|---|---|
| Rules and method | `docs/rules.md`, the method files | Document; each version is a commit | {{OWNER}} for own decisions; the coordinator for working rules (rules s. 3) |
| Requirements, norms | `docs/requirements/` | Document; a decision record fixes each approval | {{OWNER}} |
| Architecture | `docs/architecture/` | Document; each approved version is a record in the register | {{OWNER}} |
| Specifications | `docs/specs/` | Document; each approved version is a record in the register | {{OWNER}} |
| Screens and flows | Pages on claude.ai; `docs/architecture/design/` | Document until the approval; the approved page is a record in the register | {{OWNER}} |
| Decisions | `docs/decisions/` | Record; the folder is its register. The provisional register in it is a document | {{OWNER}}; working rules by the coordinator |
| Risks and threats | `docs/risk/` | Document; each version is a commit | As rules s. 17 says |
| Test methods | `docs/verification/` | Document; the line in the run log is the record of the approval | A separate reviewer |
| Operating instructions | `docs/operations/` | Document; as above | A separate reviewer |
| Lessons | `docs/improvement/lessons/` | Record; the folder is its register | A separate reviewer |
| Test results | Checks on GitHub; the trace matrix | Record; a machine writes it | Nobody |
| Validation records, handoffs | `docs/validation/`, `docs/handoffs/` | Record; the folder is its register | Nobody; {{OWNER}} reads the validation verdict |
| Reviews | `docs/reviews/` | Record; the folder is its register | Nobody; the reviewer signs |
| Findings, checks, cloud changes | GitHub issues | Record once closed | As rules s. 8 says |

- **A separate reviewer** is a thread that did not write the text. For these types the weekly run is that reviewer (step R-REC). When the text was written on the same model, its line in the run log says so. {{OWNER}} hears of them only when something in them is Critical.
- **A new type** gets a row here before its first file.

## 4. How to add a record

1. **The id** is the approval date and a short name, such as `2026-01-15-sign-up-form`. No running number: two threads would take the same one.
2. **A file in git.** Write the row with the commit that holds the approved text. When the approval and the text go into one commit, write "this commit".
3. **A page or a document outside git.** Save the approved version's files unchanged in the folder. Run `find . -type f ! -name SHA256SUMS -exec sha256sum {} + > SHA256SUMS` there. Add the files with `git add -f`, because `.gitignore` may name one of them. The first cell of the row links the folder: `` [`<id>`](pages/<id>/) ``.
4. **Before it goes in,** the thread checks that it holds no secret, no real personal data and no file that must stay out of git. If it does, it is not stored. The row says so, and where the version lies.
5. **A page that changed after the approval** needs a new word, or the row says that it changed.

`checks/records.test.mjs` (NF-OPS27) compares every stored file with its checksum, and every folder with its row. A file that was changed together with its checksum passes the test; the weekly run reads the git history for that (R-REC). The test runs in `npm run check` and in the nightly test.

## 5. The archive

- **When.** 12 months after a record was replaced or its design was retired. Within a year people still compare the old with the new. The quarterly management review lists what is due.
- **Where.** {{OWNER}} chooses before the first record is due. Proposal: a private storage bucket of its own, in the region of the app's data, with a lock against overwriting and deleting. A release on GitHub needs no new store, but a deleted repository takes it along.
- **How.** One zip per quarter: the folders, their rows, their checksums, and the files that rows name by commit. It is scanned for secrets and personal data before the upload, because a lock makes a later repair harder.
- **Out of the current tree.** The zip is read back from the archive and its checksums are compared. Only then does a documents commit take the folder out. The row stays, with the state `Archived in <zip>`, the zip's checksum, and the last commit that holds the folder. The zip and the git history keep the files.

## 6. The one exception: a secret or personal data in a record

1. **Make a secret useless first.** It is changed at once (rules s. 2).
2. **Ask {{OWNER}}** for this one removal. Without that word nothing is removed.
3. **A clean copy takes its place,** with a new checksum and the state `Cleaned`. The row says what was removed, when, why and by whose word. It never repeats the text.
4. **The git history still holds the old file.** For a changed secret that is harmless. For personal data the history must be rewritten. That is a step of its own with its own word from {{OWNER}}, because it changes the commit ids that other rows name.
5. **In the archive,** a clean zip is stored and read back first. Then the lock of the old zip alone is lifted, and that zip is deleted.
