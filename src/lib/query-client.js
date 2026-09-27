import { QueryClient } from '@tanstack/react-query';


export const queryClientInstance = new QueryClient({
	defaultOptions: {
		queries: {
			staleTime: 10000,
			refetchOnWindowFocus: true,
			refetchOnReconnect: true,
			refetchInterval: 60000,
			retry: 1,
		},
	},
});