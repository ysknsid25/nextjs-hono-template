import * as v from 'valibot';

export const signIn = v.object({
  token: v.string(),
});
