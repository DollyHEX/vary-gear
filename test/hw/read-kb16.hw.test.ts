// 本物の KB16 を読む（読むだけ）。VG_HW=1 のときだけ走る。
import { readFileSync, writeFileSync } from 'node:fs'
import { Transport } from '../../src/transport/transport'
import { readKeyboard } from '../../src/core/device'
import { exportVil } from '../../src/core/vil'
import { BridgePort, listBridge } from './bridge-port'

const yellow = readFileSync(new URL('../fixtures/kb16-yellow-default.vil', import.meta.url), 'utf8')

describe.skipIf(!process.env.VG_HW)('本物の KB16（読むだけ）', () => {
  it('つながっている子をぜんぶ読んで、.vil にする', async () => {
    const devs = await listBridge()
    expect(devs.length).toBeGreaterThan(0)
    for (const d of devs) {
      const port = new BridgePort(d.location)
      await port.ready
      const t = new Transport(port)
      const t0 = Date.now()
      const { state } = await readKeyboard(t)
      const ms = Date.now() - t0
      const vil = exportVil(state)
      // ふだん使いの子かもしれないので、private にだけ置く（コミットしない）
      writeFileSync(new URL(`../fixtures/private/read-${d.location}.vil`, import.meta.url), vil)
      console.log(d.location, state.def.name, 'layers', state.layers, 'uid', state.uid, `${ms}ms`, 'same-as-yellow:', vil === yellow)
      await t.close()
    }
  }, 120000)
})
