import { QueryClient } from '@tanstack/react-query';

/**
 * TanStack Query caches every API response by its `queryKey`, so navigating back to a screen
 * shows data instantly while it refreshes in the background. After a mutation, call
 * `queryClient.invalidateQueries({ queryKey: [...] })` to refetch whatever changed.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});
