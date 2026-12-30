import { Hono } from 'hono';
import { PATHS } from '../../paths';

/** 動いていることだけを返す。監視やデプロイ後の確認に使う */
export const healthRoutes = new Hono()
  .get(PATHS.health, c => c.json({ ok: true }));
