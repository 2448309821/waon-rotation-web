import React, { useEffect, useRef, useState } from 'react'
import { CalendarDays, ChartColumn, Check, Ellipsis, Gauge, Link2, Minus, Plus, X } from 'lucide-react'
import { BEHAVIORS } from './schedule'
import { responses } from './plannerView'
import './attendance-views.css'

const dayType = s => s.closed ? 'やすみ' : s.eventLabel || (s.meeting ? '例会' : '通常')
const meaning = o => BEHAVIORS.find(b => b.value === o.behavior)?.label ?? o.behavior
const symbols = { yes: '○', maybe: '△', no: '×', meeting_only: '例', maybe_meeting: '△例' }
const common = ['yes', 'maybe', 'no']

function DayTotals({ rows, selected, onSelect }) {
  const columns = { yes: '出席', maybe: '予備', no: '欠席', meeting_only: '例会のみ' }
  if (rows.some(({ day, totals }) => !day.closed && totals.blank)) columns.blank = '未入力'
  return (
    <div className="av-scroll">
      <table aria-label="日別の出席">
        <thead><tr><th scope="col">日付</th>{Object.values(columns).map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{rows.map(({ day, totals }) => (
          <tr key={day.key}>
            <th scope="row"><button type="button" aria-pressed={selected === day.key} onClick={() => onSelect(day.key)}>{day.label}</button></th>
            {day.closed ? <td colSpan={Object.keys(columns).length}>やすみ</td> :
              Object.keys(columns).map(k => <td key={k}>{totals[k]}</td>)}
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}

function Register({ data, rows, onPick, selected, onSelect }) {
  const { monthTeachers, effectiveTeacher, identity, isAdmin, handleSelectTeacher, isMonthLocked, attendance, statusOptions } = data
  return (
    <div className="av-scroll">
      <table className="av-register" aria-label="先生別の出席簿">
        <thead><tr>
          <th scope="col">先生</th>
          {rows.map(({ day }) => <th key={day.key} scope="col">
            <button type="button" aria-pressed={selected === day.key} onClick={() => onSelect(day.key)}>
              {day.label}{day.type !== 'normal' && <small>{dayType(day)}</small>}
            </button>
          </th>)}
        </tr></thead>
        <tbody>{monthTeachers.map(({ name }) => (
          <tr key={name} className={name === (onPick ? effectiveTeacher : identity) ? 'av-highlight' : ''}>
            <th scope="row">{onPick && isAdmin ? <button type="button" onClick={() => handleSelectTeacher(name)}>{name}</button> : name}</th>
            {rows.map(({ day }) => {
              const id = attendance[name]?.[day.key]
              const option = statusOptions.find(o => o.id === id)
              const text = day.closed ? '休' : option ? symbols[option.id] ?? option.label : day.eventLabel ? '×' : '–'
              const label = name + ' ' + day.label + ' ' + (day.closed ? 'やすみ' : option?.label ?? (day.eventLabel ? '未回答（欠席扱い）' : '未入力'))
              const editable = onPick && !day.closed && !isMonthLocked && (isAdmin || identity === name)
              return <td key={day.key} title={label}>{editable ?
                <button type="button" aria-label={label} aria-haspopup="dialog" onClick={() => onPick(name, day)}>{text}</button>
                : <span aria-label={label}>{text}</span>}</td>
            })}
          </tr>
        ))}</tbody>
        <tfoot><tr><th scope="row">出席</th>{rows.map(({ day, totals }) => <td key={day.key}>{day.closed ? '–' : totals.yes}</td>)}</tr></tfoot>
      </table>
    </div>
  )
}

function AnswerDialog({ name, day, data, close }) {
  const ref = useRef(null)
  useEffect(() => {
    const modal = ref.current
    modal.showModal()
    return () => modal.close()
  }, [])
  const value = data.attendance[name]?.[day.key]
  return (
    <dialog ref={ref} aria-labelledby="av-dialog-title" onCancel={close} className="av-dialog">
      <div className="av-heading">
        <h2 id="av-dialog-title">{name} さん　{day.label}（土）</h2>
        <button type="button" aria-label="閉じる" onClick={close}><X size={20} /></button>
      </div>
      <p>{dayType(day)}{day.specialNote && '　' + day.specialNote}</p>
      {data.attendanceOptions(day).map(o => (
        <button type="button" key={o.id} aria-pressed={value === o.id}
          onClick={() => { data.handleStatusChange(day.key, o.id); close() }}>
          <strong>{o.label}</strong>{!day.eventLabel && <small>{meaning(o)}</small>}
        </button>
      ))}
    </dialog>
  )
}

function DayEntry({ day, data, disabled, onPick, onSelect }) {
  const { attendance, attendanceOptions, effectiveTeacher, handleStatusChange, assignedClassesFor, schedule, isMonthLocked, memos } = data
  const id = attendance[effectiveTeacher]?.[day.key]
  const options = attendanceOptions(day)
  const quick = common.map(key => options.find(o => o.id === key)).filter(Boolean)
  const current = options.find(o => o.id === id)?.label
  const assigned = assignedClassesFor(schedule.find(s => s.key === day.key) ?? {}, effectiveTeacher)
  const change = value => {
    onSelect(day.key)
    handleStatusChange(day.key, value)
  }
  return (
    <div className="av-day">
      <div>
        <strong>{day.label} <small>土</small></strong>　<small>{dayType(day)}</small>
        {!day.closed && <small className="av-description">
          {current || (day.eventLabel ? '未回答（欠席扱い）' : '未入力')}
          {!day.eventLabel && ' ・ ' + (isMonthLocked ? '確定担当：' : '担当案：') + (assigned.join(' / ') || 'なし')}
        </small>}
      </div>
      {!day.closed && (day.meeting ? (
        <select aria-label={day.label + ' の出席'} value={id ?? ''} disabled={disabled} onChange={e => change(e.target.value)}>
          <option value="" disabled>未入力</option>
          {options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      ) : (
        <div className="av-quick" role="group" aria-label={day.label + ' の出席'}>
          {quick.map(o => <button key={o.id} type="button" aria-pressed={id === o.id} disabled={disabled}
            aria-label={day.label + ' ' + o.label} title={day.eventLabel ? o.label : meaning(o)}
            onClick={() => change(o.id)}>{o.label}</button>)}
          {options.length > quick.length && <button type="button" disabled={disabled} aria-pressed={!!current && !common.includes(id)}
            aria-label={day.label + ' その他の出席状態'} aria-haspopup="dialog" title="その他の出席状態" onClick={() => onPick(effectiveTeacher, day)}>
            <Ellipsis size={19} />
          </button>}
        </div>
      ))}
      {(day.specialNote || memos[day.key]) && <small className="av-note">{[day.specialNote, memos[day.key]].filter(Boolean).join('\n')}</small>}
    </div>
  )
}

function Limit({ data, teacher }) {
  const { identity, isAdmin, isMonthLocked, setTeacherMonthlyLimit, schedule, assignedClassesFor } = data
  const count = schedule.filter(s => assignedClassesFor(s, teacher.name).length > 0).length
  return (
    <label className="av-limit">
      <Gauge size={21} />
      <span>{teacher.name}　担当上限<small className="av-description">今月の担当 {count} 回</small></span>
      <input type="number" inputMode="numeric" min="0" max="31" value={teacher.maxMonthlyAssignments ?? ''}
        aria-label={teacher.name + ' 担当上限'} placeholder="なし" disabled={teacher.name !== identity && (!isAdmin || isMonthLocked)}
        onChange={e => setTeacherMonthlyLimit(teacher.name, e.target.value)} />
    </label>
  )
}

function Progress({ data }) {
  const { sessions, monthTeachers, attendance, statusOptions, isAdmin, copyTeacherLink, copiedLink } = data
  const days = sessions.filter(day => !day.closed)
  return (
    <section>
      <h2>入力状況</h2>
      <div className="av-scroll">
        <table aria-label="先生別の入力状況">
          <thead><tr><th scope="col">先生</th><th scope="col">入力済み</th><th scope="col">不足</th>
            <th scope="col">既定出欠</th>{isAdmin && <th scope="col">先生別リンク</th>}</tr></thead>
          <tbody>{monthTeachers.map(({ name, defaultStatus }) => {
            const answered = days.filter(day => attendance[name]?.[day.key] != null).length
            const copy = copiedLink === name ? 'コピー済み' : 'リンクをコピー'
            return <tr key={name}>
              <th scope="row">{name}</th><td>{answered}/{days.length}</td><td>{days.length - answered}</td>
              <td>{statusOptions.find(o => o.id === defaultStatus)?.label ?? defaultStatus}</td>
              {isAdmin && <td><button type="button" title={copy} aria-label={name + ' ' + copy} onClick={() => copyTeacherLink(name)}>
                {copiedLink === name ? <Check size={18} /> : <Link2 size={18} />}
              </button></td>}
            </tr>
          })}</tbody>
        </table>
      </div>
    </section>
  )
}

function Counter({ label, value, disabled, onChange }) {
  return <div className="av-step">
    <button type="button" disabled={disabled || value <= 0} aria-label={label + 'を減らす'} onClick={() => onChange(value - 1)}><Minus size={16} /></button>
    <strong>{value}</strong>
    <button type="button" disabled={disabled} aria-label={label + 'を増やす'} onClick={() => onChange(value + 1)}><Plus size={16} /></button>
  </div>
}

function Headcount({ data, day, edit, onSelect }) {
  const { identity, schedule, getAttendanceCounts, getSessionClasses, setStudentCount, setVolunteerOverride } = data
  const lesson = schedule.find(s => s.key === day.key)
  const counts = getAttendanceCounts(day.key)
  const classes = getSessionClasses(day)
  const counter = (label, value, onChange) => edit
    ? <Counter label={day.label + ' ' + label} value={value} disabled={!identity} onChange={onChange} />
    : value + ' 名'
  return (
    <section>
      <div className="av-heading">
        <h2>参加人数</h2>
        <select aria-label="参加人数の日付" value={day.key} onChange={e => onSelect(e.target.value)}>
          {data.sessions.map(s => <option key={s.key} value={s.key}>{s.label}（土）{dayType(s)}</option>)}
        </select>
      </div>
      {day.closed ? <p>わをん休み</p> : !lesson ? <p>担当表を取得できませんでした。</p> : (
        <div className="av-scroll">
          <table aria-label={day.label + ' の参加人数'}>
            <thead><tr><th scope="col">クラス</th><th scope="col">学習者</th><th scope="col">担当</th></tr></thead>
            <tbody>
              {classes.map(cls => <tr key={cls}>
                <th scope="row">{cls}</th>
                <td>{counter(cls, counts.byClass[cls], n => setStudentCount(day.key, cls, n))}</td>
                <td>{lesson.assignments?.[cls] || '–'}</td>
              </tr>)}
              <tr><th scope="row">学習者計</th><td colSpan={2}>{counts.studentTotal} 名</td></tr>
              <tr><th scope="row">ボランティア</th><td colSpan={2}>
                {counter('ボランティア', counts.volunteer, n => setVolunteerOverride(day.key, n))}
              </td></tr>
            </tbody>
            <tfoot><tr><th scope="row">合計</th><td colSpan={2}>{counts.total} 名</td></tr></tfoot>
          </table>
        </div>
      )}
    </section>
  )
}

function AttendanceLayout({ data, stats = false }) {
  const { variant, mobile, identity, isAdmin, isMonthLocked, sessions, effectiveTeacher, monthTeachers,
    handleSelectTeacher, navigate, memos, statusOptions } = data
  const [selected, onSelect] = useState(() => sessions.find(d => !d.closed)?.key ?? sessions[0]?.key)
  const [picker, setPicker] = useState(null)
  const day = sessions.find(s => s.key === selected) ?? sessions[0]
  const teacher = monthTeachers.find(t => t.name === effectiveTeacher)
  const rows = responses(data)
  const ledger = variant === 'c'
  const totals = <DayTotals {...{ rows, selected, onSelect }} />
  const onPick = (name, session) => {
    handleSelectTeacher(name)
    onSelect(session.key)
    setPicker({ name, key: session.key })
  }
  const statusLocked = !teacher || isMonthLocked || (!isAdmin && identity !== effectiveTeacher)
  const toStats = <button type="button" className="av-go" onClick={() => navigate('attendanceStats')}><ChartColumn size={18} />出席統計を見る</button>
  if (!day) return <p>今月の予定はありません。</p>
  const assigned = data.assignedClassesFor(data.schedule.find(s => s.key === day.key) ?? {}, effectiveTeacher)
  return (
    <div className={'av-layout' + (ledger ? ' av-ledger' : '') + (mobile ? ' av-phone' : '')}>
      <div className="av-column">
        {stats ? <>
          <section><h2>日別の出席</h2>{totals}</section>
          <section>
            <div className="av-heading"><h2>先生別</h2><button type="button" onClick={() => navigate('attendance')}>入力へ</button></div>
            <Register {...{ data, rows, selected, onSelect }} />
          </section>
        </> : <>
          <section>
            <div className="av-heading">
              <h2>{ledger ? '出席簿' : isAdmin ? '先生別の出席' : effectiveTeacher + ' さんの出席'}</h2>
              {isAdmin && teacher && <select aria-label="先生を選択" value={teacher.name} onChange={e => handleSelectTeacher(e.target.value)}>
                {monthTeachers.map(t => <option key={t.name}>{t.name}</option>)}
              </select>}
            </div>
            {!teacher ? <p>この月は参加開始前です。</p> : isMonthLocked && <p>この月の担当表は確定済みです。</p>}
            {ledger ? <Register {...{ data, rows, selected, onSelect, onPick }} /> :
              <div className="av-list">{sessions.map(s => <DayEntry key={s.key} day={s} {...{ data, onPick, onSelect }} disabled={statusLocked} />)}</div>}
            <p className="av-guide av-symbols">
              <span>○ 出席</span><span>△ 人数不足なら担当</span><span>× 欠席</span>
              {ledger && <><span>例 例会のみ</span><span>△例 例会確定</span><span>– 未入力</span></>}
            </p>
            {sessions.some(s => s.eventLabel) && <p className="av-guide">イベント・交流会の未回答は欠席扱いです。</p>}
            <details>
              <summary>状態の意味</summary>
              {statusOptions.map(o => <p key={o.id}><strong>{o.label}</strong>　{meaning(o)}</p>)}
            </details>
          </section>
          {teacher && <Limit {...{ data, teacher }} />}
          {!ledger && toStats}
          <Progress data={data} />
        </>}
      </div>
      <div className="av-column">
        {!stats && !ledger && <section><h2>全員の出席</h2>{totals}</section>}
        <Headcount {...{ data, day, onSelect }} edit={stats} />
        {!stats && ledger && teacher && !day.eventLabel && !day.closed &&
          <p>{day.label}　{teacher.name} さんの{isMonthLocked ? '確定担当' : '担当案'}：{assigned.join(' / ') || 'なし'}</p>}
        {!stats && ledger && (day.specialNote || memos[day.key]) && <p className="av-note">{[day.specialNote, memos[day.key]].filter(Boolean).join('\n')}</p>}
        {stats ? <button type="button" className="av-go" onClick={() => navigate('schedule')}><CalendarDays size={18} />担当表を見る</button> : ledger && toStats}
      </div>
      {!statusLocked && picker?.name === effectiveTeacher && picker?.key === day.key &&
        <AnswerDialog name={effectiveTeacher} day={day} data={data} close={() => setPicker(null)} />}
    </div>
  )
}

export function AttendanceView(props) {
  return <AttendanceLayout data={props} />
}

export function AttendanceStatsView(props) {
  return <AttendanceLayout data={props} stats />
}
