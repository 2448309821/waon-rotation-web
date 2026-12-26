import React from 'react'
import {
  CalendarCheck, CalendarDays, ChartColumn, ChevronRight, CircleUserRound, CloudCheck, Ellipsis,
  House, LockKeyhole, MessagesSquare, NotebookPen, Palette, SlidersHorizontal, UserRoundPen,
} from 'lucide-react'
export { default as Home } from './ClassroomHome'

const destinations = {
  home: ['ホーム', House],
  attendance: ['出席', CalendarCheck],
  attendanceStats: ['出席統計', ChartColumn],
  schedule: ['担当表', CalendarDays],
  sessions: ['各回設定', SlidersHorizontal],
  lessonReports: ['授業記録', NotebookPen],
  collab: ['伝言板・メモ', MessagesSquare],
  settings: ['管理設定', SlidersHorizontal],
  mobileMore: ['その他', Ellipsis],
}
const mobileNames = { lessonReports: '記録' }

function Brand({ logo }) {
  return <span className="ed-brand"><img alt="" src={logo} />Wawon</span>
}

export function EditionGate({ teachers, adminName, logo, onSelect }) {
  return <main className="ed-gate">
    <Brand logo={logo} />
    <h1>お名前を選んでください</h1>
    <div className="ed-list">
      {teachers.map(({ name }) => <button key={name} type="button" className="ed-line" onClick={() => onSelect(name)}>
        <CircleUserRound size={19}/><strong>{name}</strong>
        {name === adminName && <small>管理者</small>}
        <ChevronRight size={16} />
      </button>)}
    </div>
  </main>
}

export function Edition({ design, view, mobile, identity, isAdmin, navigate, switchIdentity, showDisplay,
  cloudStatus, cloudMessage, retry, isMonthLocked, unlockMonth, pager, logo, children }) {
  const group = ({ attendanceStats: 'attendance', sessions: 'schedule' })[view] || view
  const selected = mobile && ['collab', 'settings'].includes(group) ? 'mobileMore' : group
  const sections = ['home', 'attendance', 'schedule', 'lessonReports']
  if (mobile) sections.push('mobileMore')
  else {
    sections.push('collab')
    if (isAdmin) sections.push('settings')
  }
  const tabs = group === 'attendance' ? [['attendance', '出席入力'], ['attendanceStats', '出席統計']]
    : group === 'schedule' && isAdmin ? [['schedule', '担当表'], ['sessions', '各回設定']] : null
  const nav = <nav aria-label="メインメニュー" className="ed-nav">
    {sections.map(id => {
      const [name, Icon] = destinations[id]
      return <button type="button" key={id} aria-current={selected === id ? 'page' : undefined}
        onClick={() => navigate(id)}><Icon size={21}/>{mobile && mobileNames[id] || name}</button>
    })}
  </nav>
  const account = <button type="button" className="ed-account" title="お名前を選び直す"
    aria-label={identity + 'さん、お名前を選び直す'} onClick={switchIdentity}>
    {mobile ? identity.slice(0, 1) : <><CircleUserRound size={21}/>{identity} さん</>}
  </button>
  const display = <button type="button" className="ed-display" onClick={showDisplay}
    title="表示設定" aria-label="表示設定" aria-haspopup="dialog">
    <Palette size={20}/>{!mobile && '表示設定'}
  </button>
  const error = cloudStatus === 'error'
  return <div className={'edition ed-' + (mobile ? 'phone' : 'desk')}>
    {!mobile && <header className="ed-head">
      <Brand logo={logo}/>{nav}<div>{design === 'a' && display}{account}</div>
    </header>}
    <main className="edition-main">
      <div className="ed-title">
        {mobile && view === 'home' ? <Brand logo={logo}/> : <h1>{destinations[group][0]}</h1>}
        <div>
          {!error && !mobile && <span className="ed-sync" role="status" title={cloudMessage}>
            {cloudStatus === 'ready' && <CloudCheck size={17}/>}
            {cloudStatus === 'ready' ? '共有済み' : cloudStatus === 'saving' ? '保存中' : '接続中'}
          </span>}
          {view !== 'collab' && <button type="button" title="伝言板" aria-label="伝言板" onClick={() => navigate('collab')}>
            <MessagesSquare size={19}/>
          </button>}
          {(mobile || design === 'c') && display}
          {mobile && account}
        </div>
      </div>
      {error ? <div role="alert" className="ed-sync-error">{cloudMessage}
        {retry && <button type="button" onClick={retry}>再試行</button>}
      </div> : mobile && cloudStatus !== 'ready' && <small role="status" className="ed-mobile-sync">{cloudStatus === 'saving' ? '保存中' : '接続中'}</small>}
      {!['home', 'mobileMore'].includes(view) && <div className="ed-toolbar">
        {pager}
        {tabs && <nav aria-label="関連画面" className="ed-tabs">
          {tabs.map(([id, label]) => <button type="button" key={id} aria-current={view === id ? 'page' : undefined}
            onClick={() => navigate(id)}>{label}</button>)}
        </nav>}
        {isMonthLocked && ['settings', 'attendance'].includes(group) && <span className="ed-seal">
          <LockKeyhole size={15}/>担当表確定済み
          {isAdmin && <button type="button" onClick={unlockMonth}>ロック解除</button>}
        </span>}
      </div>}
      <div className="edition-content">{children}</div>
    </main>
    {mobile && nav}
  </div>
}

export function More({ navigate, isAdmin, showDisplay, switchIdentity }) {
  return <div className="ed-list">
    {['collab', 'attendanceStats', ...(isAdmin ? ['settings'] : [])].map(id => {
      const [title, Icon] = destinations[id]
      return <button type="button" key={id} className="ed-line" onClick={() => navigate(id)}>
        <Icon size={20}/><strong>{title}</strong><ChevronRight size={16}/>
      </button>
    })}
    <button type="button" className="ed-line" onClick={showDisplay}>
      <Palette size={20}/><strong>表示設定</strong><ChevronRight size={16}/>
    </button>
    <button type="button" className="ed-line" onClick={switchIdentity}>
      <UserRoundPen size={20}/><strong>お名前を選び直す</strong><ChevronRight size={16}/>
    </button>
  </div>
}
