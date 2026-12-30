/**
 * テンプレートから作ったリポジトリの初期化。Node の標準機能と npm・mise の CLI だけを使う（npm install の前に動かすため）。
 *
 *   node scripts/setup.ts --name <app> --platform firebase|workers --login yes|no
 *   node scripts/setup.ts --update-only   # テンプレートの版だけを最新にする
 */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, globSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SETUP_DIR = path.join(ROOT, 'setup');
const PLATFORMS = ['firebase', 'workers'] as const;
const PLACEHOLDER = 'template-app';
/** demo- を付けた Firebase のプロジェクト ID が 30 字に収まる長さ */
const NAME_PATTERN = /^[a-z][a-z0-9-]{1,23}[a-z0-9]$/;
/** Java は LTS の系列を使う（Firebase Emulator が必要とする） */
const JAVA_MAJOR = '25';
const DEPENDENCY_FIELDS = ['dependencies', 'devDependencies'] as const;
const MERGED_FIELDS = ['scripts', ...DEPENDENCY_FIELDS] as const;
const TEMPLATE_BLOCK = /<!-- template:start -->[\s\S]*?<!-- template:end -->\n*/g;
const DAY_MS = 24 * 60 * 60 * 1000;

type Manifest = { name?: string; engines?: Record<string, string> } & Partial<Record<typeof MERGED_FIELDS[number], Record<string, string>>>;
type PackageInfo = { versions: string[]; time: Record<string, string>; latest: string };

/** ファイルを読む */
const read = (file: string) => readFileSync(file, 'utf8');
/** JSON のファイルを読む */
const readJson = (file: string) => JSON.parse(read(file)) as Manifest;
/** JSON のファイルを書く */
const writeJson = (file: string, data: object) => writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
/** コマンドを実行して、出力を返す */
const run = (command: string, args: string[]) => execFileSync(command, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }).trim();

/** x.y.z の版を、数として比べる */
const compareVersions = (a: string, b: string) => {
  const [left, right] = [a, b].map(version => version.split('.').map(Number));
  return left!.reduce((result, part, index) => result || part - right![index]!, 0);
};

/** .npmrc の min-release-age（日）と、対象から外すパッケージを読む */
const releaseAgePolicy = () => {
  const lines = read(path.join(ROOT, '.npmrc')).split('\n').map(line => line.split('=').map(part => part.trim()));
  return {
    days: Number(lines.find(([key]) => key === 'min-release-age')?.[1] ?? 0),
    exclude: new Set(lines.filter(([key]) => key === 'min-release-age-exclude[]').map(([, value]) => value)),
  };
};

/** npm view の結果を JSON で受け取る */
const npmView = (spec: string, ...fields: string[]) => JSON.parse(run('npm', ['view', spec, ...fields, '--json']) || 'null') as unknown;

/** 1 件の項目を問い合わせた結果を返す。npm 12 は配列に包み、npm 11 はそのまま返す */
const npmViewOne = (spec: string, ...fields: string[]) => [npmView(spec, ...fields)].flat()[0];

/** 選んでよい版（安定版で、公開から日数がたち、latest タグ以下）を、新しい順に返す */
const candidatesOf = (name: string, { days, exclude }: ReturnType<typeof releaseAgePolicy>) => {
  const info = npmViewOne(name, 'versions', 'time', 'dist-tags.latest') as PackageInfo & { 'dist-tags.latest': string };
  const cutoff = Date.now() - (exclude.has(name) ? 0 : days * DAY_MS);
  return info.versions
    .filter(version => /^\d+\.\d+\.\d+$/.test(version))
    .filter(version => Date.parse(info.time[version]!) <= cutoff && compareVersions(version, info['dist-tags.latest']) <= 0)
    .sort((a, b) => compareVersions(b, a));
};

/**
 * 直接の依存どうしの peerDependencies を満たす範囲で、それぞれの最新を選ぶ。
 * peer の指定で最新にできないものは、理由を表示する
 */
