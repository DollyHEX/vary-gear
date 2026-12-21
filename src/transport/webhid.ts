// SPDX-License-Identifier: GPL-2.0-or-later
// WebHID でキーボードとお話しする係（Chrome・Edge）。

import { DisconnectedError, MSG_LEN, TimeoutError, type RawPort } from './transport'

// WebHID の型（TypeScript の標準にはまだない）
interface HIDInputReportEvent extends Event {
  readonly device: HIDDeviceLike
  readonly reportId: number
  readonly data: DataView
}
export interface HIDDeviceLike extends EventTarget {
  readonly opened: boolean
  readonly vendorId: number
  readonly productId: number
  readonly productName: string
  readonly collections: { usagePage?: number; usage?: number }[]
  open(): Promise<void>
  close(): Promise<void>
  sendReport(reportId: number, data: BufferSource): Promise<void>
}
interface HIDLike extends EventTarget {
  requestDevice(opts: { filters: { usagePage?: number; usage?: number; vendorId?: number }[] }): Promise<HIDDeviceLike[]>
  getDevices(): Promise<HIDDeviceLike[]>
}

export const RAW_HID_FILTER = { usagePage: 0xff60, usage: 0x61 }

export function getHid(): HIDLike | null {
  const n = (globalThis as { navigator?: { hid?: HIDLike } }).navigator
  return n && n.hid ? n.hid : null
}

export function hasWebHid(): boolean {
  return getHid() !== null
}

function isRawHid(d: HIDDeviceLike) {
  return d.collections.some((c) => c.usagePage === RAW_HID_FILTER.usagePage && c.usage === RAW_HID_FILTER.usage)
}

/** ブラウザの窓で子をえらんでもらう */
export async function requestDevice(): Promise<HIDDeviceLike | null> {
  const hid = getHid()
  if (!hid) return null
  const list = await hid.requestDevice({ filters: [RAW_HID_FILTER] })
  return list.find(isRawHid) ?? null
}

/** 前にえらんでもらった子（許可ずみ） */
export async function grantedDevices(): Promise<HIDDeviceLike[]> {
  const hid = getHid()
  if (!hid) return []
  return (await hid.getDevices()).filter(isRawHid)
}

export class WebHidPort implements RawPort {
  private inbox: Uint8Array[] = []
  private waiter: ((d: Uint8Array) => void) | null = null
  private gone = false
  private onDisconnect: (() => void)[] = []

  constructor(readonly device: HIDDeviceLike) {}

  get productName() {
    return this.device.productName
  }
  get vendorId() {
    return this.device.vendorId
  }
  get productId() {
    return this.device.productId
  }

  private handleReport = (ev: Event) => {
    const e = ev as HIDInputReportEvent
    const buf = new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength)
    const copy = new Uint8Array(MSG_LEN)
    copy.set(buf.slice(0, MSG_LEN))
    if (this.waiter) {
      const w = this.waiter
      this.waiter = null
      w(copy)
    } else {
      this.inbox.push(copy)
      if (this.inbox.length > 8) this.inbox.shift()
    }
  }

  private handleDisconnect = (ev: Event) => {
    const d = (ev as unknown as { device: HIDDeviceLike }).device
    if (d === this.device) {
      this.gone = true
      for (const f of this.onDisconnect) f()
    }
  }

  async open() {
    if (!this.device.opened) await this.device.open()
    this.device.addEventListener('inputreport', this.handleReport)
    getHid()?.addEventListener('disconnect', this.handleDisconnect)
  }

  whenDisconnected(f: () => void) {
    this.onDisconnect.push(f)
  }

  async send(data: Uint8Array): Promise<void> {
    if (this.gone) throw new DisconnectedError()
    this.inbox = [] // 前の返事の残りは捨てる（1通ずつのやりとりがずれないように）
    try {
      await this.device.sendReport(0, data.slice(0, MSG_LEN))
    } catch {
      throw this.gone ? new DisconnectedError() : new TimeoutError()
    }
  }

  receive(timeoutMs: number): Promise<Uint8Array> {
    if (this.gone) return Promise.reject(new DisconnectedError())
    const ready = this.inbox.shift()
    if (ready) return Promise.resolve(ready)
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => {
        this.waiter = null
        reject(this.gone ? new DisconnectedError() : new TimeoutError())
      }, timeoutMs)
      this.waiter = (d) => {
        clearTimeout(t)
        resolve(d)
      }
    })
  }

  async close() {
    this.device.removeEventListener('inputreport', this.handleReport)
    getHid()?.removeEventListener('disconnect', this.handleDisconnect)
    try {
      if (this.device.opened) await this.device.close()
    } catch {
      /* もう抜けているときは気にしない */
    }
  }
}
