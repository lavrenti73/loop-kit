// What the commands that write a web page for a person share (`npm run roses`, `npm run questions`): the state of the
// repository, and a template whose parts are filled in so that no text of the project can end the script it stands in.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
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
    style: part('page.css'),
    script: part('page.js'),
    data: JSON.stringify(data).replace(/</g, '\\u003c'),
    ...more,
  };
  return part('page.html').replace(/<!--PART:(\w+)-->/g, (_, name) => parts[name]);
}
