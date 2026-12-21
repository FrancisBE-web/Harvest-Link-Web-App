import { getData, getPage, pathId, send } from '../client';
import type { BatchTerms, CreateBatchBody, Query, SupplierBatch, SupplierBatchSummary, UpdateBatchBody } from '../types';

const b = (id: string) => `/v1/supplier/batches/${pathId(id)}`;

export const supplierApi = {
  create: (body: CreateBatchBody) => send<SupplierBatch>('post', '/v1/supplier/batches', body),
  list: (q: Query<'/v1/supplier/batches', 'get'>, signal?: AbortSignal) =>
    getPage<SupplierBatchSummary>('/v1/supplier/batches', q, signal),
  terms: (q: Query<'/v1/supplier/batches/terms', 'get'>, signal?: AbortSignal) =>
    getData<BatchTerms>('/v1/supplier/batches/terms', q, signal),
  get: (id: string, signal?: AbortSignal) => getData<SupplierBatch>(b(id), undefined, signal),
  update: (id: string, body: UpdateBatchBody) => send<SupplierBatch>('patch', b(id), body),
  pause: (id: string) => send<SupplierBatch>('post', `${b(id)}/pause`),
  resume: (id: string) => send<SupplierBatch>('post', `${b(id)}/resume`),
  confirmSupply: (id: string) => send<SupplierBatch>('post', `${b(id)}/confirm-supply`),
  cancel: (id: string) => send<SupplierBatch>('post', `${b(id)}/cancel`),
};
