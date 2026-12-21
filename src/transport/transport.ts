// SPDX-License-Identifier: GPL-2.0-or-later
// 1階（お話し係）の共通のかたち。WebHID・にせものの子・（テスト用の）橋は、どれもこれを満たす。
// 1通送って1通受ける。順番待ちの列で、同時に2通は送らない。

import { checkCommand } from './commands'

export const MSG_LEN = 32

export interface RawPort {
  /** 32バイトを1通送る */
  send(data: Uint8Array): Promise<void>
  /** 次に来る32バイトを待つ（来なければ timeoutMs で TimeoutError） */
  receive(timeoutMs: number): Promise<Uint8Array>
  close(): Promise<void>
  readonly productName: string
  readonly vendorId: number
  readonly productId: number
}

export class TimeoutError extends Error {
  constructor() {
    super('キーボードから返事がありません')
  }
}
export class DisconnectedError extends Error {
  constructor() {
    super('つながりが切れました')
  }
}

/** 順番待ちの列つきの送り係 */
export class Transport {
  private queue: Promise<unknown> = Promise.resolve()
  private closed = false
  /** 書いてよいか（「デバイスに保存」の係だけが true にする） */
  private writeDepth = 0
  private unlockDepth = 0
  readonly log: { dir: 'send' | 'recv'; hex: string }[] = []

  constructor(
    readonly port: RawPort,
    readonly timeoutMs = 1500,
    readonly retries = 2,
  ) {}

  get productName() {
    return this.port.productName
  }

  /** 1通送って、返事を待つ */
  request(bytes: number[] | Uint8Array): Promise<Uint8Array> {
    const data = new Uint8Array(MSG_LEN)
    data.set(bytes instanceof Uint8Array ? bytes.slice(0, MSG_LEN) : bytes.slice(0, MSG_LEN))
    // 関所：列に並ぶ前に確かめる
    checkCommand(data, this.writeDepth > 0, this.unlockDepth > 0)
    const job = this.queue.then(() => this.exchange(data))
    this.queue = job.catch(() => undefined)
    return job
  }

  private async exchange(data: Uint8Array): Promise<Uint8Array> {
    if (this.closed) throw new DisconnectedError()
    let lastErr: unknown
    for (let attempt = 0; attempt <= this.retries; attempt++) {
      try {
        await this.port.send(data)
        const r = await this.port.receive(this.timeoutMs)
        return r
      } catch (e) {
        lastErr = e
        if (e instanceof DisconnectedError) throw e
      }
    }
    throw lastErr instanceof Error ? lastErr : new TimeoutError()
  }

  /** この中だけ「書く命令」を通す */
  async withWrite<T>(fn: () => Promise<T>): Promise<T> {
    this.writeDepth++
    try {
      return await fn()
    } finally {
      this.writeDepth--
    }
  }

  /** この中だけ「鍵をあける命令」を通す（キーテスターの長押し案内） */
  async withUnlock<T>(fn: () => Promise<T>): Promise<T> {
    this.unlockDepth++
    try {
      return await fn()
    } finally {
      this.unlockDepth--
    }
  }

  async close() {
    this.closed = true
    await this.port.close()
  }
}
