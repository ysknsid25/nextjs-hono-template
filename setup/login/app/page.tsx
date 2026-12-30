import Link from 'next/link';
import { PATHS } from './_lib/paths';

/** トップページ */
// eslint-disable-next-line local/require-auth -- だれでも開けるページ
export default function TopPage() {
  return (
    <main className="grid justify-items-center gap-4 px-4 py-12">
      <h1 className="text-xl">template-app</h1>
      <Link href={PATHS.login} className="underline">ログイン</Link>
    </main>
  );
}
