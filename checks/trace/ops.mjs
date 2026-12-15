// Operation keys of sequence diagrams (vv-method s. 5, rules s. 13). Each message of a diagram starts with one key. A
// key names what crosses the arrow; its argument, when the key has one, is the next word of the message. The rest of
// the message is prose and is not compared.
//
// recorded: the call recorder (checks/trace/recorder.mjs) can log this key in a Node test, so gate G5 can compare it.
// Keys that are not recorded (pushes, builds, sign-in) may appear only in diagrams verified by Demonstration or
// Inspection; gate G5 refuses them in a diagram verified by Test.
//
// arg: what the word after the key must equal, when the recorder compares a message with a call:
//   path    an HTTP path; a segment ":x" in the diagram matches any one segment
//   table   a D1 table name
//   prompt  a registered prompt id (src/prompts.js)
//   null    no argument; every word after the key is prose

/** [pattern, recorded, arg, what it means]. Add a row for each outside system the app calls (keep `recorded` true when
 *  checks/trace/recorder.mjs HOSTS logs it). */
export const OPS = [
  [/^http\.(get|post|put|patch|delete)$/, true, 'path', 'An HTTP request to a route of the Worker'],
  [/^http\.\d{3}$/, false, null, 'An HTTP answer with this status'],
  [/^d1\.(select|insert|update|delete)$/, true, 'table', 'A D1 statement on one table'],
  [/^d1\.(exec|drop)$/, false, null, 'A D1 script: a migration, a seed, a drop of the schema'],
  [/^r2\.(put|get|head|list|delete)$/, true, null, 'An R2 call'],
  [/^do\.[a-z][A-Za-z]*$/, true, null, 'A call of a Durable Object method, such as do.enqueue'],
  [/^claude\.[a-z]+\.[a-z]+$/, true, null, 'A Claude request of the registered prompt named by the key (claude.<prompt id>)'],
  [/^claude\.request$/, true, null, 'A Claude request that names no prompt (a batch poll, results or cancel)'],
  [/^mock\.claude$/, true, 'prompt', 'The prelive mock answers a Claude request of this prompt'],
  [/^fetch\.(get|post|put|patch|delete)$/, true, null, 'A request to any other outside address'],
  [/^ai\.(run|tomarkdown)$/, true, null, 'A call of the Workers AI binding'],
  [/^browser\.[a-z]+$/, true, null, 'A call of the Browser Run binding'],
  [/^access\.(signin|login|certs)$/, false, null, 'Cloudflare Access: sign-in page, login, signing keys'],
  [/^git\.(push|fetch)$/, false, null, 'A git push or fetch'],
  [/^github\.[a-z]+$/, false, null, 'A GitHub action such as a merge'],
  [/^builds\.(trigger|status|comment)$/, false, null, 'Workers Builds: a build starts, reports, comments'],
  [/^(build|guard)$/, false, null, 'A step inside Workers Builds'],
  [/^wrangler\.[a-z]+$/, false, null, 'A Wrangler command'],
];

/** The entry of OPS for a key, or null. */
export const opOf = (key) => {
  const o = OPS.find(([re]) => re.test(key));
  return o ? { key, recorded: o[1], arg: o[2] } : null;
};
