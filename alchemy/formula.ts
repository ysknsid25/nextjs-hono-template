import type * as v from 'valibot';
import * as creations from './creations';
import * as materials from './materials';

export const formula = { ...materials, ...creations };

export type Formula = typeof formula;

export type Substance<K extends keyof Formula> = v.InferOutput<Formula[K]>;

/** 理解する前の、ブランドのない形 */
export type Unrefined<K extends keyof Formula> = v.InferInput<Formula[K]>;
