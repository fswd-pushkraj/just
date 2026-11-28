export interface CollectionDelta<T> {
  upserts: T[];
  deletedIds: string[];
}

export function getCollectionDelta<T extends { id: string }>(
  previous: T[],
  next: T[],
): CollectionDelta<T> {
  const previousById = new Map(previous.map(record => [record.id, record]));
  const nextIds = new Set(next.map(record => record.id));

  return {
    upserts: next.filter(record => {
      const previousRecord = previousById.get(record.id);
      return !previousRecord || JSON.stringify(previousRecord) !== JSON.stringify(record);
    }),
    deletedIds: previous
      .filter(record => !nextIds.has(record.id))
      .map(record => record.id),
  };
}

export function chunkCollectionDelta<T>(
  delta: CollectionDelta<T>,
  maxBatchSize = 100,
): CollectionDelta<T>[] {
  const batches: CollectionDelta<T>[] = [];
  const batchCount = Math.ceil(
    Math.max(delta.upserts.length, delta.deletedIds.length) / maxBatchSize,
  );

  for (let index = 0; index < batchCount; index += 1) {
    batches.push({
      upserts: delta.upserts.slice(index * maxBatchSize, (index + 1) * maxBatchSize),
      deletedIds: delta.deletedIds.slice(index * maxBatchSize, (index + 1) * maxBatchSize),
    });
  }

  return batches;
}
