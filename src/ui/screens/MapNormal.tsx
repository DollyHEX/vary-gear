// SPDX-License-Identifier: GPL-2.0-or-later
// ふつうにマッピング：レイヤーのタブ・キーボードの絵・えらんだキーの係・保存
import { useEffect, useMemo, useRef, useState } from 'react'
import { t, useLang } from '../../i18n'
import type { LockStatus } from '../../core/write'
import { session, useSession, UNLOCK_POLL_MS, type Mode } from '../session'
import { DeviceBar, Mascot } from '../components/Chrome'
import { KeyboardView, type Box } from '../components/KeyboardView'
import { KeyEditor, KeyFaceView } from '../components/KeyEditor'
import { Icon } from '../components/Icon'
import { LoadVilButton } from './Paths'
import { faceOf, layerLabel, type FaceCtx } from '../keyface'
import { getSlot, isLayerEmpty, slotId, type SlotChange } from '../../core/keymap'
import { addressOf, buildAddresses, dialNumber } from '../../core/address'
import { isSafeMeaning, meaningOf, type Os } from '../../core/keycodes/friendly'
import type { Backup } from '../../core/checkpoint'

export function useFaceCtx(layer: number): FaceCtx | null {
  const s = useSession()
  if (!s.work || !s.codec) return null
  const os: Os = s.extra.layer_os?.[layer] === 'win' ? 'win' : 'mac'
  return { codec: s.codec, os, layout: s.hostLayout, layerNames: s.extra.layer_names ?? [], def: s.work.def }
}

export function LayerTabs() {
  const s = useSession()
  const work = s.work!
  return (
    <div className="vg-layer-tabs" role="tablist" aria-label={t('map.layer')}>
      {Array.from({ length: work.layers }, (_, l) => {
        const name = s.extra.layer_names?.[l]?.trim()
        const empty = isLayerEmpty(work, l)
        return (
          <button key={l} type="button" role="tab" aria-selected={s.layer === l} className={`vg-layer-tab ${empty && !name ? 'vg-layer-tab--empty' : ''}`} onClick={() => session.setLayer(l)}>
            <span className="vg-layer-tab-num">{t('map.layer')} {l}</span>
            <span className="vg-layer-tab-name">{name || '—'}</span>
          </button>
        )
      })}
    </div>
  )
}

export function LayerHead() {
  const s = useSession()
  const os: Os = s.extra.layer_os?.[s.layer] === 'win' ? 'win' : 'mac'
  return (
    <div className="vg-layer-head">
      <div className="vg-field">
        <label className="vg-field-label" htmlFor="vg-layer-name">{t('map.layerName')}（{t('map.layer')} {s.layer}）</label>
        <input id="vg-layer-name" className="vg-input vg-layer-name" value={s.extra.layer_names?.[s.layer] ?? ''} maxLength={40}
          placeholder={t('map.layerNamePlaceholder')} onChange={(e) => session.setLayerName(s.layer, e.target.value)} />
      </div>
      <div className="vg-field">
        <span className="vg-field-label">{t('map.osTag')}</span>
        <div className="vg-seg vg-os-switch">
          <button type="button" aria-pressed={os === 'mac'} onClick={() => session.setLayerOs(s.layer, 'mac')}>{t('map.osMac')}</button>
          <button type="button" aria-pressed={os === 'win'} onClick={() => session.setLayerOs(s.layer, 'win')}>{t('map.osWin')}</button>
        </div>
      </div>
      <div className="vg-field">
        <span className="vg-field-label">{t('map.hostLayout')}</span>
        <div className="vg-seg vg-host-layout">
          <button type="button" aria-pressed={s.hostLayout === 'jis'} onClick={() => session.setHostLayout('jis')}>{t('map.jis')}</button>
          <button type="button" aria-pressed={s.hostLayout === 'us'} onClick={() => session.setHostLayout('us')}>{t('map.us')}</button>
        </div>
      </div>
    </div>
  )
}

