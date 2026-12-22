// SPDX-License-Identifier: GPL-2.0-or-later
// 画面ぜんぶの「いまの状態」と、ボタンを押したときの動き。
// デバイスとのお話しは transport/、データの決まりは core/ にまかせる。

import { useSyncExternalStore } from 'react'
import { Transport, TimeoutError, DisconnectedError } from '../transport/transport'
import { WebHidPort, hasWebHid, requestDevice } from '../transport/webhid'
import { MockKeyboard, MOCK_EXTRA, MOCK_PRODUCT_NAME, type MockOptions } from '../transport/mock/mock-device'
import { LANGS, onLangChange, t } from '../i18n'
import { readKeyboard, NotVialError } from '../core/device'
import { cloneState, diffKeys, getSlot, setSlot, slotId, type KeyboardState, type KeySlot, type SlotChange } from '../core/keymap'
import { applyVilKeys, codecFor, exportVil, parseVil, vilHasMacroContent, VilError, type VaryGearExtra } from '../core/vil'
import { storage } from '../core/storage'
import { fileStamp, listBackups, loadDraft, loadExtra, safeFileName, saveBackup, saveDraft, saveExtra, clearDraft, type Backup } from '../core/checkpoint'
import { checkChanges, PartialWriteError, readLockStatus, readMatrix, readSlot, reverseChanges, writeChanges, type LockStatus } from '../core/write'
import { saveFlag, saveGate, type SaveGate } from '../core/save-flag'
import { isSafeMeaning, meaningOf, type HostLayout, type Os } from '../core/keycodes/friendly'
import { codeToCombo, comboToCode, convertForOs, type ShortcutEntry } from '../core/keycodes/shortcut'
import type { KeycodeCodec } from '../core/keycodes/codec'
import { readAnswer, type AnswerResult } from '../core/ai-file'
import { downloadText } from './download'

export type Screen = 'top' | 'paths' | 'map' | 'words' | 'sheet' | 'guide' | 'terms' | 'privacy'
export type Mode = 'demo' | 'draft' | 'live' | 'tester'
export type SaveOutcome = 'ok' | 'some' | 'none'

export interface Toast {
  id: number
  key: string
  vars?: Record<string, string | number>
  kind: 'info' | 'ok' | 'warn' | 'error'
  undo?: boolean
}

export interface SessionState {
  screen: Screen
  busy: null | 'connecting' | 'reading' | 'writing' | 'backup'
  source: 'device' | 'mock' | null
  deviceName: string
  device: KeyboardState | null
  work: KeyboardState | null
  codec: KeycodeCodec | null
  extra: VaryGearExtra
  mode: Mode
  hostLayout: HostLayout
  layer: number
  selected: KeySlot | null
  toasts: Toast[]
  lastWrite: SlotChange[] | null
  gate: SaveGate
  firstPrompt: boolean
  /** OS を変えたときの「合わない」印 */
  mismatches: Record<string, ShortcutEntry>
  /** AI の答えで sure:false だったキー */
  unsure: Record<string, true>
  pressed: Set<string>
  lock: LockStatus | null
  /** 鍵を開けているとちゅう。left＝本体の「あと何回」、total＝はじめの数 */
  unlock: { left: number; total: number } | null
  pressSelect: boolean
  dark: boolean
  lastAnswer: AnswerResult | null
}

/** 鍵のあきぐあいを聞く間隔（ミリ秒）。100 より長く */
export const UNLOCK_POLL_MS = 120

/** 前に鍵を開けるとちゅうで止まったままの子 */
class UnlockStuckError extends Error {}

const initial: SessionState = {
  screen: 'top', busy: null, source: null, deviceName: '', device: null, work: null, codec: null,
  extra: {}, mode: 'draft', hostLayout: guessLayout(), layer: 0, selected: null, toasts: [], lastWrite: null,
  gate: { ok: false }, firstPrompt: false, mismatches: {}, unsure: {}, pressed: new Set(), lock: null, unlock: null,
  pressSelect: false, dark: loadDark(), lastAnswer: null,
}

