import path from 'node:path';
import type { Rule } from 'eslint';
import type * as ESTree from 'estree';

const GUARD_MODULE = /(?:^|\/)_lib\/auth\/guard$/;
const PAGE_FILES = new Set(['page.tsx', 'page.ts', 'page.jsx', 'page.js']);
const USE_SERVER = 'use server';
const TYPE_DECLARATIONS = new Set(['TSTypeAliasDeclaration', 'TSInterfaceDeclaration']);

type Statement = ESTree.Program['body'][number];

/** 文の並びに `'use server'` があるかを返す */
const hasUseServer = (statements: readonly Statement[]) =>
  statements.some(statement => statement.type === 'ExpressionStatement' && 'directive' in statement && statement.directive === USE_SERVER);

/** page.tsx と Server Action は、app/_lib/auth/guard から import した withAuth で包まなければエラーにする */
export const requireAuth: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      page: 'page の default export は withAuth で包んでください。ログインのいらないページだけ、理由を書いてこのルールを無効にします',
      action: '\'use server\' のファイルの export は `export const 名前 = withAuth(...)` にしてください。ログインのいらない Action だけ、理由を書いてこのルールを無効にします',
      inline: '関数の中に \'use server\' は書けません。\'use server\' のファイルに置き、withAuth で包んでください',
    },
  },
  /** ファイルごとの検査を組み立てる */
  create(context) {
    const withAuthNames = new Set<string>();
    /** 式が withAuth の呼び出しかを返す */
    const isWithAuthCall = (node: { type: string } | null | undefined) => {
      if (node?.type !== 'CallExpression') return false;
      const { callee } = node as ESTree.CallExpression;
      return callee.type === 'Identifier' && withAuthNames.has(callee.name);
    };

    /** `'use server'` のファイルから export してよい文かを返す */
    const isAllowedServerExport = (statement: ESTree.ExportNamedDeclaration) => {
      if ((statement as { exportKind?: string }).exportKind === 'type') return true;
      const { declaration } = statement;
      if (!declaration) return false;
      if (TYPE_DECLARATIONS.has(declaration.type)) return true;
      return declaration.type === 'VariableDeclaration'
        && declaration.kind === 'const'
        && declaration.declarations.every(declarator => isWithAuthCall(declarator.init));
    };

    /** 関数の中に `'use server'` があれば報告する */
    const checkInline = (node: ESTree.Function) => {
      if (node.body.type === 'BlockStatement' && hasUseServer(node.body.body)) context.report({ node, messageId: 'inline' });
    };

    return {
      /** guard から import した withAuth の、ファイル内での名前を覚える */
      ImportDeclaration(node) {
        if (!GUARD_MODULE.test(String(node.source.value))) return;
        for (const specifier of node.specifiers) {
          if (specifier.type !== 'ImportSpecifier') continue;
          const imported = specifier.imported.type === 'Identifier' ? specifier.imported.name : specifier.imported.value;
          if (imported === 'withAuth') withAuthNames.add(specifier.local.name);
        }
      },
      FunctionDeclaration: checkInline,
      FunctionExpression: checkInline,
      ArrowFunctionExpression: checkInline,
      /** すべての文を読み終えてから、page と Server Action の export を調べる */
      'Program:exit'(program) {
        const isPage = PAGE_FILES.has(path.basename(context.filename));
        const isServerFile = hasUseServer(program.body);
        for (const statement of program.body) {
          if (isPage && statement.type === 'ExportDefaultDeclaration' && !isWithAuthCall(statement.declaration)) {
            context.report({ node: statement, messageId: 'page' });
          }
          if (!isServerFile) continue;
          const isAllowed = statement.type === 'ExportNamedDeclaration'
            ? isAllowedServerExport(statement)
            : statement.type !== 'ExportDefaultDeclaration' && statement.type !== 'ExportAllDeclaration';
          if (!isAllowed) context.report({ node: statement, messageId: 'action' });
        }
      },
    };
  },
};
