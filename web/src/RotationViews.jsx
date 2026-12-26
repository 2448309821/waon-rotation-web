import React, { useState } from 'react'
import {
  BookOpen, CalendarDays, Check, ChevronRight, CircleAlert, CircleCheck,
  Download, Flower, Flower2, LockKeyhole, LockOpen, Mail, Minus,
  PenLine, Plus, RotateCcw, Shuffle, SlidersHorizontal, Sprout,
} from 'lucide-react'
import { rosterAttendanceBehavior } from './plannerView'
import { sessionTypeOptions } from './schedule'
import './rotation-views.css'

const typeLabel = day => sessionTypeOptions.find(option => option.value === day.type)?.label || day.type
const classIcons = { 'きく': Flower, 'さくら': Flower2, 'わかば': Sprout }
const isLesson = day => !day.closed && !day.eventLabel
const teacherClasses = (day, name) => Object.keys(day.assignments).filter(cls => day.assignments[cls] === name)
const hasMeeting = (day, name) => day.meetingOnlyTeachers?.includes(name) || day.maybeMeetingTeachers?.includes(name)
const counts = [['学習者', 'studentTotal'], ['ボランティア', 'volunteer'], ['合計', 'total']]

function behavior(day, teacher, { attendance, statusOptions }) {
  return rosterAttendanceBehavior(statusOptions, attendance[teacher.name]?.[day.key], teacher.defaultStatus, day.eventLabel)
}

function attendanceMark(day, teacher, model) {
  if (day.closed) return '休'
  if (hasMeeting(day, teacher.name)) return '会議'
  const status = behavior(day, teacher, model)
  return status === 'yes' ? '○' : ['maybe', 'maybe_meeting'].includes(status) ? '△' : '×'
}

// Manual overrides may intentionally differ from attendance (e.g. a last-minute swap).
function conflict(day, cls, teacher, model) {
  if (!teacher) return '今月の先生一覧にいません'
  const reasons = []
  if (!teacher.classes.includes(cls)) reasons.push('担当対象外')
  if (['no', 'meeting_only'].includes(behavior(day, teacher, model))) reasons.push('欠席・例会のみ')
  const duplicate = Object.entries(day.manualAssignments).find(([other, name]) => cls !== other && name === teacher.name)
  if (duplicate) reasons.push(duplicate[0] + 'も担当')
  return reasons.join('、')
}

function Heading({ children, action }) {
  return <div className="rv-heading"><h2>{children}</h2>{action}</div>
}

function ClassIcon({ name }) {
  const Icon = classIcons[name] || BookOpen
  return <Icon aria-hidden="true" size={19} className="rv-glyph" data-class={name} />
}

function Toolbar({ model }) {
  const { isMonthLocked: locked, isAdmin, mobile, downloads, copyLineText, exportMonthTable, exportHtmlTable,
    openScheduleMailPanel, unlockMonth, finalizeMonth, exportMessage } = model
  const [showDownloads, setShowDownloads] = useState(false)
  const Status = locked ? LockKeyhole : PenLine
  return <>
    <div className="rv-tools">
      <span><Status size={16} />{locked ? '確定済み' : '作成中'}</span>
      <button type="button" aria-label="担当表をダウンロード" title="担当表をダウンロード" aria-expanded={showDownloads}
        onClick={() => setShowDownloads(!showDownloads)}><Download size={20} /></button>
      <button type="button" aria-label="担当表をメール送信" title={locked ? '担当表をメール送信' : '確定後に送信できます'}
        disabled={!locked} onClick={openScheduleMailPanel}><Mail size={20} /></button>
      {isAdmin && <button type="button" className="rv-lock" onClick={locked ? unlockMonth : finalizeMonth}>
        {locked ? <><LockOpen size={17} />確定を解除</> : <><Check size={17} />確定する</>}
      </button>}
    </div>
    {showDownloads && <div className="rv-downloads">
      {downloads}
      {(mobile || isAdmin) && <button type="button" onClick={copyLineText}>LINE用テキスト</button>}
      {isAdmin && <button type="button" onClick={exportMonthTable}>月表を保存</button>}
      {(mobile || isAdmin) && <button type="button" onClick={exportHtmlTable}>HTML表</button>}
    </div>}
    {exportMessage && <p className="rv-note" role="status">{exportMessage}</p>}
  </>
}