const resolveVersions = (names: string[], nodeVersion: string) => {
  const policy = releaseAgePolicy();
  const candidates = new Map(names.map(name => [name, candidatesOf(name, policy)]));
  /** @types/node は、実行する Node の系列に合わせる */
  const nodeMajor = `${nodeVersion.split('.')[0]}.`;
  if (candidates.has('@types/node')) candidates.set('@types/node', candidates.get('@types/node')!.filter(version => version.startsWith(nodeMajor)));
  const chosen = new Map(names.map(name => [name, candidates.get(name)![0]!]));
  const peers = new Map<string, Record<string, string>>();
  const matches = new Map<string, Set<string>>();

  /** その版の peerDependencies を返す */
  const peersOf = (name: string, version: string) => {
    const key = `${name}@${version}`;
    if (!peers.has(key)) peers.set(key, (npmViewOne(key, 'peerDependencies') ?? {}) as Record<string, string>);
    return peers.get(key)!;
  };
  /** 範囲に合う版の一覧を返す */
  const matching = (name: string, range: string) => {
    const key = `${name}@${range}`;
    if (!matches.has(key)) matches.set(key, new Set([npmView(key, 'version') ?? []].flat() as string[]));
    return matches.get(key)!;
  };

  const reasons = new Map<string, string>();
  for (let changed = true, round = 0; changed && round < 5; round++) {
    changed = false;
    for (const name of names) {
      const constraints = names.flatMap((other) => {
        const range = other === name ? undefined : peersOf(other, chosen.get(other)!)[name];
        /** `*` はどの版でもよい。npm view に渡すと latest しか返らないので、制約にしない */
        return range && range !== '*' ? [{ by: `${other}@${chosen.get(other)}`, range }] : [];
      });
      const next = candidates.get(name)!.find(version => constraints.every(({ range }) => matching(name, range).has(version)));
      if (!next) throw new Error(`${name} は、peerDependencies を満たす版がありません: ${JSON.stringify(constraints)}`);
      if (next !== candidates.get(name)![0]) {
        const blocker = constraints.find(({ range }) => !matching(name, range).has(candidates.get(name)![0]!));
        if (blocker) reasons.set(name, `${blocker.by} が ${blocker.range} を求めるため`);
      }
      if (next !== chosen.get(name)) {
        chosen.set(name, next);
        changed = true;
      }
    }
  }
  for (const [name, reason] of reasons) console.log(`${name} は ${chosen.get(name)} にします（最新は ${candidates.get(name)![0]}。${reason}）`);
  return chosen;
};

/** mise で管理するツールの版を最新にし、mise.toml を書き換える */
const updateTools = () => {
  const miseFile = path.join(ROOT, 'mise.toml');
  const tools = {
    'node': run('mise', ['latest', 'node@lts']),
    'java': run('mise', ['latest', `java@temurin-${JAVA_MAJOR}`]),
    '"npm:npm"': run('mise', ['latest', 'npm:npm']),
    '"npm:sfw"': run('mise', ['latest', 'npm:sfw']),
  };
  let toml = read(miseFile);
  for (const [tool, version] of Object.entries(tools)) {
    if (!version) throw new Error(`${tool} の最新の版が分かりません`);
    toml = toml.replace(new RegExp(`^${tool} = .*$`, 'm'), `${tool} = "${version}"`);
  }
  writeFileSync(miseFile, toml);
  return { node: tools.node, npm: tools['"npm:npm"'] };
};

/** すべての package.json（setup/ の差分も含む）の依存を、最新の版にする */
const updateVersions = () => {
  const engines = updateTools();
  const files = ['package.json', ...globSync('setup/*/package.json', { cwd: ROOT })].map(file => path.join(ROOT, file));
  const manifests = files.map(file => ({ file, manifest: readJson(file) }));
  const names = [...new Set(manifests.flatMap(({ manifest }) => DEPENDENCY_FIELDS.flatMap(field => Object.keys(manifest[field] ?? {}))))].sort();
  const versions = resolveVersions(names, engines.node);
  for (const { file, manifest } of manifests) {
    for (const field of DEPENDENCY_FIELDS) {
      for (const name of Object.keys(manifest[field] ?? {})) manifest[field]![name] = versions.get(name)!;
    }
    if (manifest.engines) manifest.engines = engines;
    writeJson(file, manifest);
  }
};

