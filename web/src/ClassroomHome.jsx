import React, { useState } from 'react'
import {
  BookOpen, CalendarCheck, CalendarDays, ChevronRight, Flower, Flower2, Minus, NotebookPen, Sprout,
} from 'lucide-react'
import { responses } from './plannerView'

function Subject({ name }) {
  const Icon = ({ 'きく': Flower, 'さくら': Flower2, 'わかば': Sprout })[name] || (name ? BookOpen : Minus)
  return <Icon size={19} className={name === 'さくら' ? 'ed-sakura' : ''} />
}

function DateBadge({ day }) {
  const [m, d] = day.key.split('/')
  return <span className="ed-date"><small>{m}月</small><b>{d}</b><small>土曜日</small></span>
}

function Section({ title, link, onClick, children }) {
  return <section className="ed-section">
    <div><h2>{title}</h2><button type="button" onClick={onClick}>{link}<ChevronRight size={14}/></button></div>
    {children}
  </section>
}

function Matrix({ days, identity, counts, onPick, selected, stats }) {
  const subjects = [...new Set(days.flatMap(d => d.closed ? [] : [...d.requiredClasses, ...Object.keys(d.assignments)]))]
  const open = days.filter(d => !d.closed)
  return <>
    <div className="ed-grid-wrap">
      <table className="ed-grid" aria-label="今月の担当">
        <thead><tr><th>日付</th>{subjects.length ? subjects.map(c => <th key={c}>{c}</th>) : <th>予定</th>}</tr></thead>
        <tbody>{days.map(d => (
          <tr key={d.key}>
            <th scope="row">
              <button type="button" aria-pressed={selected === d} onClick={() => onPick(d)}>{d.label}</button>
            </th>
            {d.closed || d.eventLabel || !d.requiredClasses.length && !Object.keys(d.assignments).length
              ? <td colSpan={subjects.length || 1}>{d.closed ? 'お休み' : d.eventLabel || '授業なし'}</td>
              : subjects.map(c => {
                const name = d.assignments[c]
                const vacant = !name && d.requiredClasses.includes(c)
                return <td key={c} className={name === identity ? 'ed-mine' : vacant ? 'ed-vacant' : ''}>
                  {name || (vacant ? '未定' : '－')}
                </td>
              })}
          </tr>
        ))}</tbody>
      </table>
    </div>
    {open.length > 0 && <Section title="出席状況" link="統計へ" onClick={stats}>
      <div className="ed-grid-wrap">
        <table className="ed-grid" aria-label="出席状況">
          <thead><tr><th>日付</th>{open.map(d => <th key={d.key}>{d.label}</th>)}</tr></thead>
          <tbody>{[['出席', 'yes'], ['予備', 'maybe'], ['欠席', 'no'], ['例会のみ', 'meeting_only'], ['未入力', 'blank']]
            .filter(([, key]) => !['meeting_only', 'blank'].includes(key) || open.some(d => counts[d.key][key]))
            .map(([label, key]) => <tr key={label}><th scope="row">{label}</th>
              {open.map(d => <td key={d.key}>{counts[d.key][key]} 名</td>)}
            </tr>)}</tbody>
        </table>
      </div>
    </Section>}
  </>
}

function bulletinDate(value) {
  const date = new Date(value)
  return Number.isNaN(+date) ? '' : date.toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' })
}