function guessLayout(): HostLayout {
  try {
    const s = localStorage.getItem('vg-host-layout')
    if (s === 'jis' || s === 'us') return s
  } catch { /* なし */ }
  return typeof navigator !== 'undefined' && /^ja/i.test(navigator.language) ? 'jis' : 'us'
}
function loadDark(): boolean {
  try {
    const s = localStorage.getItem('vg-dark')
    if (s === '1') return true
    if (s === '0') return false
  } catch { /* なし */ }
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches
}

class Session {
  private s: SessionState = initial
  private listeners = new Set<() => void>()
  private transport: Transport | null = null
  private mock: MockKeyboard | null = null
  private toastSeq = 0
  private draftTimer: ReturnType<typeof setTimeout> | null = null
  private pollTimer: ReturnType<typeof setInterval> | null = null

  get = () => this.s
  subscribe = (f: () => void) => {
    this.listeners.add(f)
    return () => this.listeners.delete(f)
  }
  private set(patch: Partial<SessionState>) {
    this.s = { ...this.s, ...patch }
    for (const f of this.listeners) f()
  }

  /** テスト用：見学の子をそのまま返す */
  get mockDevice() {
    return this.mock
  }

  toast(key: string, kind: Toast['kind'] = 'info', vars?: Toast['vars'], undo = false) {
    const t: Toast = { id: ++this.toastSeq, key, kind, vars, undo }
    this.set({ toasts: [...this.s.toasts.slice(-3), t] })
    if (!undo) setTimeout(() => this.dismiss(t.id), kind === 'error' ? 9000 : 5000)
  }
  dismiss(id: number) {
    this.set({ toasts: this.s.toasts.filter((t) => t.id !== id) })
  }

  go(screen: Screen) {
    this.stopPolling()
    this.set({ screen, pressSelect: false })
    if (typeof window !== 'undefined') window.scrollTo?.(0, 0)
  }

  setDark(d: boolean) {
    try { localStorage.setItem('vg-dark', d ? '1' : '0') } catch { /* なし */ }
    this.set({ dark: d })
  }

  setHostLayout(l: HostLayout) {
    try { localStorage.setItem('vg-host-layout', l) } catch { /* なし */ }
    this.set({ hostLayout: l })
  }

  // ---------- つなぐ ----------

  /** 画面とファイル名に出すキーボードの名前。見学用の子だけ、いまのことばの名前にする */
  shownName(): string {
    const { source, deviceName } = this.s
    return source === 'mock' && deviceName === MOCK_PRODUCT_NAME ? t('connect.demoName') : deviceName
  }

  async connect() {
    if (!hasWebHid()) {
      this.toast('top.noHid', 'warn')
      return
    }
    this.set({ busy: 'connecting' })
    let dev
    try {
      dev = await requestDevice()
    } catch {
      dev = null
    }
    if (!dev) {
      this.set({ busy: null })
      this.toast('connect.cancelled', 'info')
      return
    }
    const port = new WebHidPort(dev)
    try {
      await port.open()
    } catch {
      this.set({ busy: null })
      this.toast('connect.openOther', 'error')
      return
    }
    port.whenDisconnected(() => this.lost())
    await this.begin(new Transport(port), 'device', port.productName)
  }

  async startDemo(opts?: MockOptions) {
    this.mock = new MockKeyboard(opts)
    this.mock.onDisconnect(() => this.lost())
    await this.begin(new Transport(this.mock), 'mock', this.mock.productName)
  }

  /** 見学用の子が、はじめから持っているレイヤーの名前を使っているか（自分のファイルを読みこんだら false） */
  private demoLayerNames = false

