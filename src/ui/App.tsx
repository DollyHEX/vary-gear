// SPDX-License-Identifier: GPL-2.0-or-later
import { useEffect } from 'react'
import { useLang } from '../i18n'
import { useSession } from './session'
import { Header, Footer, Toasts } from './components/Chrome'
import { Top } from './screens/Top'
import { Paths } from './screens/Paths'
import { MapNormal } from './screens/MapNormal'
import { MapWords } from './screens/MapWords'
import { Sheet } from './screens/Sheet'
import { Guide, Legal } from './screens/Docs'

export function App() {
  useLang()
  const s = useSession()
  useEffect(() => {
    document.documentElement.dataset.theme = s.dark ? 'dark' : 'light'
  }, [s.dark])
  const needsDevice = s.screen === 'paths' || s.screen === 'map' || s.screen === 'words' || s.screen === 'sheet'
  const screen = needsDevice && !s.work ? 'top' : s.screen
  return (
    <div className="vg-app">
      <Header />
      {/* 印刷から画面に戻っても、接続時の星をもう一度流さない */}
      {s.work && (
        <div className="vg-sparkle" aria-hidden="true" onAnimationEnd={(e) => { e.currentTarget.hidden = true }}>
          ✦　⋆　✧　✦　⋆
        </div>
      )}
      <main className="vg-main">
        {screen === 'top' && <Top />}
        {screen === 'paths' && <Paths />}
        {screen === 'map' && <MapNormal />}
        {screen === 'words' && <MapWords />}
        {screen === 'sheet' && <Sheet />}
        {screen === 'guide' && <Guide />}
        {screen === 'terms' && <Legal kind="terms" />}
        {screen === 'privacy' && <Legal kind="privacy" />}
      </main>
      <Footer />
      <Toasts />
    </div>
  )
}