function DayButton({ model, day }) {
  const { selected, selectDay, nextDateKey, dateForSession, todayDate } = model
  const date = dateForSession(day)
  const badge = date?.getTime() === todayDate.getTime() ? '今日' : day.key === nextDateKey ? '次回' : ''
  return <button type="button" className="rv-date" aria-pressed={selected.key === day.key}
    aria-label={day.label + ' ' + badge + 'の詳細'} onClick={() => selectDay(day)}>
    {day.label}{badge && <small>{badge}</small>}
  </button>
}

function ClassTable({ model }) {
  const { schedule, identity, classNames, selectDay } = model
  if (!classNames.length) return null
  return <>
    <Heading>クラス別</Heading>
    <div className="rv-frame rv-scroll">
      <table aria-label="クラス別の担当">
        <thead><tr><th scope="col">日付</th>{classNames.map(cls => <th scope="col" key={cls}>{cls}</th>)}</tr></thead>
        <tbody>
          {schedule.map(day => <tr key={day.key}>
            <th scope="row"><DayButton day={day} model={model} /></th>
            {isLesson(day) ? classNames.map(cls => {
              const name = day.assignments[cls]
              const missing = day.unassignedClasses.includes(cls)
              const label = name || (missing ? '未担当' : '休講')
              return <td key={cls} className={missing ? 'rv-missing' : name === identity ? 'rv-own' : !name ? 'rv-muted' : ''}>
                {name || missing
                  ? <button type="button" onClick={() => selectDay(day, cls)} aria-label={day.label + ' ' + cls + ' ' + label}>{label}</button>
                  : label}
              </td>
            }) : <td className="rv-muted" colSpan={classNames.length}>{day.special}</td>}
          </tr>)}
        </tbody>
      </table>
    </div>
  </>
}

function TeacherTable({ model }) {
  const { schedule, monthTeachers, identity, selectDay } = model
  return <>
    <Heading>先生別</Heading>
    <div className="rv-frame rv-scroll">
      <table aria-label="先生別の担当">
        <thead><tr>
          <th scope="col">先生</th>
          {schedule.map(day => <th scope="col" key={day.key}><DayButton day={day} model={model} /></th>)}
        </tr></thead>
        <tbody>
          {schedule.some(day => day.special) && <tr className="rv-special">
            <th scope="row">特別連絡</th>
            {schedule.map(day => <td key={day.key}>{day.special}</td>)}
          </tr>}
          {schedule.some(day => day.unassignedClasses.length > 0) && <tr>
            <th scope="row" className="rv-missing">未担当</th>
            {schedule.map(day => <td key={day.key} className={day.unassignedClasses.length ? 'rv-missing' : ''}>
              {day.unassignedClasses.join('、')}
            </td>)}
          </tr>}
          {monthTeachers.map(teacher => <tr key={teacher.name} className={teacher.name === identity ? 'rv-self' : ''}>
            <th scope="row">{teacher.name}</th>
            {schedule.map(day => {
              const classes = teacherClasses(day, teacher.name)
              const label = classes.join(' / ') || attendanceMark(day, teacher, model)
              return <td key={day.key} className={classes.length ? '' : 'rv-muted'}>
                <button type="button" aria-label={day.label + ' ' + teacher.name + ' ' + label}
                  onClick={() => selectDay(day, classes[0])}>{label}</button>
              </td>
            })}
          </tr>)}
        </tbody>
        <tfoot>
          {counts.map(([label, key]) => <tr key={key}>
            <th scope="row">{label}</th>
            {schedule.map(day => <td key={day.key}>{day.closed ? '' : model.getAttendanceCounts(day.key)[key]}</td>)}
          </tr>)}
        </tfoot>
      </table>
    </div>
    <div className="rv-legend"><span>○ 出席</span><span>△ 必要時のみ</span><span>× 欠席・未回答</span></div>
  </>
}

