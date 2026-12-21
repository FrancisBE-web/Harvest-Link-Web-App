import { getData, getPage, pathId, send } from '../client';
import type {
  BuyerBatch,
  IssueBody,
  IssuePhotoUpload,
  MarketBatch,
  MarketDay,
  Query,
  RequestBody,
  ReservationDetail,
  ReservationSummary,
} from '../types';

const r = (id: string) => `/v1/buyer/reservations/${pathId(id)}`;

export const buyerApi = {
  marketplace: (q: Query<'/v1/buyer/marketplace', 'get'>, signal?: AbortSignal) =>
    getPage<MarketBatch>('/v1/buyer/marketplace', q, signal),
  marketplaceDays: (q: Query<'/v1/buyer/marketplace/days', 'get'>, signal?: AbortSignal) =>
    getData<MarketDay[]>('/v1/buyer/marketplace/days', q, signal),
  batch: (id: string, signal?: AbortSignal) => getData<BuyerBatch>(`/v1/buyer/batches/${pathId(id)}`, undefined, signal),
  reserve: (batchId: string, body: RequestBody<'/v1/buyer/batches/{id}/reservation', 'put'>) =>
    send<ReservationDetail>('put', `/v1/buyer/batches/${pathId(batchId)}/reservation`, body),
  cancelReservation: (batchId: string) => send<void>('delete', `/v1/buyer/batches/${pathId(batchId)}/reservation`),
  reservations: (q: Query<'/v1/buyer/reservations', 'get'>, signal?: AbortSignal) =>
    getPage<ReservationSummary>('/v1/buyer/reservations', q, signal),
  reservation: (id: string, signal?: AbortSignal) => getData<ReservationDetail>(r(id), undefined, signal),
  rolloverOptions: (id: string, signal?: AbortSignal) =>
    getData<MarketBatch[]>(`${r(id)}/rollover-options`, undefined, signal),
  rollover: (id: string, body: RequestBody<'/v1/buyer/reservations/{id}/rollover', 'post'>) =>
    send<ReservationDetail>('post', `${r(id)}/rollover`, body),
  release: (id: string) => send<void>('post', `${r(id)}/release`),
  confirmReceipt: (id: string) => send<ReservationDetail>('post', `${r(id)}/receipt`),
  issuePhotoUrl: (id: string, body: RequestBody<'/v1/buyer/reservations/{id}/issue-photo-url', 'post'>) =>
    send<IssuePhotoUpload>('post', `${r(id)}/issue-photo-url`, body),
  reportIssue: (id: string, body: IssueBody) => send<ReservationDetail>('post', `${r(id)}/issues`, body),
};