  /**
   * 見学用の子のレイヤー名を、いまのことばにする。はじめの名前のままの所だけ。
   * 自分で付けた名前と、本物のキーボードの名前にはさわらない。
   */
  private localizeDemoLayers(extra: VaryGearExtra): VaryGearExtra {
    const names = extra.layer_names
    if (!this.demoLayerNames || !names) return extra
    const next = names.map((name, i) => {
      const key = `connect.demoLayer${i}`
      return (i === 0 || i === 2) && LANGS.some((l) => t(key, undefined, l) === name) ? t(key) : name
    })
    return next.some((n, i) => n !== names[i]) ? { ...extra, layer_names: next } : extra
  }

  langChanged() {
    if (this.s.source !== 'mock') return
    const extra = this.localizeDemoLayers(this.s.extra)
    if (extra !== this.s.extra) this.set({ extra })
  }

  private async begin(t: Transport, source: 'device' | 'mock', name: string) {
    this.transport = t
    this.set({ busy: 'reading', source })
    try {
      const { state } = await readKeyboard(t)
      // 鍵を開けるとちゅうの子は、割り当てを聞いても答えない（送った通をそのまま返す）ので、読んだ中身を使わない
      if (await this.stuckUnlocking(t)) throw new UnlockStuckError()
      const uid = state.uid
      const kv = storage()
      let extra = await loadExtra(kv, uid)
      const first = !extra
      if (!extra) extra = source === 'mock' ? structuredClone(MOCK_EXTRA) : {}
      this.demoLayerNames = source === 'mock'
      extra = this.localizeDemoLayers(extra)
      let work = cloneState(state)
      const draft = await loadDraft(kv, uid)
      let restored = false
      if (draft && draft.keymap.length === state.layers) {
        work.keymap = draft.keymap
        work.encoders = draft.encoders
        restored = diffKeys(state, work).length > 0
        if (!restored) work = cloneState(state)
      }
      const gate = saveGate({ flag: saveFlag(), isMock: source === 'mock' })
      this.set({
        busy: null, device: state, work, codec: codecFor(state), extra, deviceName: name || state.def.name,
        mode: source === 'mock' ? 'demo' : 'draft', layer: 0, selected: null, gate,
        firstPrompt: first && source === 'device', screen: 'paths', mismatches: {}, unsure: {}, lastWrite: null,
      })
      this.toast('connect.isVial', 'ok')
      if (restored) this.toast('map.draftRestored', 'info')
      if (source === 'device') this.refreshLock()
    } catch (e) {
      const stuck = e instanceof UnlockStuckError || (!(e instanceof DisconnectedError) && await this.stuckUnlocking(t))
      await t.close().catch(() => {})
      this.transport = null
      this.set({ busy: null, source: null })
      if (stuck) this.toast('lock.replug', 'error')
      else if (e instanceof NotVialError) this.toast('connect.notVial', 'error')
      else if (e instanceof TimeoutError) this.toast('connect.timeout', 'error')
      else this.toast('connect.failed', 'error')
    }
  }

  /** テスト用：デバイスなしで、読みこんだ状態をそのまま画面に出す（書きこみはしない） */
  openForTest(state: KeyboardState, extra: VaryGearExtra = {}, screen: Screen = 'sheet') {
    this.transport = null
    this.set({
      ...initial, dark: this.s.dark, device: state, work: cloneState(state), codec: codecFor(state), extra,
      deviceName: state.def.name, source: 'mock', mode: 'demo', screen, gate: { ok: false, reason: 'notReady' },
    })
  }

  private lost() {
    if (!this.transport) return
    this.transport = null
    this.stopPolling()
    this.set({ ...initial, dark: this.s.dark, hostLayout: this.s.hostLayout, toasts: this.s.toasts })
    this.toast('connect.lost', 'warn')
  }

  async disconnect() {
    const t = this.transport
    const unlocking = !!this.s.unlock
    this.transport = null
    this.stopPolling()
    await t?.close().catch(() => {})
    this.set({ ...initial, dark: this.s.dark, hostLayout: this.s.hostLayout, toasts: [] })
    if (unlocking) this.toast('lock.replug', 'warn')
  }

