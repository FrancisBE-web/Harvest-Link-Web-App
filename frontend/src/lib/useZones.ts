import { useQuery } from '@tanstack/react-query';
import { publicApi } from '../api';

export function useZones() {
  return useQuery({
    queryKey: ['zones'],
    queryFn: ({ signal }) => publicApi.zones(signal),
    staleTime: 60 * 60_000,
  });
}
