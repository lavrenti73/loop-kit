# {{APP}}: normative framework and the NFR loop

Rules: [../rules.md](../rules.md), section 15.

## 1. Result in short

- **The framework** is the register in section 3: every law, standard and set of terms the app must meet, with the level chosen, why, and when to look again.
- **The NFR loop** (section 5) turns each applicable norm into non-functional requirements (`NF-*` rows of [nfr.md](nfr.md)), then into tests and code, then into evidence. It runs beside the feature loop, through the same gates.
- **Set at the start, then evolving.** A new project fills the register (NL1) before its first specification.
- Nothing here is new method. It copies established practice, cited in section 8. The app mimics these standards; it is not certified against them.
- Claude's reading of the law is not legal advice. Where a row depends on it, the row says so.

## 2. Owner and review

| Role | Who | Does |
|---|---|---|
| Accountable | {{OWNER}} | Decides whether a norm applies and at what level. Accepts a gap as a risk (`docs/risk/risk-register.md`) |
| Keeper | Architecture thread | Keeps the register and the clause maps (NL2); writes NF rows and specifications from gaps |
| Checker | Review thread | Security norms in A13; privacy in A12; the weekly run step R-NRM (section 6) |
| Process norms | Method thread | Section 4: the standards the way of working mimics |

- **Review cadence.** Every quarter, with the whole-code sweep. Also on any trigger in the "Re-assess when" column.
- **Triggers for all rows.** A second user or public access; a new processor or outside service; a new kind of personal data; content leaving the app to other people; a new version of a norm; a change of the law.
- Only {{OWNER}}'s word changes "Applies" or "Level". A thread updates "Last review", "Next review" and the clause map.

## 3. Register: product norms (what the app must meet)

Candidate rows for an app run from the EU on Cloudflare with a Claude integration. NL1 confirms each: "Applies" and "Level" stay "To set" until {{OWNER}} answers the NL1 card. Add sector law (health, finance, children) if the app touches it.