function MonthOverview({ model }) {
  const { schedule, setActiveView, slots, issues } = model
  const missing = schedule.flatMap(day => day.unassignedClasses)
  const added = schedule.filter(day => day.selectedMaybeTeachers.length > 0)
  return <section>
    <Heading action={<button type="button" onClick={() => setActiveView('attendance')}>出席入力</button>}>今月の担当</Heading>
    <div className="rv-summary">
      <span>開講 <b>{schedule.filter(day => slots(day).length > 0).length}</b> 日</span>
      <span>担当枠 <b>{schedule.flatMap(slots).length}</b> 件</span>
      {missing.length > 0
        ? <strong className="rv-danger"><CircleAlert size={17} />未担当 {missing.length} 件</strong>
        : <strong><CircleCheck size={17} />未担当なし</strong>}
    </div>
    {issues.length > 0 && <details className="rv-notes"><summary>手動担当の確認（{issues.length}件）</summary>
      {issues.map(note => <p key={note}>{note}</p>)}
    </details>}
    <ClassTable model={model} />
    <TeacherTable model={model} />
    <details className="rv-notes">
      <summary>計算メモ</summary>
      <p>△追加：{added.map(day => day.label + ' ' + day.selectedMaybeTeachers.join('、')).join(' / ') || 'なし'}</p>
      {model.combined ? <p>わかばと入門は2027年1月から合同です。</p>
        : <p>王さんルール：{model.specialRules.wangSplit !== false ? '奇数週に入門を分割' : '分割なし'}</p>}
      <p>自動割当は担当可能クラスに限定</p>
    </details>
  </section>
}

function DayFooter({ model }) {
  const totals = model.getAttendanceCounts(model.selected.key)
  return <div className="rv-footer">
    <span>学習者 {totals.studentTotal} 名　ボランティア {totals.volunteer} 名</span>
    <button type="button" onClick={() => model.setActiveView('attendanceStats')}>出席統計<ChevronRight size={15} /></button>
  </div>
}

function PersonalSchedule({ model }) {
  const { identity, schedule, selected, selectDay, dayTitle, isAdmin, canEditAdmin, setActiveView, slots, monthTeachers } = model
  const assignments = schedule.filter(day => day.selectedTeachers.includes(identity)).length
  const Assignment = canEditAdmin ? 'button' : 'div'
  return <section className="rv-personal">
    <Heading action={<span>担当 {assignments} 回</span>}>{identity} さんの予定</Heading>
    <div className="rv-frame">
      {schedule.map(day => {
        const classes = teacherClasses(day, identity)
        const label = isLesson(day) ? classes.join(' / ') || (hasMeeting(day, identity) ? '会議' : '担当なし') : typeLabel(day)
        return <button type="button" className="rv-row" key={day.key} aria-pressed={day.key === selected.key} onClick={() => selectDay(day)}>
          <strong>{day.label} <small>土</small></strong>
          <span className="rv-grow" />
          {classes.length > 0 && <ClassIcon name={classes[0]} />}
          {label}<ChevronRight size={16} />
        </button>
      })}
    </div>
    <div className="rv-day-detail">
      <Heading action={isAdmin
        ? <button type="button" onClick={() => setActiveView('sessions')}><SlidersHorizontal size={16} />各回設定</button>
        : <span>{typeLabel(selected)}</span>}>{dayTitle}</Heading>
      <div className="rv-frame">
        {selected.special && <div className="rv-row rv-special">{selected.special}</div>}
        {slots(selected).map(cls => {
          const teacher = selected.assignments[cls]
          return <Assignment key={cls} className={'rv-row ' + (!teacher ? 'rv-missing' : teacher === identity ? 'rv-self' : '')}
            {...(canEditAdmin ? { type: 'button', onClick: () => selectDay(selected, cls) } : {})}>
            <ClassIcon name={cls} />{cls}{teacher === identity && <small>自分</small>}
            <span className="rv-grow" /><strong>{teacher || '未担当'}</strong>
            {canEditAdmin && <ChevronRight size={16} />}
          </Assignment>
        })}
        {!slots(selected).length && !selected.special && <div className="rv-row">開講クラスなし</div>}
      </div>
      {!selected.closed && <DayFooter model={model} />}
      {isLesson(selected) && <details className="rv-notes">
        <summary>出席状態・代替候補</summary>
        {monthTeachers.map(teacher => {
          const classes = teacherClasses(selected, teacher.name)
          const status = behavior(selected, teacher, model)
          const candidate = !classes.length && ['yes', 'maybe', 'maybe_meeting'].includes(status)
          return <div className="rv-row" key={teacher.name}>
            <strong>{teacher.name}</strong><span className="rv-grow" />
            {model.statusOptions.find(o => o.id === (model.attendance[teacher.name]?.[selected.key] ?? teacher.defaultStatus))?.label || '×'}
            <span>{classes.join(' / ') || (candidate ? '代替候補' : '担当なし')}</span>
          </div>
        })}
      </details>}
    </div>
  </section>
}