  get connected() {
    return !!this.transport
  }

  // ---------- 下書き ----------

  private persistDraft() {
    const { work } = this.s
    if (!work) return
    if (this.draftTimer) clearTimeout(this.draftTimer)
    this.draftTimer = setTimeout(() => {
      saveDraft(storage(), { uid: work.uid, at: new Date().toISOString(), keymap: work.keymap, encoders: work.encoders }).catch(() => {})
    }, 400)
  }
  private persistExtra() {
    const { work, extra } = this.s
    if (work) saveExtra(storage(), work.uid, extra).catch(() => {})
  }

  select(slot: KeySlot | null) {
    this.set({ selected: slot })
  }
  setLayer(layer: number) {
    const sel = this.s.selected
    this.set({ layer, selected: sel ? { ...sel, layer } : null })
  }
  setMode(mode: Mode) {
    if (this.s.source === 'mock' && mode !== 'demo' && mode !== 'tester') return
    this.stopPolling()
    this.set({ mode })
    if (mode === 'tester') this.startPolling()
  }

  /** キーを入れる（画面の下書きへ。本番モードならすぐ書く） */
  async setKey(slot: KeySlot, code: number) {
    const { work } = this.s
    if (!work) return
    const next = cloneState(work)
    const before = getSlot(next, slot)
    if (before === code) return
    setSlot(next, slot, code)
    const mm = { ...this.s.mismatches }
    delete mm[slotId(slot)]
    const un = { ...this.s.unsure }
    delete un[slotId(slot)]
    this.set({ work: next, mismatches: mm, unsure: un })
    this.persistDraft()
    if (this.s.mode === 'live' && this.s.codec && isSafeMeaning(meaningOf(code, this.s.codec))) {
      await this.saveToDevice(this.pendingChanges().filter((c) => slotId(c.slot) === slotId(slot)))
    }
  }

  setNote(slot: KeySlot, text: string) {
    const notes = { ...(this.s.extra.notes ?? {}) }
    const v = text.slice(0, 200)
    if (v.trim()) notes[slotId(slot)] = v
    else delete notes[slotId(slot)]
    this.set({ extra: { ...this.s.extra, notes } })
    this.persistExtra()
  }
  setIcon(id: string, icon: string | null) {
    const icons = { ...(this.s.extra.icons ?? {}) }
    if (icon) icons[id] = icon
    else delete icons[id]
    this.set({ extra: { ...this.s.extra, icons } })
    this.persistExtra()
  }
  /** メモ・アイコンのファイルを読みこむ（同じキーボードのときだけ） */
  importMemo(ex: VaryGearExtra) {
    const cur = this.s.extra
    this.set({
      extra: {
        ...cur,
        notes: { ...(cur.notes ?? {}), ...(ex.notes ?? {}) },
        icons: { ...(cur.icons ?? {}), ...(ex.icons ?? {}) },
        layer_names: ex.layer_names ?? cur.layer_names,
        nickname: ex.nickname ?? cur.nickname,
      },
    })
    this.persistExtra()
  }
  setLayerName(layer: number, name: string) {
    const names = [...(this.s.extra.layer_names ?? [])]
    while (names.length <= layer) names.push('')
    names[layer] = name.slice(0, 40)
    this.set({ extra: { ...this.s.extra, layer_names: names } })
    this.persistExtra()
  }
  setApp(layer: number, app: string) {
    const apps = [...(this.s.extra.apps ?? [])]
    while (apps.length <= layer) apps.push('')
    apps[layer] = app.slice(0, 60)
    this.set({ extra: { ...this.s.extra, apps } })
    this.persistExtra()
  }
  setNickname(n: string) {
    this.set({ extra: { ...this.s.extra, nickname: n.slice(0, 60) } })
    this.persistExtra()
  }