export function ModeSwitch() {
  const s = useSession()
  const modes: Mode[] = s.source === 'mock' ? ['demo', 'tester'] : ['draft', 'live', 'tester']
  return (
    <div className="vg-field vg-mode">
      <span className="vg-field-label">{t('mode.label')}</span>
      <div className="vg-seg">
        {modes.map((m) => (
          <button key={m} type="button" aria-pressed={s.mode === m} onClick={() => session.setMode(m)}>{t(`mode.${m}`)}</button>
        ))}
      </div>
      <p className="vg-mode-desc">{t(`mode.${s.mode}Desc`)}</p>
      {s.mode === 'tester' && <p className="vg-mode-desc vg-tester-warn">{t('mode.testerWarn')}</p>}
    </div>
  )
}

/** 変わったところの一覧 → OK で書く */
export function DiffDialog({ onClose }: { onClose: () => void }) {
  const s = useSession()
  const changes = session.pendingChanges()
  const [approved, setApproved] = useState<Record<string, boolean>>({})
  const addr = useMemo(() => buildAddresses(s.work!.def), [s.work])
  const ctxFor = (layer: number): FaceCtx => ({
    codec: s.codec!, os: s.extra.layer_os?.[layer] === 'win' ? 'win' : 'mac', layout: s.hostLayout,
    layerNames: s.extra.layer_names ?? [], def: s.work!.def,
  })
  const safe: SlotChange[] = []
  const needsOk: SlotChange[] = []
  for (const c of changes) (isSafeMeaning(meaningOf(c.after, s.codec!)) ? safe : needsOk).push(c)
  const chosen = [...safe, ...needsOk.filter((c) => approved[slotId(c.slot)])]
  const row = (c: SlotChange, withCheck: boolean) => {
    const ctx = ctxFor(c.slot.layer)
    const b = faceOf(c.before, ctx)
    const a = faceOf(c.after, ctx)
    const where = c.slot.kind === 'encoder' ? `${addressOf(addr, c.slot)}（${t(c.slot.dir ? 'map.dialRight' : 'map.dialLeft', { n: dialNumber(s.work!.def, c.slot.idx) })}）` : addressOf(addr, c.slot)
    return (
      <tr key={slotId(c.slot)}>
        {withCheck && (
          <td><input type="checkbox" aria-label={t('save.approve')} checked={!!approved[slotId(c.slot)]} onChange={(e) => setApproved({ ...approved, [slotId(c.slot)]: e.target.checked })} /></td>
        )}
        <td>{c.slot.layer}：{layerLabel(ctx, c.slot.layer)}</td>
        <td>{where}</td>
        <td>{b.big || t('map.empty')} <small>{b.small}</small></td>
        <td>→</td>
        <td><strong>{a.big || t('map.empty')}</strong> <small>{a.small}</small>{a.kind === 'macro' && <small>（{t('save.macroNotShown')}）</small>}</td>
      </tr>
    )
  }
  return (
    <div className="vg-dialog-backdrop" role="dialog" aria-modal="true" aria-labelledby="vg-diff-title">
      <div className="vg-dialog vg-diff-dialog">
        <h2 id="vg-diff-title">{t('save.diffTitle')}</h2>
        {changes.length === 0 && <p>{t('save.diffNone')}</p>}
        {safe.length > 0 && (
          <table className="vg-diff">
            <thead><tr><th>{t('map.layer')}</th><th>{t('map.address')}</th><th>{t('save.before')}</th><th /><th>{t('save.after')}</th></tr></thead>
            <tbody>{safe.map((c) => row(c, false))}</tbody>
          </table>
        )}
        {needsOk.length > 0 && (
          <>
            <h3>{t('save.needsOk')}</h3>
            <p className="vg-field-label">{t('save.needsOkDesc')}</p>
            <table className="vg-diff vg-diff--needs-ok">
              <thead><tr><th>{t('save.approve')}</th><th>{t('map.layer')}</th><th>{t('map.address')}</th><th>{t('save.before')}</th><th /><th>{t('save.after')}</th></tr></thead>
              <tbody>{needsOk.map((c) => row(c, true))}</tbody>
            </table>
          </>
        )}
        <p className="vg-field-label">{t('save.backupNote')}</p>
        <div className="vg-dialog-actions">
          <button type="button" className="vg-button" onClick={onClose}>{t('save.cancel')}</button>
          <button type="button" className="vg-button vg-button--primary vg-diff-confirm" disabled={chosen.length === 0 || !!s.busy || !!s.unlock}
            onClick={async () => { onClose(); await session.saveToDevice(chosen) }}>
            {t('save.confirm')}（{chosen.length}）
          </button>
        </div>
      </div>
    </div>
  )
}

