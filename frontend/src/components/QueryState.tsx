import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ApiError } from '../api';
import { EmptyState, ErrorBanner, PageSpinner } from './ui';

export function QueryState<T>({ query, children }: { query: UseQueryResult<T>; children: (data: T) => ReactNode }) {
  if (query.isPending) return <PageSpinner />;
  if (query.isError) {
    const err = ApiError.from(query.error);
    if (err.code === 'NOT_FOUND') return <EmptyState title="Not found">{err.message}</EmptyState>;
    return <ErrorBanner error={err} onRetry={() => void query.refetch()} title="Couldn't load this" />;
  }
  return <>{children(query.data)}</>;
}
