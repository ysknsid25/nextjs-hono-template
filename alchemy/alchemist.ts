import * as creations from './creations';
import { formula, type Formula, type Substance } from './formula';
import * as recipes from './transmutations';
import * as values from './values';
import { understand as understandWith, type Understanding, understandOrFail } from './transmutations/understand';

/** 配合表のすべての物質に同じ作り方を当てはめ、物質の名前ごとの関数をそろえる */
const eachSubstance = <F>(make: (schema: Formula[keyof Formula]) => F) =>
  Object.fromEntries(Object.entries(formula).map(([key, schema]) => [key, make(schema)]));

const understand = eachSubstance(schema => (input: unknown) => understandWith(schema, input)) as {
  [K in keyof Formula]: (input: unknown) => Understanding<Substance<K>>;
};

/** 素の値から、1 つの素材・物を錬成する */
const transmuteFromRaw = eachSubstance(schema => (input: unknown) => understandOrFail(schema, input)) as {
  [K in keyof Formula]: (input: unknown) => Substance<K>;
};

const decompose = Object.fromEntries(Object.keys(creations).map(key => [key, (value: object) => ({ ...value })])) as {
  [K in keyof typeof creations]: (value: Substance<K>) => Substance<K>;
};

/** 理解・分解・錬成・構成情報・決まった値は、すべて錬金術師に聞く */
export const alchemist = { understand, decompose, transmute: { ...transmuteFromRaw, ...recipes }, formula, values } as const;