  /** レイヤーの OS の札を変える：⌘⇄Ctrl をまとめて入れかえ、合わないキーに印 */
  setLayerOs(layer: number, os: Os) {
    const { work, codec } = this.s
    if (!work || !codec) return
    const from: Os = this.s.extra.layer_os?.[layer] === 'win' ? 'win' : 'mac'
    const list = [...(this.s.extra.layer_os ?? [])]
    while (list.length <= layer) list.push('mac')
    list[layer] = os
    if (from === os) {
      this.set({ extra: { ...this.s.extra, layer_os: list } })
      this.persistExtra()
      return
    }
    const next = cloneState(work)
    const mm = { ...this.s.mismatches }
    const visit = (slot: KeySlot) => {
      const code = getSlot(next, slot)
      if (code < 0) return
      const combo = codeToCombo(code, codec)
      if (!combo) return
      const r = convertForOs(combo, from, os)
      const c2 = comboToCode(r.combo, codec)
      if (c2 !== null && c2 !== code) setSlot(next, slot, c2)
      if (r.mismatch) mm[slotId(slot)] = r.mismatch
      else delete mm[slotId(slot)]
    }
    for (const k of next.def.keys) visit({ kind: 'key', layer, row: k.row, col: k.col })
    for (let i = 0; i < next.def.encoderCount; i++) for (const d of [0, 1]) visit({ kind: 'encoder', layer, idx: i, dir: d })
    this.set({ work: next, mismatches: mm, extra: { ...this.s.extra, layer_os: list } })
    this.persistDraft()
    this.persistExtra()
    this.toast('map.osSwitched', 'info')
  }

  pendingChanges(): SlotChange[] {
    const { device, work } = this.s
    if (!device || !work) return []
    return diffKeys(device, work)
  }

  discardDraft() {
    const { device } = this.s
    if (!device) return
    this.set({ work: cloneState(device), mismatches: {}, unsure: {} })
    clearDraft(storage(), device.uid).catch(() => {})
  }

  // ---------- デバイスに保存 ----------


  /** デバイスに書く仕事は、1つずつ順番に（重ならないように） */
  private queue: Promise<unknown> = Promise.resolve()
  private serial<T>(fn: () => Promise<T>): Promise<T> {
    const p = this.queue.then(fn, fn)
    this.queue = p.catch(() => {})
    return p
  }

  /** 書く。ok＝ぜんぶ入って確かめられた / some＝一部だけ・確かめられない / none＝なにも書いていない */
  saveToDevice(changes: SlotChange[]): Promise<SaveOutcome> {
    if (this.blockedByUnlock()) return Promise.resolve('none')
    return this.serial(() => this.saveNow(changes))
  }

  private async saveNow(wanted: SlotChange[]): Promise<SaveOutcome> {
    // 順番が来たときの、いまのデバイスの状態で考える
    const { device, gate, mode } = this.s
    const t = this.transport
    if (!device || !t || wanted.length === 0) return 'none'
    if (mode === 'tester') return 'none'
    if (!gate.ok) {
      this.toast('save.notReady', 'warn')
      return 'none'
    }
    // 「前の値」は、いまのデバイスの値にそろえる（下書きの値ではなく）
    const changes = wanted.map((c) => ({ ...c, before: getSlot(device, c.slot) })).filter((c) => c.before !== c.after)
    if (changes.length === 0) return 'none'
    try {
      checkChanges(device, changes) // おかしいものが1つでもあれば、なにも送らない
    } catch {
      this.toast('common.error', 'error')
      return 'none'
    }
    this.set({ busy: 'backup' })
    try {
      await saveBackup(storage(), device.uid, exportVil(device, this.s.extra), 'auto')
      this.set({ busy: 'writing' })
      const r = await writeChanges(t, device, changes)
      this.applyActual(r.actual, r.verified)
      if (!r.verified) this.toast('save.verifyFailed', 'error')
      else this.toast('save.wrote', 'ok', { n: changes.length }, true)
      const d = this.s.device
      if (d && diffKeys(d, this.s.work ?? d).length === 0) clearDraft(storage(), d.uid).catch(() => {})
      return r.verified ? 'ok' : r.actual.some((a) => a.after !== a.before) ? 'some' : 'none'
    } catch (e) {
      return this.afterWriteError(e, changes)
    }
  }

