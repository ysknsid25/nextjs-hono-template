import * as v from 'valibot';
import { id } from '../atoms/id';

export const userId = v.pipe(id, v.nonEmpty(), v.brand('UserId'));
