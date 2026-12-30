// What the commands that write a web page for a person share (`npm run roses`, `questions`, `role-questions`): the state of the
// repository, and a template whose parts are filled in so that no text of the project can end the script it stands in.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { APP, CONFIG, ROOT } from '../checks/config.mjs';

/** The address of the repository on GitHub, from Git's remote or the configuration; '' if none. */
export function repoUrl(remote, github) {
  const path = remote.match(/github\.com[/:]([^/\s]+\/[^/\s]+?)(?:\.git)?\/?\s*$/)?.[1];
  const known = github?.owner && github.repo ? `${github.owner}/${github.repo}` : '';
  return path || known ? `https://github.com/${path || known}` : '';
}

function git(...args) {
  try {
    return execFileSync('git', args, {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return ''; // no Git, no commit or no remote: the page then has no links to the source
  }
}

/** The app's name, the commit the page is made from, and whether files were changed since that commit. */
export function state() {
  const commit = git('rev-parse', 'HEAD');
  const repo = commit ? repoUrl(git('remote', 'get-url', 'origin'), CONFIG.github) : '';
  return {
    app: APP,
    repo,
    commit,
    commitDate: git('show', '-s', '--format=%cI', 'HEAD'),
    changed: git('status', '--porcelain') !== '',
  };
}

/** Fills page.html of the folder with its page.css, its page.js, the data as JSON, and further parts. */
export function assemble(folder, data, more = {}) {
  const part = (name) => readFileSync(new URL(name, folder), 'utf8');
  const parts = {
    style: more.style ?? part('page.css'),
    script: more.script ?? part('page.js'),
    data: JSON.stringify(data).replace(/</g, '\\u003c'),
    ...more,
  };
  return part('page.html').replace(/<!--PART:(\w+)-->/g, (_, name) => parts[name]);
}

/** A page of questions: the shared style and script of scripts/page/, then the page.js of the folder. */
export function questionPage(folder, data) {
  const text = (name, from = import.meta.url) => readFileSync(new URL(name, from), 'utf8');
  return assemble(folder, data, {
    style: text('./page/questions.css'),
    script: `${text('./page/questions.js')}\n${text('page.js', folder)}`,
  });
}

/** The options of a command that writes a page of questions: {only, out}. An unknown one is an error. */
function options([first, file, ...rest], name, out) {
  if (!first) return { only: false, out: join(ROOT, 'dist', out) };
  if (first === '--notes' && !file) return { only: true };
  if (first === '--out' && file && !rest.length) return { only: false, out: resolve(file) };
  console.error(`Usage: npm run ${name} [-- --notes | --out <file>]`);
  return process.exit(2);
}

/** Runs such a command. A row that breaks the form stops it with exit code 1 before a page is written. */
export function writeQuestions(args, { name, file, read, formErrors, notes, page, count }) {
  const { only, out } = options(args, name, file);
  const q = read(ROOT, CONFIG.app?.owner);
  const errors = formErrors(q);
  for (const x of errors) console.error(`FORM ${x}`);
  for (const x of notes(q)) console.log(`note: ${x}`);
  if (errors.length) process.exit(1);
  if (only) return;
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, page(state(), q));
  console.log(`Wrote ${out}: ${count(q)}`);
}
