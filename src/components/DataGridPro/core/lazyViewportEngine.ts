export interface LazyChunkRange {
  start: number;
  end: number;
}

export interface LazyIndexLookup {
  has: (index: number) => boolean;
}

export interface LazyHydratedSnapshot<R> {
  rows: R[];
  absIndices: number[];
  absIndexByRow: Map<R, number>;
}

/**
 * Builds a dense row array for TanStack Table alongside exact absolute index
 * mappings so viewport lazy rows without explicit `id` / `getRowId` keep their
 * true sparse row index as row identity.
 */
export function buildLazyHydratedSnapshot<R>(
  lazyRowMap: ReadonlyMap<number, R>,
): LazyHydratedSnapshot<R> {
  const rows: R[] = [];
  const absIndices: number[] = [];
  const absIndexByRow = new Map<R, number>();

  for (const [absIndex, row] of lazyRowMap.entries()) {
    rows.push(row);
    absIndices.push(absIndex);
    absIndexByRow.set(row, absIndex);
  }

  return { rows, absIndices, absIndexByRow };
}

/**
 * Computes contiguous, chunk-aligned missing row index ranges for MUI X Pro
 * Viewport Lazy Loading. Skips chunks that are already cached or in-flight.
 * Accepts any O(1) `.has(index)` container (Set or Map directly) plus an
 * optional `loadedChunkIds` fast-path set to avoid scanning already-complete chunks.
 */
export function computeMissingChunkRanges(params: {
  startIndex: number;
  endIndex: number;
  totalRowCount: number;
  chunkSize: number;
  loadedIndices: LazyIndexLookup;
  inFlightChunkIds: ReadonlySet<number>;
  loadedChunkIds?: ReadonlySet<number>;
}): { ranges: LazyChunkRange[]; chunkIds: number[] } {
  const {
    startIndex,
    endIndex,
    totalRowCount,
    chunkSize,
    loadedIndices,
    inFlightChunkIds,
    loadedChunkIds,
  } = params;

  if (totalRowCount <= 0 || chunkSize <= 0 || endIndex < startIndex) {
    return { ranges: [], chunkIds: [] };
  }

  const clampedStart = Math.max(0, Math.min(totalRowCount - 1, startIndex));
  const clampedEnd = Math.max(
    clampedStart,
    Math.min(totalRowCount - 1, endIndex),
  );

  const firstChunk = Math.floor(clampedStart / chunkSize);
  const lastChunk = Math.floor(clampedEnd / chunkSize);

  const missingChunkIds: number[] = [];

  for (let chunkId = firstChunk; chunkId <= lastChunk; chunkId += 1) {
    if (inFlightChunkIds.has(chunkId) || loadedChunkIds?.has(chunkId)) {
      continue;
    }
    const chunkStart = chunkId * chunkSize;
    const chunkEnd = Math.min(totalRowCount - 1, chunkStart + chunkSize - 1);
    let hasMissing = false;
    for (let idx = chunkStart; idx <= chunkEnd; idx += 1) {
      if (!loadedIndices.has(idx)) {
        hasMissing = true;
        break;
      }
    }
    if (hasMissing) {
      missingChunkIds.push(chunkId);
    }
  }

  if (missingChunkIds.length === 0) {
    return { ranges: [], chunkIds: [] };
  }

  // Coalesce contiguous missing chunk IDs into single start..end server requests
  const ranges: LazyChunkRange[] = [];
  let runStartChunk = missingChunkIds[0];
  let runEndChunk = missingChunkIds[0];

  for (let i = 1; i < missingChunkIds.length; i += 1) {
    const cid = missingChunkIds[i];
    if (cid === runEndChunk + 1) {
      runEndChunk = cid;
    } else {
      ranges.push({
        start: runStartChunk * chunkSize,
        end: Math.min(totalRowCount - 1, (runEndChunk + 1) * chunkSize - 1),
      });
      runStartChunk = cid;
      runEndChunk = cid;
    }
  }

  ranges.push({
    start: runStartChunk * chunkSize,
    end: Math.min(totalRowCount - 1, (runEndChunk + 1) * chunkSize - 1),
  });

  return { ranges, chunkIds: missingChunkIds };
}

/**
 * Returns chunk IDs fully covered by a fetched `[rangeStart .. rangeStart + fetchedLength - 1]` slice.
 */
export function collectCompletedChunkIds(params: {
  rangeStart: number;
  fetchedLength: number;
  chunkSize: number;
  totalRowCount: number;
}): number[] {
  const { rangeStart, fetchedLength, chunkSize, totalRowCount } = params;
  if (fetchedLength <= 0 || chunkSize <= 0 || totalRowCount <= 0) {
    return [];
  }
  const fetchedEnd = rangeStart + fetchedLength - 1;
  const firstChunk = Math.floor(rangeStart / chunkSize);
  const lastChunk = Math.floor(fetchedEnd / chunkSize);
  const completed: number[] = [];

  for (let cid = firstChunk; cid <= lastChunk; cid += 1) {
    const chunkStart = cid * chunkSize;
    const chunkEnd = Math.min(totalRowCount - 1, chunkStart + chunkSize - 1);
    if (rangeStart <= chunkStart && fetchedEnd >= chunkEnd) {
      completed.push(cid);
    }
  }
  return completed;
}

/**
 * Identifies active lazy-chunk request keys whose chunk span has scrolled
 * completely outside the active viewport plus a buffer margin.
 */
export function isChunkSpanOutsideViewport(params: {
  chunkStart: number;
  chunkEnd: number;
  viewportStartIndex: number;
  viewportEndIndex: number;
  chunkSize: number;
  bufferChunks?: number;
}): boolean {
  const {
    chunkStart,
    chunkEnd,
    viewportStartIndex,
    viewportEndIndex,
    chunkSize,
    bufferChunks = 1,
  } = params;
  if (chunkSize <= 0) return false;
  const activeFirstChunk = Math.max(
    0,
    Math.floor(Math.max(0, viewportStartIndex) / chunkSize) - bufferChunks,
  );
  const activeLastChunk =
    Math.floor(Math.max(0, viewportEndIndex) / chunkSize) + bufferChunks;
  return chunkEnd < activeFirstChunk || chunkStart > activeLastChunk;
}

/**
 * Merges a fetched slice `[start..start+rows.length-1]` into an immutable copy of the sparse row map.
 */
export function mergeLazyRowsIntoMap<R>(
  prevMap: ReadonlyMap<number, R>,
  start: number,
  rows: R[],
): Map<number, R> {
  const next = new Map(prevMap);
  for (let i = 0; i < rows.length; i += 1) {
    next.set(start + i, rows[i]);
  }
  return next;
}
