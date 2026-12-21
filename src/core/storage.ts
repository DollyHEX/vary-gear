// SPDX-License-Identifier: GPL-2.0-or-later
// ブラウザの中にしまう係（IndexedDB）。使えないとき（テスト・プライベートモード）は、メモリにしまう。
// しまうのは、このパソコンの中だけ。どこにも送らない。

export interface KV {
  get<T>(key: string): Promise<T | undefined>
  set(key: string, value: unknown): Promise<void>
  del(key: string): Promise<void>
  keys(prefix?: string): Promise<string[]>
}

export class MemoryKV implements KV {
  private m = new Map<string, unknown>()
  async get<T>(key: string) { return structuredClone(this.m.get(key)) as T | undefined }
  async set(key: string, value: unknown) { this.m.set(key, structuredClone(value)) }
  async del(key: string) { this.m.delete(key) }
  async keys(prefix = '') { return [...this.m.keys()].filter((k) => k.startsWith(prefix)).sort() }
}

const DB = 'vary-gear'
const STORE = 'kv'

export class IdbKV implements KV {
  private db: Promise<IDBDatabase>
  constructor() {
    this.db = new Promise((res, rej) => {
      const req = indexedDB.open(DB, 1)
      req.onupgradeneeded = () => req.result.createObjectStore(STORE)
      req.onsuccess = () => res(req.result)
      req.onerror = () => rej(req.error)
    })
  }
  private async tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
    const db = await this.db
    return new Promise((res, rej) => {
      const r = fn(db.transaction(STORE, mode).objectStore(STORE))
      r.onsuccess = () => res(r.result as T)
      r.onerror = () => rej(r.error)
    })
  }
  get<T>(key: string) { return this.tx<T | undefined>('readonly', (s) => s.get(key)) }
  async set(key: string, value: unknown) { await this.tx('readwrite', (s) => s.put(value, key)) }
  async del(key: string) { await this.tx('readwrite', (s) => s.delete(key)) }
  async keys(prefix = '') {
    const all = await this.tx<IDBValidKey[]>('readonly', (s) => s.getAllKeys())
    return all.map(String).filter((k) => k.startsWith(prefix)).sort()
  }
}

let shared: KV | null = null
export function storage(): KV {
  if (!shared) {
    try {
      shared = typeof indexedDB !== 'undefined' ? new IdbKV() : new MemoryKV()
    } catch {
      shared = new MemoryKV()
    }
  }
  return shared
}
export function setStorage(kv: KV) { shared = kv }