export default function Home({ design, identity, navigate, schedule, monthTeachers, sortedBulletin, nextDateKey,
  isMonthLocked, assignedClassesFor, getStudentCount, attendance, statusOptions, lessonReportOptions,
  isAdmin, handleSelectTeacher, unassignedCount, explicitAttendanceCount, totalAttendanceSlots, pager, openReport }) {
  const [picked, choose] = useState(null)
  const day = schedule.find(d => d.key === (picked || nextDateKey)) || schedule.find(d => !d.closed) || schedule[0]
  const mine = d => assignedClassesFor(d, identity)
  const detail = d => {
    if (d.closed) return 'お休み'
    if (d.eventLabel) return d.eventLabel
    return mine(d).join('・') || (d.meeting ? '例会・担当なし' : '担当なし')
  }
  const personal = lessonReportOptions.filter(o => o.teacherName === identity)
  const records = (personal.length ? personal : lessonReportOptions).slice().reverse().slice(0, 3)
  const attendanceView = () => {
    if (isAdmin) handleSelectTeacher(identity)
    navigate('attendance')
  }
  const roster = () => navigate('schedule', day?.key)
  const stats = () => navigate('attendanceStats')
  const counts = Object.fromEntries(responses({ sessions: schedule, monthTeachers, attendance, statusOptions })
    .map(({ day, totals }) => [day.key, totals]))
  const summary = day && <button className="ed-summary" type="button" onClick={design === 'a' ? roster : attendanceView}>
    {design === 'a' && <DateBadge day={day}/>}
    <span>
      <small>{identity} さん{design === 'a' ? 'の担当' : '　/　' + day.label + '（土）'}{!isMonthLocked && !day.eventLabel && !day.closed && '（案）'}</small>
      <strong>{detail(day)}{mine(day).length > 0 && design === 'a' && <Subject name={mine(day)[0]}/>}</strong>
      {day.specialNote && <small>{day.specialNote}</small>}
      {design === 'a' && !day.closed && !day.eventLabel && <small>{day.meeting ? '例会' : '通常授業'}
        {mine(day).length > 0 && '　・　学習者 ' + mine(day).reduce((n, c) => n + getStudentCount(day.key, c), 0) + ' 名'}
      </small>}
    </span>
    {design === 'c' && <b>出席入力</b>}<ChevronRight size={18}/>
  </button>
  return <div className="ed-home">
    <div>
      {pager}
      {design === 'a' ? <>
        {summary}
        <Section title="今月の予定" link={isMonthLocked ? '出席を確認' : '出席を変更'} onClick={attendanceView}>
          <div className="ed-list">
            {schedule.map(d => <button className="ed-line ed-day" type="button" key={d.key}
              aria-pressed={day === d} onClick={() => choose(d.key)}>
              <span>{d.label} <small>土</small></span>
              <Subject name={mine(d)[0]}/><strong>{detail(d)}</strong>
              {d === day && <small>選択中</small>}<ChevronRight size={16}/>
            </button>)}
          </div>
          <button type="button" className="ed-main-action" onClick={roster}><CalendarDays size={19}/>全員の担当表を見る</button>
        </Section>
      </> : <Section title={'今月の担当' + (isMonthLocked ? '' : '（案）')} link="担当表へ" onClick={roster}>
        <Matrix days={schedule} identity={identity} counts={counts} stats={stats} selected={day} onPick={d => choose(d.key)} />
      </Section>}
    </div>
    <div>
      {design === 'c' && summary}
      <Section title="伝言板" link="すべて" onClick={() => navigate('collab')}>
        <div className="ed-list">
          {sortedBulletin.slice(0, 3).map(post => <button type="button" key={post.id} className="ed-line ed-notice"
            onClick={() => navigate('collab', post.id)}>
            <small>{bulletinDate(post.createdAt)}</small><strong>{post.message}</strong><small>{post.author}</small><ChevronRight size={16}/>
          </button>)}
          {!sortedBulletin.length && <p>伝言はありません</p>}
        </div>
      </Section>
      <Section title="授業記録" link="一覧へ" onClick={() => navigate('lessonReports')}>
        <div className="ed-list">
          {records.map(o => <button className="ed-line" type="button" key={o.id} onClick={() => openReport(o)}>
            <NotebookPen size={18}/><strong>{o.sessionLabel}　{o.className}</strong>
            <small>{o.status}</small><ChevronRight size={16}/>
          </button>)}
          {!records.length && <p>今月の授業はありません</p>}
        </div>
      </Section>
      <Section title="出席" link="統計へ" onClick={stats}>
        <div className="ed-list">
          <button className="ed-line" type="button" onClick={attendanceView}>
            <CalendarCheck size={18}/><strong>今月の出席入力</strong>
            <small>{isAdmin ? explicitAttendanceCount + ' / ' + totalAttendanceSlots + ' 件' :
              schedule.filter(d => !d.closed && attendance[identity]?.[d.key] != null).length + ' / ' +
              schedule.filter(d => !d.closed).length + ' 日'}</small>
            <ChevronRight size={16}/>
          </button>
          {unassignedCount > 0 && <button className="ed-line ed-vacant" type="button" onClick={roster}>
            <strong>未担当</strong>{unassignedCount} 件<ChevronRight size={16}/>
          </button>}
        </div>
      </Section>
    </div>
  </div>
}
