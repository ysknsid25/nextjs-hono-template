import * as v from 'valibot';

export type Understanding<T> = { ok: true; value: T } | { ok: false };

/** 入力を理解する。何が違ったかは返さず、成否と値だけを返す */
export const understand = <S extends v.GenericSchema>(schema: S, input: unknown): Understanding<v.InferOutput<S>> => {
  const result = v.safeParse(schema, input);
  return result.success ? { ok: true, value: result.output } : { ok: false };
};

/** 錬成の最初の工程。理解できなければ錬成は失敗する。何が違ったかは外へ漏らさない */
export const understandOrFail = <S extends v.GenericSchema>(schema: S, input: unknown): v.InferOutput<S> => {
  const understanding = understand(schema, input);
  if (!understanding.ok) throw new Error();
  return understanding.value;
};