/** 選んだ構成のファイルをコピーし、package.json の差分を取り込む */
const applyLayer = (layer: string) => {
  const source = path.join(SETUP_DIR, layer);
  if (!existsSync(source)) return;
  const fragmentFile = path.join(source, 'package.json');
  /** package.json の差分は、コピーせずに取り込む */
  const isNotFragment = (file: string) => file !== fragmentFile;
  cpSync(source, ROOT, { recursive: true, filter: isNotFragment });
  if (!existsSync(fragmentFile)) return;
  const manifestFile = path.join(ROOT, 'package.json');
  const manifest = readJson(manifestFile);
  const fragment = readJson(fragmentFile);
  for (const field of MERGED_FIELDS) {
    if (!fragment[field]) continue;
    const merged = { ...manifest[field], ...fragment[field] };
    manifest[field] = field === 'scripts' ? merged : Object.fromEntries(Object.entries(merged).sort(([a], [b]) => a.localeCompare(b)));
  }
  writeJson(manifestFile, manifest);
};

/** 仮のアプリ名を置き換え、テンプレートだけに要る節を消す */
const personalize = (name: string) => {
  const files = globSync('**/*', { cwd: ROOT, exclude: ['node_modules', 'setup', 'scripts', '.git', '.agents'] })
    .concat(globSync(['.storybook/*', '.claude/*', '.dev.vars.example'], { cwd: ROOT }))
    .map(file => path.join(ROOT, file))
    .filter(file => statSync(file).isFile());
  for (const file of files) {
    const before = read(file);
    const after = before.replaceAll(PLACEHOLDER, name).replace(TEMPLATE_BLOCK, '');
    if (after !== before) writeFileSync(file, after);
  }
};

/** Emulator を使わない構成では、Java を入れない */
const removeJava = () => {
  const miseFile = path.join(ROOT, 'mise.toml');
  writeFileSync(miseFile, read(miseFile).replace(/(^#.*Java.*\n)?^java = .*\n/m, ''));
};

/**
 * skill を lock の内容から入れて、最新にする。Storybook の skill は版（ref）に固定されているので、
 * 入れる Storybook の版に合わせる。失敗しても初期化は続け、あとで実行できるコマンドを表示する
 */
const updateSkills = () => {
  const lockFile = path.join(ROOT, 'skills-lock.json');
  const lock = JSON.parse(read(lockFile)) as { skills: Record<string, { source: string; ref?: string }> };
  const storybook = readJson(path.join(ROOT, 'package.json')).devDependencies?.storybook;
  /** skill の取得元を返す */
  const sourceOf = ([, skill]: [string, { source: string }]) => skill.source;
  const sources = Map.groupBy(Object.entries(lock.skills), sourceOf);
  for (const [source, skills] of sources) {
    const spec = skills[0]![1].ref ? `${source}#v${storybook}` : source;
    const args = ['--yes', 'skills', 'add', spec, '--skill', ...skills.map(([skill]) => skill), '--agent', 'claude-code', 'codex', '--yes'];
    try {
      execFileSync('npx', args, { cwd: ROOT, stdio: 'inherit' });
    }
    catch {
      console.error(`skill を入れられませんでした。あとで実行してください: npx ${args.join(' ')}`);
    }
  }
};

const { values } = parseArgs({
  options: {
    'name': { type: 'string' },
    'platform': { type: 'string' },
    'login': { type: 'string' },
    'update-only': { type: 'boolean', default: false },
    'skip-update': { type: 'boolean', default: false },
  },
});

if (values['update-only']) {
  updateVersions();
}
else if (!existsSync(SETUP_DIR)) {
  console.log('初期化は終わっています');
}
else {
  const { name = '', platform = '', login = '' } = values;
  if (!NAME_PATTERN.test(name) || !(PLATFORMS as readonly string[]).includes(platform) || !['yes', 'no'].includes(login)) {
    console.error('使い方: node scripts/setup.ts --name <英小文字・数字・- の 3〜25 字> --platform firebase|workers --login yes|no');
    process.exit(1);
  }

  /** 版を調べられないときに中途半端な状態にしないため、ファイルを動かす前に最新にする */
  if (!values['skip-update']) updateVersions();
  applyLayer(platform);
  if (login === 'yes') {
    applyLayer('login');
    applyLayer(`login-${platform}`);
  }
  else {
    removeJava();
  }
  personalize(name);
  rmSync(SETUP_DIR, { recursive: true });
  rmSync(path.join(ROOT, 'scripts'), { recursive: true });
  if (!values['skip-update']) updateSkills();
  console.log('初期化しました。続けて mise install と sfw npm install を実行してください');
}
