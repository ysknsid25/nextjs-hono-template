import { signOut } from '@/app/_actions/session';
import { Button } from '@/app/_components/atoms/button';
import { withAuth } from '@/app/_lib/auth/guard';

/** ログインした人の入口 */
export default withAuth(async ({ uid }) => (
  <main className="grid justify-items-center gap-4 px-4 py-12">
    <h1 className="text-xl">ホーム</h1>
    <p data-testid="uid">{uid}</p>
    <form action={signOut}>
      <Button type="submit" variant="outline">ログアウト</Button>
    </form>
  </main>
));
