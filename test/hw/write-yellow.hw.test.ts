// 本物の「イエローの KB16」にだけ書く（M5 の書きこみテスト）。VG_HW_WRITE=1 のときだけ走る。
// 守ること：
//  - 書く相手は、中身が見本（イエローデフォルト）と1バイトもちがわない子だけ。ほかの子には書かない
//  - 書く直前に、同じ場所の子をもう一度読んで、見本と同じか確かめる
//  - 書く前にバックアップ（private に置く・コミットしない）
//  - キー1個 → 確かめる → 元に戻す → ダイヤル1個 → 確かめる → 元に戻す → 最後にまるごと読んで見本と同じか確かめる
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { Transport } from '../../src/transport/transport'
import { readKeyboard } from '../../src/core/device'
import { exportVil } from '../../src/core/vil'
import { getSlot, type KeySlot, type SlotChange } from '../../src/core/keymap'
import { writeChanges, reverseChanges } from '../../src/core/write'
import { BridgePort, listBridge } from './bridge-port'

const yellow = readFileSync(new URL('../fixtures/kb16-yellow-default.vil', import.meta.url), 'utf8')
const PRIVATE = new URL('../fixtures/private/', import.meta.url)

async function readAt(location: number, allowWrite = false) {
  const port = new BridgePort(location, allowWrite)
  await port.ready
  const t = new Transport(port)
  const { state } = await readKeyboard(t)
  return { t, state, vil: exportVil(state) }
}

describe.skipIf(!process.env.VG_HW_WRITE)('イエローの KB16 にだけ書く', () => {
  it('バックアップ → キー1個 → 元に戻す → ダイヤル1個 → 元に戻す → 見本と同じ', async () => {
    const devs = await listBridge()
    const yellows: number[] = []
    for (const d of devs) {
      const { t, vil } = await readAt(d.location)
      await t.close()
      if (vil === yellow) yellows.push(d.location)
    }
    console.log('つながっている子', devs.map((d) => d.location), 'イエロー', yellows)
    expect(yellows.length).toBe(1)
    const loc = yellows[0]

    // 書く直前にもう一度、同じ場所の子が見本と同じか
    const { t, state, vil } = await readAt(loc, true)
    expect(vil).toBe(yellow)
    mkdirSync(PRIVATE, { recursive: true })
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    writeFileSync(new URL(`yellow-backup-${stamp}.vil`, PRIVATE), vil)

    const log: string[] = []
    const step = async (name: string, changes: SlotChange[]) => {
      const r = await writeChanges(t, state, changes)
      log.push(`${name}: written=${r.written} verified=${r.verified}`)
      expect(r.verified).toBe(true)
    }

    // キー1個（レイヤー0・行0・列0）→ F13（ふだん使わないキー）
    const key: KeySlot = { kind: 'key', layer: 0, row: 0, col: 0 }
    const keyChange: SlotChange[] = [{ slot: key, before: getSlot(state, key), after: 0x0068 }]
    await step('キー1個を変える', keyChange)
    await step('キー1個を元に戻す', reverseChanges(keyChange))

    // ダイヤル1個（レイヤー0・ダイヤル0・左まわし）→ F14
    const dial: KeySlot = { kind: 'encoder', layer: 0, idx: 0, dir: 0 }
    const dialChange: SlotChange[] = [{ slot: dial, before: getSlot(state, dial), after: 0x0069 }]
    await step('ダイヤル1個を変える', dialChange)
    await step('ダイヤル1個を元に戻す', reverseChanges(dialChange))
    await t.close()

    // 最後に、まるごと読んで見本と同じ
    const after = await readAt(loc)
    await after.t.close()
    log.push(`最後の中身が見本と同じ: ${after.vil === yellow}`)
    console.log(log.join('\n'))
    expect(after.vil).toBe(yellow)
  }, 180000)
})