export function BackupsDialog({ onClose }: { onClose: () => void }) {
  const [list, setList] = useState<Backup[] | null>(null)
  useEffect(() => { session.backups().then(setList) }, [])
  return (
    <div className="vg-dialog-backdrop" role="dialog" aria-modal="true" aria-labelledby="vg-backups-title">
      <div className="vg-dialog">
        <h2 id="vg-backups-title">{t('save.backups')}</h2>
        {list && list.length === 0 && <p>{t('save.noBackups')}</p>}
        <ul>
          {list?.map((b) => (
            <li key={b.id} className="vg-backup-item">
              {new Date(b.at).toLocaleString()}{' '}
              <button type="button" className="vg-button vg-button--small" onClick={() => session.downloadBackup(b)}>{t('save.backupDownload')}</button>{' '}
              <button type="button" className="vg-button vg-button--small" onClick={() => { session.restoreBackup(b); onClose() }}>{t('save.restore')}</button>
            </li>
          ))}
        </ul>
        <div className="vg-dialog-actions"><button type="button" className="vg-button" onClick={onClose}>{t('common.close')}</button></div>
      </div>
    </div>
  )
}

export function SaveBar() {
  const s = useSession()
  const [diff, setDiff] = useState(false)
  const [backups, setBackups] = useState(false)
  const pending = session.pendingChanges().length
  const gateMsg = !s.gate.ok ? 'save.notReady' : null
  return (
    <div className="vg-panel vg-savebar">
      <div className="vg-toolbar">
        <button type="button" className="vg-button vg-button--primary vg-save-device" disabled={!s.gate.ok || pending === 0 || !!s.busy || !!s.unlock || s.mode === 'tester'} onClick={() => setDiff(true)}>
          <Icon name="Heart" /> {t('save.device')}
        </button>
        <button type="button" className="vg-button vg-save-file" onClick={() => session.exportVilFile()}><Icon name="Download" /> {t('save.file')}</button>
        <LoadVilButton />
        <button type="button" className="vg-button vg-button--small" onClick={() => setBackups(true)}>{t('save.backups')}</button>
      </div>
      {pending > 0 && <p className="vg-mode-desc vg-pending">{t('map.unsaved', { n: pending })}</p>}
      {gateMsg && <p className="vg-mode-desc vg-gate">{t(gateMsg)}</p>}
      {s.busy && <p className="vg-mode-desc">{t(s.busy === 'backup' ? 'save.backingUp' : s.busy === 'writing' ? 'save.writing' : 'common.loading')}</p>}
      {diff && <DiffDialog onClose={() => setDiff(false)} />}
      {backups && <BackupsDialog onClose={() => setBackups(false)} />}
    </div>
  )
}

/** 鍵の案内が要るか（開いていても、とちゅうで止まった子には要る） */
function needsUnlock(lock: LockStatus | null): boolean {
  return !!lock && (!lock.unlocked || lock.inProgress)
}

