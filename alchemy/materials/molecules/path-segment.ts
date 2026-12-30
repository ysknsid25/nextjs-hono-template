import * as v from 'valibot';
import { id } from '../atoms/id';

export const pathSegment = v.pipe(id, v.regex(/^[^/]+$/), v.brand('PathSegment'));