function DaySelector({ model }) {
  return <section className="rv-days">
    <Heading>開講日</Heading>
    <div className="rv-frame rv-picker">
      {model.sessions.map(day => <button type="button" key={day.key} className="rv-row"
        aria-pressed={model.selected.key === day.key} onClick={() => model.selectDay(day)}>
        <strong>{day.label}</strong>
        <span>{typeLabel(day)}</span>
        <small>{isLesson(day) ? model.getSessionClasses(day).length + ' クラス' : '授業なし'}</small>
      </button>)}
    </div>
    <div className="rv-mini"><ClassTable model={model} /></div>
  </section>
}

function RuleSettings({ model }) {
  const { specialRules, canEditAdmin, setSpecialRule, rerollRandomAssignments } = model
  return <details className="rv-notes">
    <summary>特殊ルール</summary>
    {model.combined ? <p>わかば・入門：どちらかを担当できる先生が合同クラスを担当します。</p> : <label className="rv-row">
      <input type="checkbox" checked={specialRules.wangSplit !== false} disabled={!canEditAdmin}
        onChange={event => setSpecialRule('wangSplit', event.target.checked)} />
      王さんルール（奇数週に入門を分割）
    </label>}
    <div className="rv-row">
      <label className="rv-grow">
        <input type="checkbox" checked={specialRules.random === true} disabled={!canEditAdmin}
          onChange={event => setSpecialRule('random', event.target.checked)} />
        ランダム
      </label>
      <button type="button" onClick={rerollRandomAssignments} disabled={!canEditAdmin}><Shuffle size={17} />再抽選</button>
    </div>
  </details>
}

function AssignmentField({ model, cls, open }) {
  const { selected: day, monthTeachers, canEditAdmin, getStudentCount, setStudentCount, toggleSessionClass,
    getManualAssignment, resetManualAssignment, setManualAssignment } = model
  const name = getManualAssignment(day, cls)
  const assigned = day.assignments[cls]
  const count = getStudentCount(day.key, cls)
  const teacher = monthTeachers.find(t => t.name === name)
  const warning = name && (!open ? '休講クラスに担当あり' : conflict(day, cls, teacher, model))
  function updateAssignment(value) {
    if (!value) return resetManualAssignment(day.key, cls)
    const reason = conflict(day, cls, monthTeachers.find(t => t.name === value), model)
    if (reason && !window.confirm(value + 'さん：' + reason + '。' + day.label + 'の' + cls + 'を手動で割り当てますか？')) return
    setManualAssignment(day.key, cls, value)
  }
  function toggle(enabled) {
    if (!enabled && name) {
      if (!window.confirm(day.label + 'の' + cls + 'を休講にし、' + name + 'さんの手動担当も解除しますか？')) return
      resetManualAssignment(day.key, cls)
    }
    toggleSessionClass(day, cls, enabled)
  }
  return <div className={'rv-field' + (open && !assigned ? ' rv-missing' : '')}>
    <label>
      <input type="checkbox" checked={open} disabled={!canEditAdmin} onChange={event => toggle(event.target.checked)} />
      {cls}
    </label>
    {open || name ? <select aria-label={cls + 'の担当'} data-class-name={cls} disabled={!canEditAdmin}
      value={name ?? ''} onChange={event => updateAssignment(event.target.value)}>
      <option value="">{name ? '自動に戻す' : '自動：' + (assigned || '未担当')}</option>
      {name && !teacher && <option value={name}>{name}</option>}
      {monthTeachers.map(t => {
        const reason = conflict(day, cls, t, model)
        return <option key={t.name} value={t.name} disabled={!open}>
          {t.name}{reason ? '（' + reason + '）' : behavior(day, t, model).startsWith('maybe') ? ' △' : ''}
        </option>
      })}
    </select> : <span className="rv-muted">休講</span>}
    {open && <div className="rv-stepper">
      <button type="button" aria-label={cls + 'の学習者を1人減らす'} disabled={!canEditAdmin || count <= 0}
        onClick={() => setStudentCount(day.key, cls, count - 1)}><Minus size={17} /></button>
      <strong>{count}</strong>
      <button type="button" aria-label={cls + 'の学習者を1人増やす'} disabled={!canEditAdmin}
        onClick={() => setStudentCount(day.key, cls, count + 1)}><Plus size={17} /></button>
    </div>}
    {warning && <small className="rv-warning">{warning}</small>}
  </div>
}

