import { clearCookie, json } from '../../../src/admin/server';

export const onRequestPost: PagesFunction = async () => json({ ok: true }, 200, { 'set-cookie': clearCookie });
