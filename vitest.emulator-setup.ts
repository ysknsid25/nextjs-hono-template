import { spawn } from 'node:child_process';
import { connect } from 'node:net';

const HUB_PORT = 4400;

/** ローカルのポートで待ち受けているプロセスがあるかを返す */
const isListening = (port: number) => new Promise<boolean>((resolve) => {
  const socket = connect(port, '127.0.0.1');
  socket.once('connect', () => {
    socket.end();
    resolve(true);
  });
  socket.once('error', () => resolve(false));
});

/** npm run dev などで Emulator が動いていればそれを使い、なければ起動してテストのあとに止める */
export default async function setup() {
  if (await isListening(HUB_PORT)) return;

  const child = spawn('npm', ['run', 'emulators'], { stdio: ['ignore', 'pipe', 'inherit'], detached: true });
  await new Promise<void>((resolve, reject) => {
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => {
      output += chunk.toString();
      if (output.includes('All emulators ready')) resolve();
    });
    child.once('exit', code => reject(new Error(`Firebase Emulator が起動できませんでした（終了コード ${code}）\n${output}`)));
  });

  /** 強制終了すると Firestore Emulator（Java）が残るので、Firebase CLI に後片付けさせる */
  return () => new Promise<void>((resolve) => {
    child.once('exit', () => resolve());
    process.kill(-child.pid!, 'SIGINT');
  });
}
