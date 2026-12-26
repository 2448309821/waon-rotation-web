import React, { useState } from 'react'
import {
  Archive, ArrowDown, ArrowUp, BookOpen, CalendarDays, ChartColumn, Check, ChevronLeft, ChevronRight,
  Database, Download, Minus, Pencil, Plus, SlidersHorizontal, Trash2, UsersRound,
} from 'lucide-react'
import { BEHAVIORS, COMBINED_CLASS, DEFAULT_STATUS_OPTIONS } from './schedule'

const sections = {
  teachers: ['先生の担当クラス', UsersRound],
  classes: ['クラスと人数', BookOpen],
  statuses: ['出欠の種類', SlidersHorizontal],
  backup: ['バックアップ・復元', Database],
  archive: ['確定済みの担当表', Archive],
  schedule: ['担当表', CalendarDays],
  attendanceStats: ['出席統計', ChartColumn],
}

function Tool({ label, icon: Icon, ...props }) {
  return <button type="button" aria-label={label} title={label} {...props}><Icon size={18}/></button>
}

function Teachers({ teachers, allClasses, statusOptions, updateTeacher, toggleTeacherClass, addTeacher, newTeacherRef,
  canEditAdmin, setTeacherMonthlyLimit, deleteTeacher, moveTeacher, identity }) {
  return <>
    <div className="ed-list">
      {teachers.map((teacher, i) => (
        <article className="ed-teacher" key={i}>
          <details>
            <summary><strong>{teacher.name}</strong><Pencil size={15}/></summary>
            <fieldset disabled={!canEditAdmin}>
              <label>名前<input ref={i === teachers.length - 1 ? newTeacherRef : null} value={teacher.name}
                disabled={teacher.name === identity} onChange={e => updateTeacher(i, 'name', e.target.value)} /></label>
              <label>既定出欠<select value={teacher.defaultStatus || 'no'} onChange={e => updateTeacher(i, 'defaultStatus', e.target.value)}>
                {statusOptions.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select></label>
              <label>参加開始<input type="month" value={teacher.activeFromMonth || ''}
                onChange={e => updateTeacher(i, 'activeFromMonth', e.target.value)} /></label>
              <label>月上限<input type="number" min="0" max="31" placeholder="なし" value={teacher.maxMonthlyAssignments ?? ''}
                onChange={e => setTeacherMonthlyLimit(teacher.name, e.target.value)} /></label>
              <label><input type="checkbox" checked={!!teacher.remote} onChange={e => updateTeacher(i, 'remote', e.target.checked)} />遠方</label>
              <label><input type="checkbox" checked={!!teacher.skipMeeting} onChange={e => updateTeacher(i, 'skipMeeting', e.target.checked)} />例会配慮</label>
              <span>
                <Tool label="上へ" icon={ArrowUp} disabled={!i} onClick={() => moveTeacher(i, -1)} />
                <Tool label="下へ" icon={ArrowDown} disabled={i === teachers.length - 1} onClick={() => moveTeacher(i, 1)} />
                <Tool label="先生を削除" className="ed-vacant" icon={Trash2} disabled={identity === teacher.name}
                  onClick={() => window.confirm(teacher.name + 'さんを削除しますか？') && deleteTeacher(i)} />
              </span>
            </fieldset>
          </details>
          <div role="group" aria-label={teacher.name + 'さんの担当可能クラス'}>
            {allClasses.map(cls => <button key={cls} type="button" aria-pressed={teacher.classes.includes(cls)}
              disabled={!canEditAdmin} onClick={() => toggleTeacherClass(i, cls, !teacher.classes.includes(cls))}>{cls}</button>)}
          </div>
        </article>
      ))}
    </div>
    <button type="button" className="ed-main-action" disabled={!canEditAdmin} onClick={addTeacher}><Plus size={18}/>先生を追加</button>
  </>
}

function Classes({ allClasses, defaultClasses, canEditAdmin, newClassRef, renameGlobalClass, toggleDefaultClass,
  getStudentDefault, setStudentDefault, deleteGlobalClass, addGlobalClass }) {
  return <>
    <div className="ed-list">
      {allClasses.map((cls, i) => <fieldset key={i} className="ed-controls" disabled={!canEditAdmin}>
        <label>クラス名<input ref={i === allClasses.length - 1 ? newClassRef : null}
          value={cls} disabled={cls === COMBINED_CLASS} onChange={e => renameGlobalClass(i, e.target.value)}/></label>
        <label><input type="checkbox" checked={defaultClasses.includes(cls)}
          onChange={e => toggleDefaultClass(cls, e.target.checked)} />通常開講</label>
        <span>学習者
          <Tool label={cls + 'の人数を減らす'} icon={Minus} disabled={!getStudentDefault(cls)}
            onClick={() => setStudentDefault(cls, getStudentDefault(cls) - 1)} />
          <strong>{getStudentDefault(cls)}</strong>
          <Tool label={cls + 'の人数を増やす'} icon={Plus} onClick={() => setStudentDefault(cls, getStudentDefault(cls) + 1)} />
        </span>
        <Tool label={cls + 'を削除'} icon={Trash2} className="ed-vacant" disabled={cls === COMBINED_CLASS}
          onClick={() => window.confirm(cls + 'をクラス一覧と各回の設定から削除しますか？') && deleteGlobalClass(i)} />
      </fieldset>)}
    </div>
    <button type="button" className="ed-main-action" onClick={addGlobalClass} disabled={!canEditAdmin}><Plus size={18}/>クラスを追加</button>
  </>
}

function Statuses({ statusOptions, canEditAdmin, newStatusRef, addStatusOption, updateStatusOption, deleteStatusOption }) {
  return <>
    <div className="ed-list">
      {statusOptions.map((option, i) => {
        const fixed = DEFAULT_STATUS_OPTIONS.some(o => o.id === option.id)
        return <fieldset key={option.id} className="ed-controls" disabled={!canEditAdmin || fixed}>
          <label>出欠表示<input value={option.label} ref={i === statusOptions.length - 1 ? newStatusRef : null}
            onChange={e => updateStatusOption(i, 'label', e.target.value)} /></label>
          <label>担当の割り当て<select value={option.behavior} onChange={e => updateStatusOption(i, 'behavior', e.target.value)}>
            {BEHAVIORS.map(b => <option key={b.value} value={b.value}>{b.label}</option>)}
          </select></label>
          {!fixed && <Tool className="ed-vacant" label="削除" icon={Trash2}
            onClick={() => window.confirm(option.label + 'を削除しますか？') && deleteStatusOption(i)} />}
        </fieldset>
      })}
    </div>
    <button type="button" className="ed-main-action" onClick={addStatusOption} disabled={!canEditAdmin}><Plus size={18}/>出欠の種類を追加</button>
  </>
}

export default function AdminView(props) {
  const { schedule, scheduleTypeLabel, getAttendanceCounts, teachers, defaultClasses, navigate,
    archiveEntries, downloadArchive, deleteArchive, backup } = props
  const [panel, setPanel] = useState('')
  function open(id) {
    setPanel(id)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  function link(id, extra) {
    const [title, Icon] = sections[id]
    return <button type="button" className="ed-line" aria-current={id === panel ? 'page' : undefined}
      onClick={() => ['schedule', 'attendanceStats'].includes(id) ? navigate(id) : open(id)}>
      <Icon size={19}/><strong>{title}</strong>{extra && <small>{extra}</small>}<ChevronRight size={17}/>
    </button>
  }
  return <div className="ed-home ed-admin">
    <div>
      {panel ? <>
        <div className="ed-subtitle">
          <Tool icon={ChevronLeft} label="管理設定に戻る" onClick={() => open('')}/>
          <h2>{sections[panel][0]}</h2>
          <button type="button" onClick={() => open('')}><Check size={18}/>完了</button>
        </div>
        {panel === 'teachers' && <Teachers {...props}/>}
        {panel === 'classes' && <Classes {...props}/>}
        {panel === 'statuses' && <Statuses {...props}/>}
        {panel === 'backup' && backup}
        {panel === 'archive' && <div className="ed-list">
          {archiveEntries.length === 0 && <p>確定済みの担当表はありません。</p>}
          {archiveEntries.map(([key, entry]) => <div className="ed-line" key={key}>
            <strong>{entry.label || key}</strong>
            <Tool icon={Download} label="保存" onClick={() => downloadArchive(key, entry)}/>
            <Tool icon={Trash2} label="削除" className="ed-vacant"
              onClick={() => window.confirm((entry.label || key) + 'の保存済み担当表を削除しますか？') && deleteArchive(key)}/>
          </div>)}
        </div>}
      </> : <>
        <h2>各回設定</h2>
        <div className="ed-list">
          {schedule.map(d => <button type="button" key={d.key} className="ed-line" onClick={() => navigate('sessions', d.key)}>
            <strong>{d.label}</strong><span>{scheduleTypeLabel(d)}</span>
            {!d.closed && !d.eventLabel && <small>{getAttendanceCounts(d.key).studentTotal} 名 ・ {d.requiredClasses.length} クラス</small>}
            <Pencil size={17}/>
          </button>)}
        </div>
      </>}
    </div>
    <div>
      <h2>教室の設定</h2>
      <div className="ed-list">
        {link('teachers', teachers.length + ' 名')}{link('classes', defaultClasses.length + ' クラス')}{link('statuses')}
      </div>
      <h2>今月の状況</h2>
      <div className="ed-list">{link('schedule')}{link('attendanceStats')}</div>
      <h2>共有データ</h2>
      <div className="ed-list">{link('backup')}{link('archive')}</div>
    </div>
  </div>
}
