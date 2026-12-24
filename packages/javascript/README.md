# Technology package: JavaScript

Kind: language
Status: Draft

JavaScript modules on the server, and in the browser when the app has a page.

| Question | Tool | Command |
|---|---|---|
| Lint | ESLint | `npm run lint` |
| Static rules | Semgrep, `checks/rules.yaml` | `npm run sast`, `npm run check:rules` |
| Tests | The test runner of Node | `npm run check:tests` |
| Package audit | npm | Workflows "Daily watch" and "PR security" |

The rules on D1 in `checks/rules.yaml` belong to the platform. They stay in that file because Semgrep tests one file at a time.

How the core standards read in this language, and the rules it adds: [standards.md](standards.md).

## Files outside this folder

- `eslint.config.js`
- `package.json`
- `package-lock.json`
