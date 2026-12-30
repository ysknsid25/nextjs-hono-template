import * as v from 'valibot';
import { pathSegment } from '../molecules/path-segment';
import { userId } from '../molecules/user-id';

export const uid = v.pipe(v.intersect([userId, pathSegment]), v.brand('Uid'));
