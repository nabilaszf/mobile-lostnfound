import { apiRequest } from './api';
import { NetworkException, UnauthorizedException } from './errors';
import { WriteQueueStorage } from './storage';

/**
 * FIFO offline write queue processor.
 * Stops safely on 401 or NetworkException without losing queued items.
 */
export async function syncPending(token) {
  if (!token) return { synced: 0, failed: 0, stoppedByAuth: true };

  let queue = await WriteQueueStorage.getAll();
  if (queue.length === 0) return { synced: 0, failed: 0, stoppedByAuth: false };

  let synced = 0;
  let failed = 0;
  const remaining = [...queue];

  for (let i = 0; i < queue.length; i++) {
    const entry = queue[i];
    if (entry.status === 'failed' && !entry.forceRetry) {
      continue;
    }

    try {
      await apiRequest(
        entry.path,
        {
          method: entry.method,
          body: JSON.stringify(entry.payload),
        },
        token,
        { idempotencyKey: entry.client_ref }
      );
      const idx = remaining.findIndex((q) => q.client_ref === entry.client_ref);
      if (idx !== -1) remaining.splice(idx, 1);
      synced += 1;
      await WriteQueueStorage.saveAll(remaining);
    } catch (err) {
      if (err instanceof NetworkException) {
        break;
      }
      if (err instanceof UnauthorizedException) {
        return { synced, failed, stoppedByAuth: true };
      }
      const idx = remaining.findIndex((q) => q.client_ref === entry.client_ref);
      if (idx !== -1) {
        remaining[idx] = {
          ...remaining[idx],
          status: 'failed',
          forceRetry: false,
          lastError: `[HTTP ${err?.status || 400}] ${err?.message || 'Gagal sinkron'}`,
        };
        await WriteQueueStorage.saveAll(remaining);
      }
      failed += 1;
    }
  }

  return { synced, failed, stoppedByAuth: false };
}
