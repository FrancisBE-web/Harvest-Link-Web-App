import { getData, getPage, pathId, send } from '../client';
import type {
  CoordBatch,
  CoordBatchSummary,
  Dashboard,
  DeliveriesBody,
  DeliveriesResult,
  EventBody,
  Invite,
  IssueDetail,
  IssueSummary,
  ManagedUser,
  PaymentBody,
  Query,
  RequestBody,
  ResolveIssueBody,
  TransitionBody,
} from '../types';

const c = '/v1/coordinator';
const b = (id: string) => `${c}/batches/${pathId(id)}`;

export const coordinatorApi = {
  dashboard: (q: Query<'/v1/coordinator/dashboard', 'get'>, signal?: AbortSignal) =>
    getData<Dashboard>(`${c}/dashboard`, q, signal),
  batches: (q: Query<'/v1/coordinator/batches', 'get'>, signal?: AbortSignal) =>
    getPage<CoordBatchSummary>(`${c}/batches`, q, signal),
  batch: (id: string, signal?: AbortSignal) => getData<CoordBatch>(b(id), undefined, signal),
  transition: (id: string, body: TransitionBody) => send<CoordBatch>('post', `${b(id)}/transition`, body),
  recordDeliveries: (id: string, body: DeliveriesBody) => send<DeliveriesResult>('put', `${b(id)}/deliveries`, body),
  addEvent: (id: string, body: EventBody) => send<CoordBatch>('post', `${b(id)}/events`, body),
  batchShareText: (id: string) => getData<{ text: string }>(`${b(id)}/share-text`),
  weekShareText: (q: Query<'/v1/coordinator/share-text', 'get'>) => getData<{ text: string }>(`${c}/share-text`, q),
  issues: (q: Query<'/v1/coordinator/issues', 'get'>, signal?: AbortSignal) =>
    getPage<IssueSummary>(`${c}/issues`, q, signal),
  issue: (id: string, signal?: AbortSignal) => getData<IssueDetail>(`${c}/issues/${pathId(id)}`, undefined, signal),
  resolveIssue: (id: string, body: ResolveIssueBody) =>
    send<IssueDetail>('post', `${c}/issues/${pathId(id)}/resolve`, body),
  users: (q: Query<'/v1/coordinator/users', 'get'>, signal?: AbortSignal) =>
    getPage<ManagedUser>(`${c}/users`, q, signal),
  user: (id: string, signal?: AbortSignal) => getData<ManagedUser>(`${c}/users/${pathId(id)}`, undefined, signal),
  disableUser: (id: string, body: RequestBody<'/v1/coordinator/users/{id}/disable', 'post'>) =>
    send<ManagedUser>('post', `${c}/users/${pathId(id)}/disable`, body),
  enableUser: (id: string) => send<ManagedUser>('post', `${c}/users/${pathId(id)}/enable`),
  recordPayment: (reservationId: string, body: PaymentBody) =>
    send<CoordBatch>('put', `${c}/reservations/${pathId(reservationId)}/payment`, body),
  clearPayment: (reservationId: string) =>
    send<CoordBatch>('delete', `${c}/reservations/${pathId(reservationId)}/payment`),
  invites: (signal?: AbortSignal) => getData<Invite[]>(`${c}/invites`, undefined, signal),
  createInvite: (body: RequestBody<'/v1/coordinator/invites', 'post'>) => send<Invite>('post', `${c}/invites`, body),
  revokeInvite: (id: string) => send<void>('delete', `${c}/invites/${pathId(id)}`),
};