/** activeOnly：開けているとちゅう（または、とちゅうで止まったとき）だけ出す */
export function LockGuide({ activeOnly = false }: { activeOnly?: boolean }) {
  const s = useSession()
  const box = useRef<HTMLDivElement>(null)
  if (!needsUnlock(s.lock) || (activeOnly && !s.unlock && !s.lock?.inProgress)) return null
  const u = s.unlock
  const holding = !!u && u.left < u.total
  const now = u
    ? holding ? t('lock.hold', { n: Math.max(1, Math.ceil((u.left * UNLOCK_POLL_MS) / 1000)) }) : t('lock.howto')
    : t(s.lock?.inProgress ? 'lock.replug' : 'lock.steps')
  const percent = u && u.total ? Math.round(((u.total - u.left) / u.total) * 100) : 0
  return (
    <div className="vg-notice vg-lock-guide" ref={box} tabIndex={-1}>
      <strong>{t('lock.title')}：{t('lock.locked')}</strong>
      <p className="vg-lock-now" role="status">{now}</p>
      {u ? (
        <>
          <div className="vg-lock-bar" role="progressbar" aria-label={t('lock.progress')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
            <div className="vg-lock-bar-fill" style={{ width: `${percent}%` }} />
          </div>
          <p className="vg-mode-desc">{t('lock.cancelNote')}</p>
        </>
      ) : (
        <>
          <button type="button" className="vg-button vg-button--primary vg-lock-start" onClick={async () => {
            const done = session.unlock()
            box.current?.focus()
            const ok = await done
            if (ok) session.toast('lock.unlocked', 'ok')
            else if (session.connected) session.toast('common.error', 'warn')
          }}>
            <Icon name="Unlock" /> {t('lock.open')}
          </button>
          {!s.lock?.inProgress && <p className="vg-mode-desc">{t('lock.beforeNote')} {t('lock.notNeeded')}</p>}
        </>
      )}
    </div>
  )
}

export function MapBoard({ addresses = false }: { addresses?: boolean }) {
  const s = useSession()
  const ctx = useFaceCtx(s.layer)
  const work = s.work!
  const addr = useMemo(() => buildAddresses(work.def), [work.def])
  if (!ctx) return null
  // 鍵の案内（LockGuide）が出ているあいだは、押すキーをいつも光らせる
  const lockKeys = new Set((s.lock && needsUnlock(s.lock) ? s.lock.keys : []).map((k) => `${k.row},${k.col}`))
  const keyClass = (b: Box) => {
    const id = slotId(b.slot)
    const out: string[] = []
    if (b.slot.kind === 'key' && s.pressed.has(`${b.slot.row},${b.slot.col}`)) out.push('vg-key--pressed')
    if (b.slot.kind === 'key' && lockKeys.has(`${b.slot.row},${b.slot.col}`)) out.push('vg-key--lock')
    if (s.device && getSlot(s.device, b.slot) !== getSlot(work, b.slot)) out.push('vg-key--changed')
    if (s.mismatches[id]) out.push('vg-key--mismatch')
    if (s.unsure[id]) out.push('vg-key--unsure')
    return out.join(' ')
  }
  const render = (b: Box) => {
    const f = faceOf(getSlot(work, b.slot), ctx)
    return (
      <>
        {addresses && <span className="vg-key-addr">{addressOf(addr, b.slot)}</span>}
        {b.slot.kind === 'encoder' && <span className="vg-key-dir" aria-hidden="true">{b.slot.dir === 0 ? '↺' : '↻'}</span>}
        <KeyFaceView face={f} />
      </>
    )
  }
  const label = (b: Box) => {
    const f = faceOf(getSlot(work, b.slot), ctx)
    return `${addressOf(addr, b.slot)} ${f.big} ${f.small}`
  }
  return (
    <div className="vg-keyboard-wrap">
      <KeyboardView def={work.def} layer={s.layer} layoutOptions={work.layoutOptions} renderKey={render} keyClass={keyClass} keyLabel={label}
        selected={s.selected} onSelect={(slot) => session.select(slot)} />
    </div>
  )
}

export function MapNormal() {
  useLang()
  const s = useSession()
  const ctx = useFaceCtx(s.layer)
  if (!s.work || !ctx) return null
  return (
    <section className="vg-map-screen">
      <DeviceBar step={3} />
      <h1 className="vg-page-title">{t('map.title')}</h1>
      <div className="vg-map">
        <div className="vg-map-left">
          <LayerTabs />
          <div className="vg-panel">
            <h2 className="vg-layer-title">{s.layer}：{layerLabel(ctx, s.layer)} <span className="vg-os-tag">{ctx.os === 'mac' ? t('map.osMac') : t('map.osWin')}</span></h2>
            <LayerHead />
          </div>
          <LockGuide />
          <MapBoard />
          <div className="vg-toolbar">
            <ModeSwitch />
            {s.source === 'device' && (
              <label className="vg-press-select">
                <input type="checkbox" checked={s.pressSelect} onChange={(e) => session.setPressSelect(e.target.checked)} /> {t('tester.press')}
                <span className="vg-mode-desc"> {t('tester.pressOn')}</span>
              </label>
            )}
          </div>
          <SaveBar />
        </div>
        <KeyEditor ctx={ctx} />
      </div>
      <Mascot />
    </section>
  )
}