  /** 読みなおした本当の値で、デバイスの写しを作りなおす。
   *  「元に戻す」は、ぜんぶ確かめられたときだけ（前の保存の「元に戻す」ボタンは消す） */
  private applyActual(actual: SlotChange[], keepForUndo: boolean) {
    const cur = this.s.device
    if (!cur) return
    const nd = cloneState(cur)
    for (const a of actual) if (Number.isInteger(a.after) && a.after >= 0 && a.after <= 0xffff) setSlot(nd, a.slot, a.after)
    const done = actual.filter((a) => a.after !== a.before)
    this.set({
      device: nd, busy: null, lastWrite: keepForUndo && done.length ? done : null,
      toasts: this.s.toasts.filter((x) => !x.undo),
    })
  }

  /** 書くとちゅう・確かめるとちゅうで止まったら、送ったかもしれない分を読みなおして、写しを本物に合わせる */
  private async afterWriteError(e: unknown, changes: SlotChange[]): Promise<SaveOutcome> {
    this.set({ busy: null, lastWrite: null, toasts: this.s.toasts.filter((x) => !x.undo) })
    const reason = e instanceof PartialWriteError ? e.reason : e
    if (reason instanceof DisconnectedError) {
      this.lost()
      return 'some'
    }
    let outcome: SaveOutcome = 'none'
    const t = this.transport
    const device = this.s.device
    if (e instanceof PartialWriteError && t && device) {
      // 止まったときに送っていた1個も、入っているかもしれないので読む
      const maybe = changes.slice(0, Math.min(e.sent + 1, changes.length))
      const actual: SlotChange[] = []
      for (const c of maybe) {
        try { actual.push({ ...c, after: await readSlot(t, device, c.slot) }) } catch { /* 読めないところは、そのまま */ }
      }
      this.applyActual(actual, false)
      if (actual.some((a) => a.after !== a.before) || actual.length < maybe.length) outcome = 'some'
    }
    this.toast('common.error', 'error')
    return outcome
  }

  undoLast(): Promise<void> {
    if (this.blockedByUnlock()) return Promise.resolve()
    return this.serial(() => this.undoNow())
  }

  private async undoNow() {
    const last = this.s.lastWrite
    const { device } = this.s
    const t = this.transport
    if (!last || !device || !t) return
    // 書いた値のまま残っているところだけ、元に戻す
    const rev = reverseChanges(last).filter((c) => getSlot(device, c.slot) === c.before)
    this.set({ lastWrite: null, toasts: this.s.toasts.filter((x) => !x.undo) })
    if (rev.length === 0) return
    this.set({ busy: 'writing' })
    try {
      const r = await writeChanges(t, device, rev)
      const w = this.s.work
      if (w) {
        // 下書きは、書いた値のままのところだけ戻す（あとから変えたところは、そのまま）
        const nw = cloneState(w)
        for (const a of r.actual) if (getSlot(nw, a.slot) === a.before) setSlot(nw, a.slot, a.after)
        this.set({ work: nw })
        this.persistDraft()
      }
      this.applyActual(r.actual, false)
      if (!r.verified) this.toast('save.verifyFailed', 'error')
      else this.toast('save.undone', 'ok')
    } catch (e) {
      await this.afterWriteError(e, rev)
    }
  }

  async backups(): Promise<Backup[]> {
    const d = this.s.device
    return d ? listBackups(storage(), d.uid) : []
  }

  downloadBackup(b: Backup) {
    downloadText(`${safeFileName(this.shownName())}_backup_${b.at.slice(0, 16).replace(/[:T]/g, '')}.vil`, b.vil)
  }

