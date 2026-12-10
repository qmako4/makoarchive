// Tells the admin page it is signed in, and where Publish will commit to.
import { branchOf, json, repoOf, type AdminEnv } from '../../../src/admin/server';

export const onRequestGet: PagesFunction<AdminEnv> = async ({ env }) =>
  json({ ok: true, repo: repoOf(env), branch: branchOf(env), githubReady: Boolean(env.GITHUB_TOKEN) });
