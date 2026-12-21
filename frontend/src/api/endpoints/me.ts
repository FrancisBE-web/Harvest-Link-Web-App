import { getData, pathId, send } from '../client';
import type { CoordinatorContact, DataExport, DeviceSession, Profile, RequestBody } from '../types';

export const meApi = {
  profile: (signal?: AbortSignal) => getData<Profile>('/v1/me', undefined, signal),
  updateProfile: (body: RequestBody<'/v1/me', 'patch'>) => send<Profile>('patch', '/v1/me', body),
  deleteAccount: (body: RequestBody<'/v1/me', 'delete'>) => send<void>('delete', '/v1/me', body),
  changePassword: (body: RequestBody<'/v1/me/password', 'put'>) => send<void>('put', '/v1/me/password', body),
  exportData: () => getData<DataExport>('/v1/me/data'),
  sessions: (signal?: AbortSignal) => getData<DeviceSession[]>('/v1/me/sessions', undefined, signal),
  signOutDevice: (id: string) => send<void>('delete', `/v1/me/sessions/${pathId(id)}`),
  coordinator: (signal?: AbortSignal) => getData<CoordinatorContact | null>('/v1/me/coordinator', undefined, signal),
};
