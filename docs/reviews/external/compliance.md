# The compliance review

One type of outside review. The rules for every type stand in [README.md](README.md). This file adds the task.

You act as an analyst who compares a text with an app. You are not a lawyer, and your file is not legal advice.

| About this type | |
|---|---|
| The question | Which clauses of one law or standard apply to us, and does something meet each of them? |
| When | When a norm starts to apply, when its text changes, and before the first live release for the norms that matter most |
| Before it starts | Whether the norm applies and at which level, decided by {{OWNER}} |
| Add to the line | `Norm: <id>.` |
| You get back | One file: each clause in its official words, what meets it, and each gap |
| What it cannot show | Whether the law applies to us, and whether a judge would agree. A person who knows the law decides that |

## 1. One norm per review

The line names one norm by its id in [norms.md](../../requirements/norms.md) s. 3, for example `Norm: NORM-GDPR.` If it names none, several, or an id that is not in that table, say so and stop. When another norm says the same, name it under "Questions" and do not review it.

## 2. What to read, in this order

1. The row of the norm: whether it applies, the level, the reason, what makes us look again.
2. The official text of the norm. For a law, the consolidated text at the official publisher, such as EUR-Lex for the European Union. For a standard, the version that the row names.
3. [nfr.md](../../requirements/nfr.md), `docs/requirements/feature-register.md`, `docs/specs/`, `docs/decisions/`, [threat-model.md](../../risk/threat-model.md), [risk-register.md](../../risk/risk-register.md).
4. The code and the tests that these name.
5. Last, the clause map `docs/requirements/norms/<id>.md`, if it exists. It is the project's own reading. Say where yours differs.

## 3. Quote, do not retell

1. Copy each clause that you judge word for word (point 6 names the exception), with its exact place: article, paragraph, point. Mark a cut with "[...]" and say why.
2. Never write a clause from memory. One that you could not open goes under "Not read".
3. Name the version: the official number of the text (for EU law its CELEX number), the date of the consolidated version, and the link.
4. One clause per row. Do not put the words of one point under the number of another.
5. Compare each quote and its number with the official text a second time before you return the file.
6. A standard whose text is not free, such as one of ISO or IEC, is cited by clause number and title only, also when you judge it. Judge it only when you have the text in front of you, and say which copy. Otherwise it goes under "Not read", without a verdict.

## 4. The verdict for each clause

| Verdict | Use it when |
|---|---|
| Met | A requirement, the code and a test exist, and they do what the clause says. For a duty that needs only a document: the document |
| Partly | Some of these exist, or they cover a part. Say which part is missing |
| Missing | The clause applies, and nothing covers it |
| Not applicable | It does not apply. Give the reason in one sentence |
| Depends | It turns on a question that nobody has answered yet. Name the question, and the reading you used |

Write "a requirement is missing", "a control is missing" or "evidence is missing". Never write "breach", "unlawful" or another legal conclusion.

## 5. Severity for this type

- **High:** Missing or Partly, on a path that real users take now or with the first live release.
- **Medium:** Missing or Partly elsewhere. A gap that exists only on the copy before live is Medium at most.
- **Low:** wording, or a wrong reference.

Critical stays as [code-checks.md](../../verification/code-checks.md) defines it. "Depends" is a question, not a finding.

## 6. What the file adds

The subject in the file name and the ids is the id of the norm without `NORM-`, in small letters: `gdpr`. The summary says: "This review is not legal advice. A person who knows the law confirms which clauses apply." These three parts stand before "Closed tickets":

```
## Norm read
<id, title, official number, version and date, link>

## Clauses

| Clause | Official words | Applies, and why | Requirement | Code | Test | Verdict |
|---|---|---|---|---|---|---|

## Not read
<clauses you could not open, and why>
```

## 7. For the loop's threads: after the review

Beside README s. 6:

1. The Review thread compares each quote that carries a finding with the official text. A wrong quote refutes the finding.
2. An Architecture thread, which keeps the register, writes the confirmed clauses into the clause map ([norms.md](../../requirements/norms.md) s. 5, NL2). Met becomes `Covered`. Partly and Missing become `Gap`.
3. Each gap becomes a non-functional requirement by step NL3.
4. "Depends" goes to {{OWNER}}, one question at a time, with the name of who could answer it.
