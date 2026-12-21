import { getData } from '../client';
import type { Zone } from '../types';

export const publicApi = {
  zones: (signal?: AbortSignal) => getData<Zone[]>('/v1/zones', undefined, signal),
};
