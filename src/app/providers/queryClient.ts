import { ApiError } from '@/services/api';
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Repetir só ajuda em falhas de conexão ou do servidor.
      retry: (failures, error) =>
        failures < 1 &&
        !(error instanceof ApiError && error.status && error.status < 500),
      refetchOnWindowFocus: false,
    },
  },
});
