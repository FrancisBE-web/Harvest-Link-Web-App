import type { paths } from './schema';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
type Op<P extends keyof paths, M extends Method> = NonNullable<paths[P][M]>;
type SuccessResponse<O> = O extends { responses: infer R }
  ? R extends { 200: infer X }
    ? X
    : R extends { 201: infer X }
      ? X
      : R extends { 202: infer X }
        ? X
        : never
  : never;

export type ResponseData<P extends keyof paths, M extends Method> =
  SuccessResponse<Op<P, M>> extends { content: { 'application/json': { data: infer D } } } ? D : void;

export type RequestBody<P extends keyof paths, M extends Method> =
  Op<P, M> extends { requestBody?: { content: { 'application/json': infer B } } } ? B : never;

export type Query<P extends keyof paths, M extends Method> =
  Op<P, M> extends { parameters: { query?: infer Q } } ? NonNullable<Q> : never;

type Item<T> = T extends readonly (infer I)[] ? I : never;

export type Zone = Item<ResponseData<'/v1/zones', 'get'>>;
export type AuthSession = ResponseData<'/v1/auth/login', 'post'>;
export type Profile = ResponseData<'/v1/me', 'get'>;
export type Role = Profile['role'];
export type DeviceSession = Item<ResponseData<'/v1/me/sessions', 'get'>>;
export type CoordinatorContact = NonNullable<ResponseData<'/v1/me/coordinator', 'get'>>;
export type DataExport = ResponseData<'/v1/me/data', 'get'>;
export type InvitePreview = ResponseData<'/v1/auth/invites/preview', 'post'>;

export type MarketBatch = Item<ResponseData<'/v1/buyer/marketplace', 'get'>>;
export type MarketDay = Item<ResponseData<'/v1/buyer/marketplace/days', 'get'>>;
export type BuyerBatch = ResponseData<'/v1/buyer/batches/{id}', 'get'>;
export type ReservationSummary = Item<ResponseData<'/v1/buyer/reservations', 'get'>>;
export type ReservationDetail = ResponseData<'/v1/buyer/reservations/{id}', 'get'>;
export type TimelineItem = Item<ReservationDetail['timeline']>;
export type DisplayStatus = ReservationDetail['displayStatus'];
export type IssuePhotoUpload = ResponseData<'/v1/buyer/reservations/{id}/issue-photo-url', 'post'>;
export type IssueBody = RequestBody<'/v1/buyer/reservations/{id}/issues', 'post'>;
export type IssueCategory = IssueBody['category'];

export type SupplierBatchSummary = Item<ResponseData<'/v1/supplier/batches', 'get'>>;
export type SupplierBatch = ResponseData<'/v1/supplier/batches/{id}', 'get'>;
export type CreateBatchBody = RequestBody<'/v1/supplier/batches', 'post'>;
export type UpdateBatchBody = RequestBody<'/v1/supplier/batches/{id}', 'patch'>;
export type BatchTerms = ResponseData<'/v1/supplier/batches/terms', 'get'>;
export type BatchStatus = SupplierBatch['status'];
export type Crop = SupplierBatch['crop'];
export type Unit = SupplierBatch['unit'];

export type Dashboard = ResponseData<'/v1/coordinator/dashboard', 'get'>;
export type CoordBatchSummary = Item<ResponseData<'/v1/coordinator/batches', 'get'>>;
export type CoordBatch = ResponseData<'/v1/coordinator/batches/{id}', 'get'>;
export type CoordOrder = Item<CoordBatch['orders']>;
export type CoordEvent = Item<CoordBatch['events']>;
export type TransitionBody = RequestBody<'/v1/coordinator/batches/{id}/transition', 'post'>;
export type DeliveriesBody = RequestBody<'/v1/coordinator/batches/{id}/deliveries', 'put'>;
export type DeliveriesResult = ResponseData<'/v1/coordinator/batches/{id}/deliveries', 'put'>;
export type EventBody = RequestBody<'/v1/coordinator/batches/{id}/events', 'post'>;
export type IssueSummary = Item<ResponseData<'/v1/coordinator/issues', 'get'>>;
export type IssueDetail = ResponseData<'/v1/coordinator/issues/{id}', 'get'>;
export type ResolveIssueBody = RequestBody<'/v1/coordinator/issues/{id}/resolve', 'post'>;
export type ManagedUser = ResponseData<'/v1/coordinator/users/{id}', 'get'>;
export type PaymentBody = RequestBody<'/v1/coordinator/reservations/{id}/payment', 'put'>;
export type Invite = Item<ResponseData<'/v1/coordinator/invites', 'get'>>;

export type Page<T> = { data: T[]; nextCursor: string | null };
