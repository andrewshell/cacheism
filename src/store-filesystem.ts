import { randomUUID } from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { readFile, writeFile, rename, rm } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { Data } from './common.js';
import type { Store } from './store-memory.js';

const RETRY_LIMIT_MS = 2000;
const IN_USE_CODES = new Set(['EACCES', 'EBUSY', 'EPERM']);

export interface FilesystemStoreConfig {
  datadir: string;
}

async function mkdir(dirpath: string): Promise<void> {
  await fs.promises.mkdir(dirpath, { recursive: true });
}

async function retryWhileInUse<T>(operation: () => Promise<T>): Promise<T> {
  const deadline = Date.now() + RETRY_LIMIT_MS;
  for (;;) {
    try {
      return await operation();
    } catch (err) {
      if (!IN_USE_CODES.has((err as NodeJS.ErrnoException).code ?? '') || Date.now() >= deadline) {
        throw err;
      }
      await sleep(Math.random() * 20);
    }
  }
}

const pending = new Map<string, Promise<unknown>>();

// Windows refuses to replace a file while it is open. Operations in this process take turns,
// because steady reads would otherwise never leave a gap. Retries cover other processes.
async function withFile<T>(filename: string, operation: () => Promise<T>): Promise<T> {
  if (process.platform !== 'win32') {
    return operation();
  }
  const result = (pending.get(filename) ?? Promise.resolve()).then(() => retryWhileInUse(operation));
  const settled = result.catch(() => undefined);
  pending.set(filename, settled);
  await settled;
  if (pending.get(filename) === settled) {
    pending.delete(filename);
  }
  return result;
}

export function createFilesystemStore(config: FilesystemStoreConfig): Store {
  return {
    async get(cacheName: string): Promise<Data> {
      const filename = path.resolve(config.datadir, `${cacheName}.json`);
      const data = await withFile(filename, () => readFile(filename, 'utf8'));
      return Data.parse(data);
    },

    async set(data: Data): Promise<void> {
      const filename = path.resolve(config.datadir, `${data.cacheName}.json`);
      const dirname = path.dirname(filename);
      // Not derived from the entry name, which may already be at the filename length limit.
      const tempname = path.join(dirname, `.${randomUUID()}.tmp`);
      await mkdir(dirname);
      try {
        await writeFile(tempname, data.stringify(), 'utf8');
        await withFile(filename, () => rename(tempname, filename));
      } catch (err) {
        await rm(tempname, { force: true }).catch(() => undefined);
        throw err;
      }
    },

    async isset(cacheName: string): Promise<boolean> {
      const filename = path.resolve(config.datadir, `${cacheName}.json`);
      try {
        await fs.promises.access(filename);
        return true;
      } catch {
        return false;
      }
    },

    async unset(cacheName: string): Promise<void> {
      const filename = path.resolve(config.datadir, `${cacheName}.json`);
      await rm(filename, { force: true });
    }
  };
}

export default createFilesystemStore;
