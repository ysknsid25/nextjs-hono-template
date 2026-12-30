/** proxy.ts がリクエストごとに作る ID を載せるヘッダー */
export const TRACE_ID_HEADER = 'x-trace-id';

/** proxy.ts がリクエストのパス（クエリなし）を載せるヘッダー。page.tsx・Server Action は、自分のパスを知る方法がないため */
export const REQUEST_PATH_HEADER = 'x-request-path';
