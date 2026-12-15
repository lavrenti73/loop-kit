// {{APP}}: the Worker's entry. A starting point only: one health route that reads the database and says which
// environment answers. Replace it with the app; keep the catalogue (docs/architecture/components.md) in step (gate G3).

/** True in a Worker Preview (APP_ENV prelive): paid services must be answered by a mock there. */
export const prelive = (env) => env.APP_ENV === 'prelive';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/health' && request.method === 'GET') {
      const row = await env.DB.prepare('SELECT count(*) AS n FROM d1_migrations').first().catch(() => null);
      return Response.json({ ok: true, env: prelive(env) ? 'prelive' : 'live', migrations: row ? row.n : null });
    }
    return new Response('Not found', { status: 404 });
  }
};