| ID | Norm, version | Kind | Applies | Level or scope | Why (Claude's reading, to confirm) | Re-assess when | NF area | Last review | Next review | Qualities |
|---|---|---|---|---|---|---|---|---|---|---|
| NORM-GDPR | Regulation (EU) 2016/679 (GDPR) | Law | To set | Candidate: Art. 5, 25, 28, 30, 32, 15 to 20, 33 | Applies to any processing of personal data in the EU. The household exemption, Art. 2(2)(c), is read narrowly (C-101/01 Lindqvist, C-212/13 Ryneš) | Second user; new processor; new personal data kind | NF-PRIV | | | QM-18, QM-19, QM-20, QM-21, QM-22, QM-42 |
| NORM-EPRIV | Directive 2002/58/EC, Art. 5(3) (storage on the device) | Law | To set | Candidate: only storage strictly needed for the service | Strictly necessary storage needs no consent | Any analytics, third-party script or tracking | NF-PRIV | | | QM-42 |
| NORM-ASVS | OWASP ASVS 5.0.0 (May 2025) | Standard | To set | Candidate: Level 1 now; Level 2 before a second user | Gives the list to test the threat model against | Second user; new route family; new sign-in method | NF-SEC | | | QM-21, QM-22, QM-25, QM-26 |
| NORM-LLM | OWASP Top 10 for LLM Applications 2025 | Standard | To set | Candidate: all ten items | Used by A5 and A14 | New prompt, tool or model output shown to others | NF-SAFE, NF-SEC | | | QM-21, QM-26, QM-41, QM-44 |
| NORM-WCAG | WCAG 2.2, W3C Recommendation | Standard | To set | Candidate: Level AA | The common target for web accessibility | Public pages; a second user | NF-A11Y | | | QM-11, QM-12, QM-14, QM-15 |
| NORM-AIACT | Regulation (EU) 2024/1689 (AI Act), as amended | Law | To set | Candidate: Art. 50 transparency for AI-made content that leaves the app | Art. 50 applies from 2 Aug 2026; check the current timeline | Outputs shared publicly; a second user; any Annex III use | NF-AI | | | QM-44 |
| NORM-LIC | Licences and terms: package licences (SPDX), fonts, data sources, model provider terms | Terms and law | To set | Candidate: an allowed licence list for packages; provider terms read once a year | No licence scan comes with the loop | New package; new content source; new provider | NF-LIC | | | QM-43 |
| NORM-CRA | Regulation (EU) 2024/2847 (Cyber Resilience Act) | Law | To set | | Applies to products placed on the market | Offered to others, free or paid | | | | QM-18, QM-21, QM-22, QM-25, QM-26 |
| NORM-EAA | Directive (EU) 2019/882 (European Accessibility Act), EN 301 549 | Law | To set | | Applies to services offered to consumers | Offered to others | | | | QM-11, QM-12, QM-14, QM-15 |
| NORM-NIS2 | Directive (EU) 2022/2555 (NIS2) | Law | To set | | Applies to essential and important entities | Run by an organisation in scope | | | | QM-18, QM-20, QM-21, QM-22, QM-25, QM-26 |

A row with "No" stays in the register, so the next review sees why it was left out.

**How to fill a row.** "Applies" says `Yes`, `No` or `To set`; a day, or words after a comma or a colon, may follow. "Why" gives the reason for both answers. "Next review" is a date, `2027-04-01`. "Qualities" names the lines of the [map of qualities](quality-map.md) that the norm asks for, each ID written out, or says `None`. The entries above are Claude's reading too, and they fit the candidate level. ASVS asks for logs from Level 2 on, so at that level add QM-24.

**Laws and norms are requirements, not a quality.** {{OWNER}} chooses how good the app has to be. A norm that applies must be met, whatever was chosen. So a line of the map cannot say "Not needed" while a norm that applies names it. The check then fails (NF-OPS41). The norm rules out "Not needed", not a low level: "Needed" with a small measure is a true answer.

**The page for a person** is "Which laws and norms apply", `npm run norms`. It shows each norm with its reason, its clauses, its gaps and its dates. The page of the qualities names the norms that apply at its top, and the two link to each other. The check stops a row that the page would miss or show wrongly (NF-OPS46, `checks/norms.mjs`). It cannot tell whether a reading of the law is right, or whether a clause map is complete.

## 4. Register: process norms (how the app is made)

The way of working mimics these. The Method thread keeps this table. Each line names where the rules apply it.

| Norm | Clauses mimicked | Where in the rules |
|---|---|---|
| ISO 9001:2015, quality management | 4.2 needs of interested parties; 8.2.2 and 8.3.3 statutory, regulatory and committed requirements as design inputs; 9.3 management review; 10.2 and 10.3 corrective action and improvement | This file (8.3.3: norms as design inputs); rules s. 16 (PDCA, lessons) |
| ISO/IEC 27001:2022, Annex A | 5.31 legal, statutory, regulatory and contractual requirements; 5.32 intellectual property; 5.34 privacy and PII; 8.8 technical vulnerabilities; 8.25 secure development life cycle; 8.26 application security requirements; 8.29 security testing; 8.32 change management | This file (5.31, 5.32, 5.34, 8.26); rules s. 14 daily watch (8.8); rules s. 7 to 9 (8.25, 8.29, 8.32) |
| NIST SP 800-218, Secure Software Development Framework 1.1 | PO.1.2 security requirements for the software, kept over time; PW.7 code review; PW.8 testing; RV.1.1 gather vulnerability information continuously | NL1 to NL3 (PO.1.2); rules s. 8 (PW.7, PW.8); rules s. 14 daily watch (RV.1.1) |
| OWASP SAMM 2 | Governance: Policy and Compliance; Design: Security Requirements | NL1 and NL2 |
| ISO/IEC 25010:2023, product quality model | Nine characteristics: functional suitability, performance efficiency, compatibility, interaction capability, reliability, security, maintainability, flexibility, safety | The map of qualities, [quality-map.md](quality-map.md), filled in NL2 (section 5) |
| ISO/IEC/IEEE 29148:2018, requirements engineering | Requirement attributes: verifiable, traceable, singular | `docs/verification/vv-method.md`; NL3 row form |
| IEEE 1012, verification and validation | Independence of V&V: technical, managerial, financial | rules s. 8, review on another model. Models favour their own output (Panickssery et al., 2024) |
| ISO/IEC/IEEE 29119-4:2021, test techniques | Decision table testing | rules s. 7, stop point question 1 |
| ISO 31000:2018, risk management; ISO 9001:2015, 6.1 | Clause 6: context and criteria, assessment, treatment, monitoring and review, recording and reporting; actions on risks in proportion | rules s. 17; `docs/risk/risk-management.md` |
| ECSS-M-ST-80C (2008), space project risk management | Risk policy: scales, risk index, bands, acceptance by level; formal acceptance of residual risk | `docs/risk/risk-management.md` s. 5 |
| AIAG-VDA FMEA Handbook (2019); IEC 60812:2018; IEC 61882:2016 (HAZOP) | Detection rated beside severity and occurrence; no RPN product; guide words that find the failures of a design | `docs/risk/risk-management.md` s. 5.3, 5.4; `docs/risk/failure-walk.md` |
| ISO/IEC 27005:2022; NIST AI RMF 1.0 and AI 600-1; ISO/IEC 23894:2023 | Security risk kept per threat; AI model risks as a category | Threat model; register category AIM |

## 5. The NFR loop (NL1 to NL6)

It runs beside the feature loop and uses its gates. A feature brings needs; a norm brings clauses. Both end as rows with tests.

| Step | What | Who | Output | Practice copied |
|---|---|---|---|---|
| NL1 Set | At a project's start, before the first specification: list candidate norms by kind (privacy law, security standard, accessibility, AI law, licences, product law, sector law). For each: applies or not, level, why, triggers | Architecture drafts; {{OWNER}}'s decision by card | Section 3 rows | ISO 9001 8.3.3; ISO 27001 A.5.31; SSDF PO.1.2; SAMM Policy and Compliance |
| NL2 Identify | For each applicable norm, a clause map `docs/requirements/norms/<ID>.md`: clause, what it asks of this app, existing cover (NF row, threat row, F requirement, rule), state `Covered`, `Gap` or `Not applicable` with the reason. Then the map of qualities ([quality-map.md](quality-map.md) s. 2), for needs no norm names (speed, availability, maintainability) | Architecture; security clauses with Review (A13), privacy with A12 | Clause maps; a gap list; the map of qualities, answered | SAMM Security Requirements; ISO/IEC 25010 |
| NL3 Derive | Each gap becomes an NF row in `docs/requirements/nfr.md`: requirement, a measure that a test could show false, components, verification method, and its source clause (`Source: NORM-GDPR Art. 30`). Rated on the severity scale; the rating sets the deadline (run process, section 7) | Architecture | NF rows | ISO/IEC/IEEE 29148; ISO 27001 A.8.26 |
| NL4 Implement | Rows that need code are grouped into a slice with a specification (its requirement table names the NF IDs). {{OWNER}}'s spec word, Build, review, prelive and merge as for any feature. Rows that need only a document (a record of processing) are written by the keeper, straight to `main` | Architecture, Build | Pull requests; documents | ISO 27001 A.8.25; SSDF PW |
| NL5 Verify | Each check label starts with its NF ID (gate G4). Operating rows are checked by the weekly run. A norm is met when its clause map has no `Gap` past its deadline | Build, Review, run thread | Labels; run logs; the clause map state | SSDF PW.8; IEEE 1012 |
| NL6 Review | Quarterly and on triggers (section 2). A new norm version reopens NL2 for the changed clauses. The events and the open lines of the map of qualities are read too, by the same keeper. A gap {{OWNER}} will not close becomes a row in `docs/risk/risk-register.md`. Lessons from the loop go to `docs/improvement/lessons/` (rules s. 16) | Keeper; {{OWNER}} on changes of "Applies" or "Level" | Updated register and maps | ISO 9001 9.3, 10.3 |

How an NF row is born, given the trace gates:

- G4 fails on `main` when an NF row says "Test" and no check label names it. G3 fails when a component anchor names a file that does not exist yet. A new row may not say "not traced yet".
- So a new NF row enters `main` with the method it has today (Inspection, Analysis) and allocated to components that exist. The slice's tests name it in their labels. In the docs commit after the merge, the Build thread changes "Verified by" to Test and adds the C3 rows of new files.

Per feature: the Ideation record lists the norm rows a feature touches (new personal data, a new page, a new processor, output that leaves the app). The design review (rules s. 8) checks that the specification covers them.

## 6. Weekly run step R-NRM

Part R of [../operations/run-process.md](../operations/run-process.md). It reads section 3, with `npm run norms -- --notes` for the dates and the gaps: each row whose "Next review" has passed, and each row whose trigger fired since the last run (from the week's merged PRs and the R9 inventory). One line per row in the run log: "NORM-x: unchanged" or what changed. A change of "Applies" or "Level" goes to {{OWNER}} as a question. It also counts `Gap` lines past their deadline in `docs/requirements/norms/`; each is a finding.

## 7. First pass

The first NL2 run writes its candidate gaps here, with evidence and the likely NF row. Typical first gaps in a new app: no record of processing (NF-PRIV1); erasure that leaves files or copies (NF-PRIV2); data sent to processors beyond the minimum (NF-PRIV3); no ASVS clause map; no automated accessibility scan (an axe-core scan at the page widths); no licence scan; no performance or availability target.

## 8. Sources

- ISO 9001:2015, clauses 4.2, 8.2.2, 8.3.3, 9.3, 10.2, 10.3. ISO/IEC 27001:2022, Annex A.
- NIST SP 800-218, SSDF version 1.1 (2022): https://csrc.nist.gov/pubs/sp/800/218/final
- OWASP ASVS 5.0.0: https://owasp.org/www-project-application-security-verification-standard/ . OWASP SAMM: https://owaspsamm.org/model/
- OWASP Top 10 for LLM Applications 2025: https://genai.owasp.org/llm-top-10/
- W3C, WCAG 2.2: https://www.w3.org/TR/WCAG22/
- GDPR: https://eur-lex.europa.eu/eli/reg/2016/679/oj
- AI Act: https://eur-lex.europa.eu/eli/reg/2024/1689/oj
- ISO/IEC 25010:2023; ISO/IEC/IEEE 29148:2018; IEEE 1012; ISO/IEC/IEEE 29119-4:2021.
