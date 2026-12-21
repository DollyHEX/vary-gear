// 開発用：Mac の IOKit 橋（scripts/hidbridge）を通して本物のキーボードと話す。
// アプリ本体には入らない（テストだけ）。
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { TimeoutError, type RawPort } from '../../src/transport/transport'

const BIN = fileURLToPath(new URL('../../scripts/hidbridge/hidbridge', import.meta.url))

export class BridgePort implements RawPort {
  productName = 'bridge'
  vendorId = 0
  productId = 0
  private proc: ChildProcessWithoutNullStreams
  private lines: string[] = []
  private waiter: ((l: string) => void) | null = null
  ready: Promise<void>

  constructor(location: number, allowWriteKey = false) {
    const args = ['serve', String(location)]
    if (allowWriteKey) args.push('--allow-write-key')
    this.proc = spawn(BIN, args)
    const rl = createInterface({ input: this.proc.stdout })
    rl.on('line', (l) => {
      if (this.waiter) { const w = this.waiter; this.waiter = null; w(l) } else this.lines.push(l)
    })
    this.ready = this.next(5000).then((l) => { if (l !== 'READY') throw new Error('bridge: ' + l) })
  }

  private next(ms: number): Promise<string> {
    if (this.lines.length) return Promise.resolve(this.lines.shift()!)
    return new Promise((res, rej) => {
      const t = setTimeout(() => { this.waiter = null; rej(new TimeoutError()) }, ms)
      this.waiter = (l) => { clearTimeout(t); res(l) }
    })
  }

  private pending: Promise<string> | null = null
  async send(data: Uint8Array) {
    this.proc.stdin.write(Buffer.from(data).toString('hex') + '\n')
    this.pending = this.next(3000)
  }
  async receive(): Promise<Uint8Array> {
    const l = await this.pending!
    if (l.startsWith('ERR')) throw new Error(l)
    return new Uint8Array(Buffer.from(l, 'hex'))
  }
  async close() { this.proc.stdin.end(); this.proc.kill() }
}

export function listBridge(): Promise<{ location: number; name: string }[]> {
  return new Promise((res) => {
    const p = spawn(BIN, ['list'])
    let out = ''
    p.stdout.on('data', (d) => (out += d))
    p.on('close', () => res(out.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l))))
  })
}
