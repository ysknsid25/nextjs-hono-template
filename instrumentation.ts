import type { Instrumentation } from 'next';
import { logRequestError } from './app/_lib/request-error';

/** 画面・Server Action・route.ts・proxy.ts で起きた例外を、すべて ERROR に出す */
export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  logRequestError(error, request, context);
};
