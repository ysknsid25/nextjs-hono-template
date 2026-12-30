import { Hono } from 'hono';
import { healthRoutes } from './health';

/** ログインせずに使ってよいルートだけを、ここに並べる */
export const publicRoutes = new Hono()
  .route('/', healthRoutes);
