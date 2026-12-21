import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { ApiError } from '../api';
import { toastFromOutside } from '../components/Toast';

declare module '@tanstack/react-query' {
  interface Register {
    defaultError: ApiError;
    mutationMeta: { silent?: boolean };
    queryMeta: { silent?: boolean };
  }
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => {
      if (query.meta?.silent) return;
      const e = ApiError.from(error);
      if (query.state.data !== undefined && e.code !== 'UNAUTHENTICATED' && e.code !== 'CANCELLED') {
        toastFromOutside(`Couldn't refresh: ${e.message}`, 'error');
      }
    },
  }),
  mutationCache: new MutationCache({
    onError: (error, _vars, _ctx, mutation) => {
      if (mutation.meta?.silent || mutation.options.onError) return;
      const e = ApiError.from(error);
      if (e.code !== 'UNAUTHENTICATED' && e.code !== 'CANCELLED') toastFromOutside(e.message, 'error');
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: true,
      retry: (failureCount, error) => {
        const e = ApiError.from(error);
        return e.isRetryable && failureCount < 2;
      },
      retryDelay: (attempt, error) => {
        const e = ApiError.from(error);
        if (e.retryAfterSeconds) return e.retryAfterSeconds * 1000;
        return Math.min(1000 * 2 ** attempt, 8000);
      },
    },
    mutations: { retry: false },
  },
});
