import type { Rule } from 'eslint';
import type * as ESTree from 'estree';

/** メソッド呼び出しの式から、メソッド名を返す */
const methodName = (node: ESTree.Node | null | undefined) =>
  node?.type === 'CallExpression' && node.callee.type === 'MemberExpression' && node.callee.property.type === 'Identifier'
    ? node.callee.property.name
    : undefined;

/** 式が `v.pipe(…, v.brand(…))` の形かを返す */
const isBranded = (init: ESTree.Expression | null | undefined) =>
  init?.type === 'CallExpression' && methodName(init) === 'pipe' && methodName(init.arguments.at(-1) as ESTree.Node | undefined) === 'brand';

/** 素材は唯一の概念なので、export するものは `v.pipe(…, v.brand('…'))` でなければエラーにする */
export const requireBrand: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      brand: '素材は `export const 名前 = v.pipe(…, v.brand(\'…\'))` の形にし、最後にブランドを付けてください',
    },
  },
  /** ファイルごとの検査を組み立てる */
  create(context) {
    return {
      /** ブランドのない名前付き export を報告する */
      ExportNamedDeclaration(node) {
        const { declaration } = node;
        const isAllowed = declaration?.type === 'VariableDeclaration'
          && declaration.kind === 'const'
          && declaration.declarations.every(declarator => isBranded(declarator.init));
        if (!isAllowed) context.report({ node, messageId: 'brand' });
      },
      /** 素材では使わない default export を報告する */
      ExportDefaultDeclaration(node) {
        context.report({ node, messageId: 'brand' });
      },
    };
  },
};