  /** バックアップを読みこんで下書きへ（デバイスに入れるのは「デバイスに保存」で） */
  restoreBackup(b: Backup) {
    this.loadVilText(b.vil, true)
  }

  // ---------- ファイル ----------

  exportVilFile(): string | null {
    const { work, extra } = this.s
    if (!work) return null
    const name = `${safeFileName(extra.nickname || this.shownName() || work.def.name)}_${fileStamp()}.vil`
    downloadText(name, exportVil(work, extra))
    this.toast('save.savedFile', 'ok', { file: name })
    return name
  }

  loadVilText(text: string, quiet = false) {
    const { work } = this.s
    if (!work) return
    let vil
    try {
      vil = parseVil(text)
    } catch (e) {
      const code = e instanceof VilError ? e.message : 'not-json'
      this.toast(code === 'too-big' ? 'load.tooBig' : code === 'not-vil' ? 'load.notVil' : 'load.notJson', 'error')
      return
    }
    const { state, problems } = applyVilKeys(work, vil)
    const unknown = problems.filter((p) => p.code === 'unknown-name')
    if (problems.some((p) => p.code === 'uid-mismatch')) this.toast('load.uidMismatch', 'warn')
    if (unknown.length) this.toast('load.unknownNames', 'warn', { n: unknown.length, names: unknown.slice(0, 5).map((p) => p.value ?? p.where).join('、') })
    if (vilHasMacroContent(vil)) this.toast('load.hasMacro', 'info')
    if (vil.layout.length !== work.layers) this.toast('load.shapeDiff', 'info')
    const extra: VaryGearExtra = { ...this.s.extra }
    if (vil.uid === work.uid || !vil.uid) Object.assign(extra, vil.extra)
    else if (vil.extra.layer_names) extra.layer_names = vil.extra.layer_names
    // ほかのキーボードのファイルの名前は、使う人が付けたもの。見学中でも訳さない
    if (vil.uid !== work.uid && vil.extra.layer_names) this.demoLayerNames = false
    const n = diffKeys(work, state).length
    this.set({ work: state, extra, firstPrompt: false })
    this.persistDraft()
    this.persistExtra()
    if (!quiet) this.toast('load.loaded', 'ok', { n })
  }

  dismissFirst() {
    this.set({ firstPrompt: false })
  }

  // ---------- AI の答え ----------

  applyAnswer(text: string): AnswerResult | null {
    const { work, codec, extra, hostLayout } = this.s
    if (!work || !codec) return null
    // 本番モードでも、まだ書いていない下書きがあるときは、下書きに入れるだけにする
    const live = this.s.mode === 'live' && this.pendingChanges().length === 0
    const r = readAnswer(text, { state: work, codec, extra, layout: hostLayout })
    this.set({ lastAnswer: r })
    if (r.problems.length) return r
    const next = cloneState(work)
    for (const c of r.changes) setSlot(next, c.slot, c.after)
    const un: Record<string, true> = { ...this.s.unsure }
    for (const s of r.unsure) un[slotId(s)] = true
    const notes = { ...(extra.notes ?? {}) }
    this.set({ work: next, unsure: un, extra: { ...extra, notes } })
    this.persistDraft()
    if (live) {
      void this.saveToDevice(r.changes).then((o) => {
        if (o === 'ok') this.toast('ai.accepted', 'ok', { n: r.changes.length })
        else if (o === 'none') this.toast('ai.acceptedDraft', 'ok', { n: r.changes.length })
      })
    } else {
      this.toast('ai.acceptedDraft', 'ok', { n: r.changes.length })
    }
    return r
  }

  // ---------- 鍵・キーテスター ----------

  async refreshLock() {
    const t = this.transport
    if (!t) return
    try {
      this.set({ lock: await readLockStatus(t) })
    } catch { /* 古い子は答えないことがある */ }
  }