function SessionSettings({ model }) {
  const { selected: day, dayTitle, monthKey, canEditAdmin, sessionClassesByMonth, sessionManualByMonth, attendanceCountsByMonth,
    setSessionType, setSessionSpecialNote, allClasses, getSessionClasses, resetSessionClasses, setActiveView } = model
  const overridden = sessionClassesByMonth[monthKey]?.[day.key] || sessionManualByMonth[monthKey]?.[day.key]
    || attendanceCountsByMonth[monthKey]?.[day.key]?.students
  const classes = getSessionClasses(day)
  function reset() {
    if (window.confirm(day.label + 'の開講クラス、手動担当、学習者数を初期値に戻しますか？')) resetSessionClasses(day.key)
  }
  return <section className="rv-editor">
    <Heading action={<span>{day.weekIndex}週目{!model.combined && day.weekIndex % 2 === 1 && model.specialRules.wangSplit !== false && '（王週）'}</span>}>
      {dayTitle}
    </Heading>
    <div className="rv-types" role="group" aria-label="開催の種類">
      {sessionTypeOptions.map(option => <button type="button" key={option.value} disabled={!canEditAdmin}
        aria-pressed={day.type === option.value} onClick={() => setSessionType(day.key, option.value)}>
        {option.label}
      </button>)}
    </div>
    {isLesson(day) ? <>
      <label className="rv-message">特別連絡
        <textarea value={day.specialNote || ''} disabled={!canEditAdmin} rows={2} placeholder="連絡事項を入力"
          onChange={event => setSessionSpecialNote(day.key, event.target.value)} />
      </label>
      <Heading action={canEditAdmin && overridden && <button type="button" onClick={reset}><RotateCcw size={16} />初期値に戻す</button>}>
        開講クラス
      </Heading>
      <div className="rv-frame">
        <div className="rv-field rv-labels"><span>開講</span><span>担当</span><span>学習者数</span></div>
        {allClasses.map(cls => <AssignmentField key={cls} cls={cls} model={model} open={classes.includes(cls)} />)}
      </div>
      <DayFooter model={model} />
    </> : <p className="rv-note">{day.special}</p>}
    <button className="rv-back" type="button" onClick={() => setActiveView('schedule')}><CalendarDays size={18} />担当表に戻る</button>
    <RuleSettings model={model} />
  </section>
}

export default function RotationViews(props) {
  const { variant, mobile, nextDateKey, sessions, schedule, allClasses, monthTeachers, isAdmin, canEditAdmin } = props
  const editing = props.editing && isAdmin
  const [dayKey, setDayKey] = useState(props.initialDateKey ?? nextDateKey)
  const selected = schedule.find(day => day.key === dayKey) || schedule[0]
  if (!selected) return <p role="alert">担当表を作成できませんでした。</p>

  // When a manual assignment survives a class change, keep it visible for review.
  const slots = day => isLesson(day) ? [...new Set([...day.requiredClasses, ...Object.keys(day.assignments)])] : []
  const slotNames = new Set(schedule.flatMap(slots))
  const classNames = [...new Set([...allClasses, ...slotNames])].filter(cls => slotNames.has(cls))
  const issues = []
  for (const day of schedule.filter(isLesson)) {
    for (const [cls, name] of Object.entries(day.manualAssignments)) {
      const warning = !day.requiredClasses.includes(cls) ? '休講クラスに担当あり' : conflict(day, cls, monthTeachers.find(t => t.name === name), props)
      if (warning) issues.push(day.label + ' ' + cls + ' ' + name + '：' + warning)
    }
  }
  function selectDay(day, cls) {
    setDayKey(day.key)
    if (cls && canEditAdmin) {
      if (!editing) props.setActiveView('sessions')
      requestAnimationFrame(() => {
        const fields = document.querySelectorAll('.rotation-new select[data-class-name]')
        Array.from(fields).find(field => field.dataset.className === cls)?.focus()
      })
    } else if (!editing) {
      document.querySelector('.rotation-new .rv-day-detail')?.scrollIntoView({ block: 'nearest' })
    }
  }
  const dayTitle = selected.label.replace('/', '月') + '日(土)'
  const model = { ...props, selected, slots, classNames, issues, selectDay, dayTitle }
  const personal = <PersonalSchedule model={model} />
  const overview = <MonthOverview model={model} />
  return <>
    {props.mailPanel}
    <div className={'rotation-new rv-' + variant + (mobile ? ' rv-mobile' : '')}>
      <Toolbar model={model} />
      {editing ? <div className="rv-split rv-settings">
        <DaySelector model={model} />
        <SessionSettings model={model} />
      </div> : <div className="rv-split">
        {variant === 'c' ? overview : personal}
        {variant === 'c' ? personal : overview}
      </div>}
    </div>
  </>
}
