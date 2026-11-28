import { apiRequest } from './errorMonitor';

export interface DataPage<T> {
  items: T[];
  hasMore: boolean;
  nextCursor: string | null;
}

export async function fetchDataPage<T>(
  resource: string,
  parameters: Record<string, string | undefined> = {},
): Promise<DataPage<T> | null> {
  const query = new URLSearchParams({ resource, limit: '100' });
  Object.entries(parameters).forEach(([key, value]) => {
    if (value) query.set(key, value);
  });

  const result = await apiRequest<DataPage<T> & { connected: boolean }>(
    `/api/data?${query.toString()}`,
    undefined,
    `Load ${resource}`,
  );
  if (!result.ok || !result.data?.connected || !Array.isArray(result.data.items)) return null;

  return {
    items: result.data.items,
    hasMore: result.data.hasMore,
    nextCursor: result.data.nextCursor,
  };
}
