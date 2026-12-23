#!/bin/sh
# The deploy step of a Worker Preview (packages/cloudflare/prelive.md, section 5).
# Workers Builds runs it from main: the Preview command fetches main and runs main's copy of this file. So a branch can
# change neither the guard, the allow list, the install nor the tool that deploys it. No step runs a file of the branch.
set -eu
TOP=$(pwd -P)
[ -d .git ] || { echo "preview: the root directory of the build must be / (SETUP.md, section 4)" >&2; exit 1; }
# Programs are found outside the checkout only: a package of the branch could bring its own `node` or `git`. A folder
# counts by its real path. One that does not exist yet is left out too: the install could make it.
found=""; left=""; rest="$PATH:"
while [ -n "$rest" ]; do
  d="${rest%%:*}"; rest="${rest#*:}"
  case "$d" in /*) real=$(cd -P "$d" 2> /dev/null && pwd -P) || real="$TOP" ;; *) real="$TOP" ;; esac
  case "$real/" in "$TOP"/*) left="$left $d" ;; *) found="$found${found:+:}$d" ;; esac
done
export PATH="$found"
echo "left out of the search path:$left"
git show FETCH_HEAD:packages/cloudflare/checks/prelive-guard.mjs > /tmp/prelive-guard.mjs
git show FETCH_HEAD:prelive/allow-list.json > /tmp/allow-list.json
git show FETCH_HEAD:wrangler.jsonc > /tmp/main-wrangler.jsonc
node /tmp/prelive-guard.mjs --build --allow /tmp/allow-list.json --main-config /tmp/main-wrangler.jsonc
# The build reads files of the checkout only. No link may lead out of it, now or after the install.
git show FETCH_HEAD:packages/cloudflare/scripts/build-inputs.mjs > /tmp/build-inputs.mjs
node /tmp/build-inputs.mjs links "$TOP"
# main's tools: wrangler and what builds the page. They come from main's lockfile, so the checksum of each package is
# known. They stand apart from the branch, with a cache folder of their own.
export npm_config_cache=/tmp/npm-cache
mkdir /tmp/main-tools
git archive -o /tmp/main-tools.tar FETCH_HEAD scripts packages package.json package-lock.json
tar -xf /tmp/main-tools.tar -C /tmp/main-tools
(cd /tmp/main-tools && npm ci --no-audit --no-fund --ignore-scripts > /dev/null)
# The branch's packages are installed here and nowhere earlier. `--ignore-scripts` alone is not enough: npm starts the
# program that the key `git` of a project's .npmrc names, and npm 10 runs scripts of a dependency taken from git. So the
# branch's .npmrc goes, and packages come from the npm registry only. The npm 10 of the build image does not know the
# `allow-` options, so this step brings its own npm, checked by its checksum. To renew it: change the version and the
# checksum together (`npm view npm@<version> dist.integrity`, as hex).
mkdir /tmp/npm-main
(cd /tmp/npm-main && npm pack --silent npm@11.21.3 > /dev/null && echo "e427fe8c4f9772d6e11ffce338ea970be8adcbb79e73f4e4938425dfcb5feb0fb586da76c183c7984e1cd51d44b370d8db6ec0735e3e48bae5609c2406271b4e  npm-11.21.3.tgz" | sha512sum -c - && tar -xzf npm-11.21.3.tgz)
rm -f .npmrc
node /tmp/npm-main/package/bin/npm-cli.js ci --no-audit --no-fund --ignore-scripts --git=git --allow-git=none --allow-remote=none --allow-file=none --allow-directory=none
node /tmp/build-inputs.mjs links "$TOP"
# The names of the files here that git does not hold: the installed packages, and what the build service itself wrote.
# The checks trust a file of the checkout, so no credential may stand in one.
echo "not in git:"
git status --porcelain --ignored
# The page, when main has a builder for it. main's script reads the branch's sources and runs none of them. It starts
# with an empty environment. A failure stops the deploy.
if [ -f /tmp/main-tools/scripts/build-page.mjs ]; then
  env -i PATH="$PATH" PAGE_ROOT="$TOP" node /tmp/main-tools/scripts/build-page.mjs
  # The builder may have written a file that Wrangler reads in place of wrangler.jsonc.
  node /tmp/prelive-guard.mjs --build --allow /tmp/allow-list.json --main-config /tmp/main-wrangler.jsonc
fi
# A trial bundle with the same tool, files and environment lists its inputs. It stays in /tmp and is never uploaded.
/tmp/main-tools/node_modules/.bin/wrangler deploy --dry-run --outdir /tmp/trial --metafile /tmp/trial/meta.json > /dev/null
node /tmp/build-inputs.mjs inputs "$TOP" /tmp/trial/meta.json /tmp/main-tools
/tmp/main-tools/node_modules/.bin/wrangler preview
