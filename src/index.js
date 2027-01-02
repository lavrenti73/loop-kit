// {{APP}}: the Worker's entry. A starting point only: one health route that reads the database and says which
// environment answers. Replace it with the app; keep the catalogue (docs/architecture/components.md) in step (gate G3).

/** The longest wait for the database, in milliseconds (STD-A18). */
const DB_WAIT_MS = 5000;

/** The number of applied migrations, or null when the database fails or does not answer in time. */
async function migrationCount(db, waitMs) {
  let timer;
  const late = new Promise((resolve) => { timer = setTimeout(resolve, waitMs, null); });
  try {
    const row = await Promise.race([db.prepare('SELECT count(*) AS n FROM d1_migrations').first(), late]);
    return row ? row.n : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** True in a Worker Preview (APP_ENV prelive): paid services must be answered by a mock there. */
export const prelive = (env) => env.APP_ENV === 'prelive';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/health' && request.method === 'GET') {
      const migrations = await migrationCount(env.DB, DB_WAIT_MS);
      const ok = migrations !== null;
      return Response.json({ ok, env: prelive(env) ? 'prelive' : 'live', migrations }, { status: ok ? 200 : 503 });
    }
    return new Response('Not found', { status: 404 });
  }
};
