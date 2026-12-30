import * as v from 'valibot';

export const id = v.pipe(v.string(), v.brand('Id'));
