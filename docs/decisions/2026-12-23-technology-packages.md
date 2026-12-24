# The Loop is a core with technology packages; the Cloudflare files get their own folder

Thread: "Build the technology packages". Status: decided on 2026-12-23 by the kit's owner. In an app, it takes effect with the update that brings it (`docs/operations/update-from-kit.md` s. 3a).

## The kit owner's words

- 2026-12-23, 21:45 CET: "I agree.. tomorrow it could be AWS / so we should keep this as technology packages."
- 2026-12-23, 21:53 CET, on the card "Build the technology packages in The Loop as the design describes?": "Yes, but move the files too".

The card said of that option: "Cloudflare files get their own folder. Each existing project must then change its Cloudflare build settings by hand, or its deployments stop."

## Facts given before the question

- Cloudflare's build settings name two files by path: the guard and the Preview script. No pull request can change those settings.
- Tried on copies of a made-up app: after a plain move, both build commands miss their file, and one document conflicts.

## Decisions

1. **Three layers.** The core says what must be true. A package says how, and how it is checked. The project adds its own rules and its exceptions (`packages/README.md`).
2. **Two kinds of package,** platform and language: `cloudflare` and `javascript`. A change of cloud does not change the language.
3. **A contract of twelve requirements,** PK1 to PK12. Each platform package answers each one, with its check and its open gap.
4. **The Cloudflare files move** to `packages/cloudflare/`. Not chosen: a manifest that lists files which stay where they are. It was the recommended option, because no existing project would have had to change a setting.
5. **No AWS package now.** It comes with the first project that needs one. An untested package would promise what nobody has seen work.

## Choices beyond the decisions

The owner allowed the merge of [PR 20](https://github.com/lavrenti73/loop-kit/pull/20) on 2026-12-24, 07:06 CET, on a card. The message with it explained the first choice below. The others stand in the pull request, and the owner may still correct any of them.

- **Two small files at the old paths** keep the builds of an existing project working until its settings are changed. A second pull request then removes them. Not chosen: settings changed at the moment of the merge, where one slip stops the deployments.
- **Files that an app fills stay at the root:** `wrangler.jsonc`, `prelive/`, `migrations/`, `src/`. A package folder holds what the kit owns, so an update can replace it.
- **Component IDs keep their first path,** such as `C3.checks/prelive-guard.mjs`. Only the anchor names the new place. Closed records refer to the ID.
- **Five core scripts still know Cloudflare.** `packages/README.md` lists them. They are split when a second platform shows where the cut belongs.
- **The status of the Cloudflare package is Draft** until a real project has built and deployed from the new paths.

## Norms and risks touched

NF-OPS29 (new). NF-PRE1 to NF-PRE5 (new paths, same requirements).
