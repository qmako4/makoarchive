// POST /api/admin/blob  (body: the JPEG bytes)  →  { sha }  — stores one photo in GitHub, not yet committed.
import { createBlob, fail, GitHubError, json, type AdminEnv } from '../../../src/admin/server';

const MAX = 8 * 1024 * 1024;

export const onRequestPost: PagesFunction<AdminEnv> = async ({ request, env }) => {
  if (request.headers.get('content-type') !== 'image/jpeg') return fail('Expected a JPEG');
  const bytes = await request.arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength > MAX) return fail('Photo is empty or too big');
  const head = new Uint8Array(bytes, 0, 3);
  if (head[0] !== 0xff || head[1] !== 0xd8 || head[2] !== 0xff) return fail('Not a JPEG');
  try {
    return json({ sha: await createBlob(env, bytes) });
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e), e instanceof GitHubError ? 502 : 500);
  }
};
