import 'server-only';
import { headers } from 'next/headers';
import { traced } from './log';
import { REQUEST_PATH_HEADER, TRACE_ID_HEADER } from './trace';

/** page.tsx・Server Action から出すログ。proxy.ts が付けた trace ID とパスを付ける */
export const requestLog = async () => {
  const requestHeaders = await headers();
  return traced(requestHeaders.get(TRACE_ID_HEADER) ?? undefined, { path: requestHeaders.get(REQUEST_PATH_HEADER) ?? undefined });
};