  /** 鍵を開けるとちゅうの本体は、書く命令も読む命令も聞かないので、保存をことわる */
  private blockedByUnlock(): boolean {
    if (!this.s.unlock && !this.s.lock?.inProgress) return false
    this.toast('lock.busy', 'warn')
    return true
  }

  private async stuckUnlocking(t: Transport): Promise<boolean> {
    try {
      return (await readLockStatus(t)).inProgress
    } catch {
      return false
    }
  }

  /** 鍵を開ける。始めたら、開くかつながりが切れるまで待つ
   *  （本体には「やめる」命令がなく、とちゅうでやめるとキーが打てないまま残るため） */
  unlock(): Promise<boolean> {
    const t = this.transport
    if (!t || this.s.unlock) return Promise.resolve(false)
    this.set({ unlock: { left: 0, total: 0 } })
    return this.serial(() => this.unlockNow(t))
  }

  private async unlockNow(t: Transport): Promise<boolean> {
    try {
      await t.withUnlock(async () => {
        // もう開いている子に始めさせると、開いているのに「とちゅう」で残ってしまうので、先に聞く
        const st = await readLockStatus(t)
        if (st.unlocked && !st.inProgress) return
        // 本当に終わったと聞けるまで「とちゅう」のあつかいにする（返事が来なくなっても、保存をことわりつづける）
        this.set({ lock: { ...st, inProgress: true } })
        await t.request([0xfe, 0x06])
        let misses = 0
        while (this.transport === t) {
          try {
            const r = await t.request([0xfe, 0x07])
            misses = 0
            if (r[0] === 1 && r[1] !== 1) break
            const total = Math.max(this.s.unlock?.total ?? 0, r[2])
            if (this.transport === t && (this.s.unlock?.left !== r[2] || this.s.unlock?.total !== total)) this.set({ unlock: { left: r[2], total } })
          } catch (e) {
            if (e instanceof DisconnectedError || ++misses >= 5) throw e
          }
          // 本体は、前の数えから 100ms をこえていないと、数をはじめに戻す。すこし長めに待つ
          await new Promise((res) => setTimeout(res, UNLOCK_POLL_MS))
        }
      })
      if (this.transport !== t) return false
      await this.refreshLock()
      return !!this.s.lock?.unlocked && !this.s.lock.inProgress
    } catch {
      // 返事が来なくなったとき：本体がとちゅうのままなら lock.inProgress が残り、保存はことわりつづける
      if (this.transport === t) await this.refreshLock()
      return false
    } finally {
      if (this.transport === t) this.set({ unlock: null })
    }
  }

  setPressSelect(on: boolean) {
    this.stopPolling()
    this.set({ pressSelect: on })
    if (on) this.startPolling()
  }

  private startPolling() {
    const t = this.transport
    const work = this.s.work
    if (!t || !work) return
    this.refreshLock()
    let busy = false
    this.pollTimer = setInterval(async () => {
      if (busy || !this.transport || this.s.unlock) return
      busy = true
      try {
        const pressed = await readMatrix(t, work.def.rows, work.def.cols)
        const prev = this.s.pressed
        const changed = pressed.size !== prev.size || [...pressed].some((k) => !prev.has(k))
        if (changed) {
          const patch: Partial<SessionState> = { pressed }
          if (this.s.pressSelect && pressed.size > 0) {
            const first = [...pressed].find((k) => !prev.has(k))
            if (first) {
              const [row, col] = first.split(',').map(Number)
              patch.selected = { kind: 'key', layer: this.s.layer, row, col }
            }
          }
          this.set(patch)
        }
      } catch { /* 1回くらい失敗してもつづける */ }
      busy = false
    }, 60)
  }
  private stopPolling() {
    if (this.pollTimer) clearInterval(this.pollTimer)
    this.pollTimer = null
    if (this.s.pressed.size) this.set({ pressed: new Set() })
  }
}

export const session = new Session()
onLangChange(() => session.langChanged())

export function useSession(): SessionState {
  return useSyncExternalStore(session.subscribe, session.get, session.get)
}
