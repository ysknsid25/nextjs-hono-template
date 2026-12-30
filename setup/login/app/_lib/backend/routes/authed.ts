import { Hono } from 'hono';
import { PATHS } from '../../paths';
import { defineAuthedHandler } from '../auth';

/** ログインしている利用者の ID を返す */
const readMe = defineAuthedHandler(c => c.json({ uid: c.var.uid }));

/** requireAuth より後に置くルート。ここに足したものは、ログインを確かめてから動く */
export const authedRoutes = new Hono()
  .get(PATHS.me, readMe);
