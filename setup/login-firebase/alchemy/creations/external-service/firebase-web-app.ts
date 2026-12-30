import * as v from 'valibot';

export const firebaseWebApp = v.object({
  apiKey: v.string(),
  authDomain: v.string(),
  projectId: v.string(),
  appId: v.optional(v.string()),
});
