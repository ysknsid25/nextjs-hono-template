import * as v from 'valibot';

/** Google Cloud のサービスアカウントの鍵のうち、使う項目 */
export const serviceAccount = v.object({
  project_id: v.string(),
  client_email: v.string(),
  private_key: v.string(),
});
