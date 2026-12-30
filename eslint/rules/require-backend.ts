import path from 'node:path';
import type { Rule } from 'eslint';
import type * as ESTree from 'estree';

const BACKEND_MODULE = /(?:^|\/)_lib\/backend$/;
const ROUTE_FILES = new Set(['route.ts', 'route.js']);
const HTTP_METHODS = new Set(['GET', 'HEAD', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS']);
/** backend の入口。staticHandler はビルドのときに作る（force-static の）route.ts のためのもの */
const HANDLERS = new Set(['handler', 'staticHandler']);

/** import・export の名前を文字列で返す */
const nameOf = (node: ESTree.Identifier | ESTree.Literal) => (node.type === 'Identifier' ? node.name : String(node.value));

/** route.ts の HTTP メソッドは、app/_lib/backend から import した handler（または staticHandler）をそのまま渡す形でなければエラーにする */
export const requireBackend: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      route: 'route.ts の HTTP メソッドは `export const GET = handler` のように、app/_lib/backend の handler（ビルドのときに作るなら staticHandler）を渡すだけにしてください。処理は Hono のルートに書きます',
    },
  },
  /** route.ts だけを対象に検査を組み立てる */
  create(context) {
    if (!ROUTE_FILES.has(path.basename(context.filename))) return {};
    const handlerNames = new Set<string>();

    /** HTTP メソッドの名前を持つ宣言が、handler をそのまま渡す形かを返す */
    const isAllowedDeclaration = (declaration: ESTree.Declaration) => {
      if (declaration.type === 'FunctionDeclaration') return !HTTP_METHODS.has(declaration.id.name);
      if (declaration.type !== 'VariableDeclaration') return true;
      return declaration.declarations.every((declarator) => {
        if (declarator.id.type !== 'Identifier' || !HTTP_METHODS.has(declarator.id.name)) return true;
        return declaration.kind === 'const' && declarator.init?.type === 'Identifier' && handlerNames.has(declarator.init.name);
      });
    };

    return {
      /** backend から import した handler の、ファイル内での名前を覚える */
      ImportDeclaration(node) {
        if (!BACKEND_MODULE.test(String(node.source.value))) return;
        for (const specifier of node.specifiers) {
          if (specifier.type === 'ImportSpecifier' && HANDLERS.has(nameOf(specifier.imported))) handlerNames.add(specifier.local.name);
        }
      },
      /** 中身を確かめられない `export *` を報告する */
      ExportAllDeclaration(node) {
        context.report({ node, messageId: 'route' });
      },
      /** HTTP メソッドの export が、決まった形でなければ報告する */
      ExportNamedDeclaration(node) {
        const isAllowed = node.declaration
          ? isAllowedDeclaration(node.declaration)
          : node.specifiers.every(specifier => !HTTP_METHODS.has(nameOf(specifier.exported)));
        if (!isAllowed) context.report({ node, messageId: 'route' });
      },
    };
  },
};
