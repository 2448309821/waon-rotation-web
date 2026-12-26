import React, { useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronRight, MonitorSmartphone, Palette, SunMoon, Type, X } from 'lucide-react'
import { appearanceFor, designs } from './plannerView'

// Never put a personal design choice or a dismissed notice in the shared classroom state.
export function useAppearance(identity, scale) {
  const [preferences, setPreferences] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('waon-appearance-v1'))
      return stored && typeof stored === 'object' ? stored : {}
    } catch {
      return {}
    }
  })
  const [open, setOpen] = useState(() => new URLSearchParams(location.search).get('display') === '1')
  const [gateDesign, setGateDesign] = useState('classic')
  const { design, showNotice } = identity ? appearanceFor(preferences, identity) : { design: gateDesign }

  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.design = design
    root.style.setProperty('--ui-scale', scale / 100)
  }, [design, scale])

  function choose(id) {
    const updated = { ...preferences, [identity]: id }
    setPreferences(updated)
    try {
      localStorage.setItem('waon-appearance-v1', JSON.stringify(updated))
    } catch { /* This tab can still switch styles when storage is disabled. */ }
  }

  function close() {
    setOpen(false)
    const url = new URL(location.href)
    if (url.searchParams.has('display')) {
      url.searchParams.delete('display')
      window.history.replaceState(window.history.state, '', url)
    }
  }

  return {
    design, choose, open, show: () => setOpen(true), close,
    switchingUser: () => { setGateDesign(design); close() },
    showNotice,
  }
}

export function DisplayButton({ onClick }) {
  return <button type="button" className="display-link" onClick={onClick} aria-haspopup="dialog">
    <Palette size={19} />表示設定<ChevronRight size={17} />
  </button>
}

export function DesignNotice({ appearance, mobile }) {
  if (!appearance.showNotice) return null
  return <aside className="design-notice" aria-label="デザインのお知らせ">
    <button type="button" onClick={appearance.show} aria-haspopup="dialog">
      <Palette size={20} /><span><strong>新しいデザイン「モダン」「和風」</strong>
        <small>{mobile ? 'その他 → 表示設定' : 'メニュー → 表示設定'} で選べます</small></span>
      <ChevronRight size={18} />
    </button>
    <button type="button" aria-label="お知らせを閉じる" onClick={() => appearance.choose('classic')}><X size={18} /></button>
  </aside>
}

function Choices({ title, icon: Icon, choices, value, onChange }) {
  return <div className="look-row">
    <span><Icon size={19}/>{title}</span>
    <div role="group" aria-label={title}>
      {choices.map(([id, label]) => <button key={id} type="button" aria-pressed={id === value}
        onClick={() => onChange(id)}>{label}</button>)}
    </div>
  </div>
}

export function AppearanceDialog({ appearance, identity, theme, setTheme, textScale, setTextScale, uiMode, setUiMode, brandPicker }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    if (appearance.open && !ref.current.open) ref.current.showModal()
    if (!appearance.open && ref.current.open) ref.current.close()
  }, [appearance.open])
  return <dialog className="look-dialog" ref={ref} aria-labelledby="look-title"
    onCancel={appearance.close} onClick={event => {
      if (event.target === event.currentTarget) appearance.close()
    }}>
    <div>
      <header><h2 id="look-title">表示設定</h2>
        <button type="button" aria-label="表示設定を閉じる" onClick={appearance.close}><X size={20} /></button>
      </header>
      <h3>デザイン</h3>
      <div className="look-options" role="group" aria-label="デザイン">
        {designs.map(([key, label]) => (
          <button type="button" key={key} data-look={key} aria-pressed={appearance.design === key}
            onClick={() => appearance.choose(key)}>
            <span className="look-preview" aria-hidden="true"><i/><i/><i/><i/></span>
            {appearance.design === key && <Check className="look-check" size={19}/>}
            {label}
          </button>
        ))}
      </div>
      <p>デザインはこの端末のブラウザに、{identity}さんの設定として保存されます。</p>
      <Choices icon={SunMoon} title="外観" value={theme} onChange={setTheme}
        choices={[[ 'clay', 'ライト' ], [ 'night', 'ダーク' ], [ 'sakura', 'さくら' ]]} />
      <Choices icon={Type} title="文字サイズ" value={textScale} onChange={setTextScale}
        choices={[[100, '標準'], [120, '大きめ']]} />
      <Choices icon={MonitorSmartphone} title="画面" value={uiMode} onChange={setUiMode}
        choices={[[ 'auto', '自動' ], [ 'desktop', 'PC' ], [ 'mobile', 'スマホ' ]]} />
      {brandPicker}
      <button type="button" className="look-done" onClick={appearance.close}>完了</button>
    </div>
  </dialog>
}
