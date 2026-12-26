import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowDown, ArrowUp, BookOpen, Check, ChevronLeft, ChevronRight, Download,
  FileText, Flower, Flower2, Mail, NotepadText, PenLine, Pin, Plus,
  Send, Sprout, Star, StickyNote, Trash2, UsersRound,
} from 'lucide-react'
import { previousReports } from './plannerView'
import './writing-views.css'

function ClassMark({ name }) {
  const Icon = name === 'きく' ? Flower : name === 'さくら' ? Flower2 : name === 'わかば' ? Sprout : BookOpen
  return <span className="wr-mark" data-subject={name}><Icon size={19} /></span>
}

function ReportRows({ items, identity, onOpen, showDate = false, current }) {
  return <div className="wr-box">
    {items.map(item => (
      <button type="button" className="wr-row" key={item.id} onClick={() => onOpen(item)}
        aria-current={current === item.id ? 'true' : undefined}>
        <ClassMark name={item.className} />
        <strong>{showDate && item.sessionLabel + '　'}{item.className}</strong>
        {!showDate && <small>{item.teacherName === identity ? '自分' : item.teacherName}</small>}
        <span className="wr-badge" data-status={item.status}>{item.status}</span>
        <ChevronRight size={16} />
      </button>
    ))}
  </div>
}

function Journal({ groups, selectedDay, chooseDay, onOpen }) {
  const subjects = [...new Set(groups.flatMap(group => group.items.map(item => item.className)))]
  return <div className="wr-ledger">
    <table aria-label="授業日誌">
      <thead><tr><th scope="col">日付</th>{subjects.map(name => <th key={name} scope="col">{name}</th>)}</tr></thead>
      <tbody>{groups.map(group => (
        <tr key={group.sessionKey}>
          <th scope="row">
            <button type="button" aria-pressed={selectedDay === group.sessionKey}
              onClick={() => chooseDay(group.sessionKey)}>{group.label}</button>
          </th>
          {subjects.map(name => {
            const lesson = group.items.find(item => item.className === name)
            return <td key={name}>
              {lesson && <button type="button" data-status={lesson.status}
                aria-label={[group.label, name, lesson.status].join(' ')}
                onClick={() => onOpen(lesson)}>{lesson.status === '完了' ? '済' : lesson.status}</button>}
            </td>
          })}
        </tr>
      ))}</tbody>
    </table>
  </div>
}

function ReportOverview({
  design, identity, lessonReportGroups: groups, selectedLessonGroup, lessonReportsByMonth,
  lessonReportTimeline, onOpen, showSaved,
}) {
  const mine = groups.flatMap(group => group.items.filter(item => item.teacherName === identity))
  const focus = mine.find(item => item.status === '下書き') || mine.find(item => item.status === '未入力') || mine[0]
  const other = mine.filter(item => item !== focus)
  const [day, chooseDay] = useState('')
  const group = groups.find(entry => entry.sessionKey === day)
    || groups.find(entry => entry.sessionKey === focus?.sessionKey)
    || selectedLessonGroup
  const summary = focus || group?.items[0]
  const getRecord = option => option && lessonReportsByMonth?.[option.monthKey]?.[option.id]
  const draft = getRecord(focus)
  const references = previousReports(lessonReportTimeline, lessonReportsByMonth, summary)
  const archive = <button type="button" className="wr-link" onClick={showSaved}>保存済み<ChevronRight size={16} /></button>
  const journal = design === 'c'
  const personal = <section>
    <div className="wr-heading"><h2>自分の記録</h2>{!journal && archive}</div>
    {focus ? (
      <div className="wr-box wr-section">
        <div className="wr-flex">
          <ClassMark name={focus.className} /><strong>{focus.sessionLabel}　{focus.className}</strong>
          <span className="wr-badge" data-status={focus.status}>{focus.status}</span>
        </div>
        {draft?.unit && <strong className="wr-clip">{draft.unit}</strong>}
        {draft?.content && <p className="wr-clip">{draft.content}</p>}
        <button type="button" className="wr-primary" onClick={() => onOpen(focus)}>
          {focus.status === '完了' ? <><FileText size={18} />記録を見る</>
            : <><PenLine size={18} />{draft ? '続きを書く' : '記録を書く'}</>}
        </button>
      </div>
    ) : <p className="wr-empty">今月の担当はありません。</p>}
    {other.length > 0 && <>
      <div className="wr-heading"><h2>ほかの担当日</h2></div>
      <ReportRows items={other} identity={identity} showDate onOpen={onOpen} />
    </>}
  </section>
  const lessons = <section>
    {journal && <div className="wr-heading"><h2>授業日誌</h2>{archive}</div>}
    {group ? <>
      {journal && <Journal groups={groups} selectedDay={group.sessionKey} chooseDay={chooseDay} onOpen={onOpen} />}
      <div className="wr-heading">
        <h2>{journal ? group.label + '（土）' : 'クラス別'}</h2>
        {journal ? <small>完了 {group.doneCount}/{group.items.length}</small> : (
          <select aria-label="授業日" value={group.sessionKey} onChange={event => chooseDay(event.target.value)}>
            {groups.map(entry => (
              <option key={entry.sessionKey} value={entry.sessionKey}>{entry.label}（土）　完了 {entry.doneCount}/{entry.items.length}</option>
            ))}
          </select>
        )}
      </div>
      <ReportRows items={group.items} identity={identity} onOpen={onOpen} />
    </> : <p className="wr-empty">今月の授業はありません。</p>}
  </section>
  return <div className="wr-cols">
    {journal ? lessons : personal}
    <div>{journal ? personal : lessons}
      {references.length > 0 && <>
        <div className="wr-heading"><h2>前回の申し送り</h2></div>
        {references.map(previous => <div key={previous.id} className="wr-box wr-section">
          <small>{previous.sessionLabel}　{previous.className}　/　{previous.teacherName}</small>
          <p className="wr-clip">{getRecord(previous).handoff || '申し送りはありません。'}</p>
          <button type="button" className="wr-link" onClick={() => onOpen(previous, 'review')}>記録を見る<ChevronRight size={16} /></button>
        </div>)}
      </>}
    </div>
  </div>
}

function SavedReports({ lessonReportTimeline, lessonReportsByMonth, identity, onOpen }) {
  const months = new Map()
  for (const option of [...lessonReportTimeline].reverse()) {
    if (!lessonReportsByMonth?.[option.monthKey]?.[option.id]) continue
    const month = option.calendarYear + '年 ' + option.calendarMonth + '月'
    if (!months.has(month)) months.set(month, [])
    months.get(month).push(option)
  }
  if (!months.size) return <p className="wr-empty">保存済みの授業記録はありません。</p>
  return Array.from(months, ([month, items]) => (
    <section key={month}>
      <div className="wr-heading"><h2>{month}</h2><small>{items.length} 件</small></div>
      <ReportRows items={items} identity={identity} showDate onOpen={onOpen} />
    </section>
  ))
}

function LessonDetail({
  selectedLessonReport: report, selectedLessonGroup: group, identity, mobile,
  previousLessonOption, nextLessonOption, onOpen, review, move,
  LessonReportReference, LessonReportFields, LessonReportPreview, reportSaveStatus,
  openLessonReportMail, exportLessonReportDocx, exportLessonReportPdf,
}) {
  const step = (option, next) => (
    <button type="button" className="wr-link" disabled={!option} onClick={() => onOpen(option)}>
      {!next && <ChevronLeft size={16} />}
      <span>{next ? '次回' : '前回'}{option && <small>{option.sessionLabel} {option.className}</small>}</span>
      {next && <ChevronRight size={16} />}
    </button>
  )
  const reference = LessonReportReference({ compact: true })
  return <div className="wr-cols">
    <div>
      <div className="wr-heading">
        {step(previousLessonOption, false)}{reportSaveStatus()}{step(nextLessonOption, true)}
      </div>
      <details className="wr-reference"><summary>前回の申し送り</summary>{reference}</details>
      {review
        ? <><h2>Wordプレビュー</h2>{LessonReportPreview({ report })}</>
        : <div className="wr-box wr-paper">{LessonReportFields({ report, compact: mobile })}</div>}
      <div className="wr-actions">
        {review ? <>
          <button type="button" className="wr-link" onClick={() => move('edit')}><PenLine size={18} />編集</button>
          <button type="button" className="wr-primary" onClick={openLessonReportMail}><Mail size={18} />メールを確認</button>
        </> : <>
          <button type="button" className="wr-link" onClick={() => move('list')}>一覧に戻る</button>
          <button type="button" className="wr-primary" onClick={() => move('review')}><FileText size={18} />内容を確認</button>
        </>}
      </div>
      <div className="wr-actions">
        <button type="button" className="wr-link" onClick={() => exportLessonReportDocx(report)}><Download size={17} />DOCX出力</button>
        <button type="button" className="wr-link" onClick={() => exportLessonReportPdf(report)}><Download size={17} />PDF出力</button>
      </div>
    </div>
    <aside className="wr-other">
      <div className="wr-wide">
        <div className="wr-heading"><h2>前回の申し送り</h2></div>
        {reference}
      </div>
      <div className="wr-heading"><h2>同じ日の記録</h2></div>
      <ReportRows items={group.items} current={report.id} identity={identity} onOpen={onOpen} />
    </aside>
  </div>
}

export function ReportView(props) {
  const { selectedLessonReport, activeLessonReportId, setActiveLessonReportId, openLessonReportOption, LessonReportMailDialog } = props
  const [mode, setMode] = useState(activeLessonReportId && activeLessonReportId === selectedLessonReport?.id ? 'edit' : 'list')
  const move = next => {
    if (next === 'list') setActiveLessonReportId('')
    setMode(next)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  const onOpen = (option, target = option.status === '完了' ? 'review' : 'edit') => {
    openLessonReportOption(option)
    move(target)
  }
  const detail = (mode === 'edit' || mode === 'review') && selectedLessonReport
  return <>
    <section className={'wr' + (props.mobile ? ' wr-mobile' : '')}>
      {mode !== 'list' && <button type="button" className="wr-link" onClick={() => move('list')}><ChevronLeft size={17} />記録一覧</button>}
      {mode === 'saved' ? <SavedReports {...props} onOpen={onOpen} />
        : detail ? <LessonDetail {...props} onOpen={onOpen} review={mode === 'review'} move={move} />
          : <ReportOverview {...props} onOpen={onOpen} showSaved={() => move('saved')} />}
    </section>
    {LessonReportMailDialog({ report: selectedLessonReport })}
  </>
}

const noteTabs = [
  { id: 'board', short: '伝言' },
  { id: 'meeting', short: '例会', title: '例会記録', icon: UsersRound },
  { id: 'memo', short: '各回', title: '各回メモ', icon: NotepadText },
  { id: 'personal', short: '自分', title: '自分メモ', icon: StickyNote },
  { id: 'saved', short: '保存済み' },
]

function Composer({ value, onChange, onCancel, onSave, editing }) {
  return <div className="wr-compose">
    <label>{editing ? '伝言を編集' : '全員への伝言'}
      <textarea value={value} onChange={event => onChange(event.target.value)} rows={5} autoFocus />
    </label>
    <div className="wr-actions">
      <button type="button" className="wr-link" onClick={onCancel}>キャンセル</button>
      <button type="button" className="wr-primary" onClick={onSave} disabled={!value.trim()}>
        {editing ? <><Check size={18} />保存する</> : <><Send size={18} />投稿する</>}
      </button>
    </div>
  </div>
}

function Board({
  identity, isAdmin, selectedPostId, sortedBulletin, showNewBulletin, setShowNewBulletin,
  newBulletinText, setNewBulletinText, createBulletin, editingBulletinId, editingBulletinText,
  setEditingBulletinText, startEditBulletin, saveEditBulletin, cancelEditBulletin, deleteBulletin,
  toggleConfirmBulletin, toggleImportantBulletin, togglePinBulletin, moveBulletin,
}) {
  const target = useRef(null)
  useEffect(() => {
    if (selectedPostId) target.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }, [selectedPostId])
  return <>
    <div className="wr-heading">
      <h2>全員への連絡 <small>{sortedBulletin.length} 件</small></h2>
      {!showNewBulletin && <button type="button" className="wr-primary" disabled={editingBulletinId != null}
        onClick={() => setShowNewBulletin(true)}><Plus size={18} />新しい伝言</button>}
    </div>
    {showNewBulletin && (
      <Composer value={newBulletinText} onChange={setNewBulletinText} onSave={createBulletin}
        onCancel={() => { setShowNewBulletin(false); setNewBulletinText('') }} />
    )}
    {!sortedBulletin.length ? <p className="wr-empty">まだ伝言はありません。</p> : (
      <div className="wr-box">
        {sortedBulletin.map((post, index) => {
          const canEdit = isAdmin || identity === post.author
          const confirmed = Array.isArray(post.confirmedBy) ? post.confirmedBy : []
          const read = confirmed.includes(identity)
          const isTarget = post.id === selectedPostId
          const movable = neighbor => neighbor && !!neighbor.pinned === !!post.pinned
          return <article key={post.id} ref={isTarget ? target : null} className="wr-post" data-selected={isTarget}>
            <header>
              <span className="wr-avatar">{Array.from(post.author || '')[0]}</span>
              <strong>{post.author}</strong>
              <time>{new Date(post.updatedAt || post.createdAt).toLocaleDateString('ja-JP')}</time>
              {post.pinned && <span><Pin size={15} />固定</span>}
              {post.important && <span><Star size={15} />重要</span>}
            </header>
            {editingBulletinId === post.id && canEdit
              ? <Composer editing value={editingBulletinText} onChange={setEditingBulletinText}
                  onCancel={cancelEditBulletin} onSave={saveEditBulletin} />
              : <div>
                  <p>{post.message}</p>
                  <div className="wr-flex">
                    <button type="button" className="wr-soft" aria-pressed={read} onClick={() => toggleConfirmBulletin(post.id)}>
                      <Check size={17} />{read ? '確認済み' : '確認する'}
                    </button>
                    <small>{confirmed.length} 名{confirmed.length > 0 && '　' + confirmed.join('、')}</small>
                    <details>
                      <summary>操作</summary>
                      <div className="wr-flex">
                        <button type="button" className="wr-soft" title="上へ移動" aria-label="上へ移動"
                          disabled={!movable(sortedBulletin[index - 1])} onClick={() => moveBulletin(post.id, -1)}><ArrowUp size={18} /></button>
                        <button type="button" className="wr-soft" title="下へ移動" aria-label="下へ移動"
                          disabled={!movable(sortedBulletin[index + 1])} onClick={() => moveBulletin(post.id, 1)}><ArrowDown size={18} /></button>
                        <button type="button" className="wr-soft" aria-pressed={!!post.important} onClick={() => toggleImportantBulletin(post.id)}><Star size={17} />重要</button>
                        <button type="button" className="wr-soft" aria-pressed={!!post.pinned} onClick={() => togglePinBulletin(post.id)}><Pin size={17} />固定</button>
                        {canEdit && <>
                          <button type="button" className="wr-soft" disabled={showNewBulletin || editingBulletinId != null}
                            onClick={() => startEditBulletin(post)}><PenLine size={17} />編集</button>
                          <button type="button" className="wr-soft wr-remove" onClick={() => {
                            if (window.confirm('この伝言を削除しますか？')) deleteBulletin(post.id)
                          }}><Trash2 size={17} />削除</button>
                        </>}
                      </div>
                    </details>
                  </div>
                </div>}
          </article>
        })}
      </div>
    )}
  </>
}

function Notes({
  tab, identity, schedule, scheduleTypeLabel, meetings, isMonthLocked, AutoTextarea,
  myMemo, setMyMemo, memos, setMemo, meetingNotes, setMeetingNote, day, setDay,
}) {
  const meeting = tab === 'meeting'
  const personal = tab === 'personal'
  const options = meeting ? meetings : schedule
  const session = options.find(item => item.key === day) || options[0]
  const title = noteTabs.find(item => item.id === tab).title
  if (!session && !personal) return <p className="wr-empty">今月の{meeting ? '例会' : '予定'}はありません。</p>
  const notes = meeting ? meetingNotes : memos
  const save = meeting ? setMeetingNote : setMemo
  return <>
    <div className="wr-heading">
      {personal ? <strong>{identity} さん</strong> : (
        <select aria-label={meeting ? '例会日' : '日付'} value={session.key} onChange={event => setDay(event.target.value)}>
          {options.map(item => <option key={item.key} value={item.key}>{item.label}　{scheduleTypeLabel(item)}</option>)}
        </select>
      )}
      <small>{personal ? '自分用' : '共有'}</small>
    </div>
    <section className="wr-box wr-section">
      {tab === 'memo' && (session.closed ? <small>わをん休み</small> : (
        <div className="wr-facts">
          <small>来る人：{session.selectedTeachers.join('、') || 'なし'}</small>
          <small>例会のみ：{session.meetingOnlyTeachers.join('、') || 'なし'}</small>
          {session.selectedMaybeTeachers.length > 0 && <small>△から追加：{session.selectedMaybeTeachers.join('、')}</small>}
          {session.unassignedClasses?.length > 0 && <small className="wr-remove">未担当：{session.unassignedClasses.join('、')}</small>}
        </div>
      ))}
      <label>{title}
        <AutoTextarea rows={10} value={personal ? myMemo : notes[session.key] ?? ''}
          onChange={event => personal ? setMyMemo(event.target.value) : save(session.key, event.target.value)} />
      </label>
      {isMonthLocked && <small>この月は確定済みですが、メモと会議記録は編集できます。</small>}
    </section>
  </>
}

function SavedSchedules({ archiveEntries, downloadArchive, deleteArchive, ExportActions, isAdmin }) {
  return <>
    <div className="wr-heading"><h2>保存済みの担当表</h2></div>
    {!archiveEntries.length ? <p className="wr-empty">まだ確定済みの月はありません。</p> : (
      <div className="wr-box">
        {archiveEntries.map(([key, arc]) => (
          <div key={key} className="wr-flex wr-download">
            <strong>{arc.label}<small>確定日：{new Date(arc.savedAt).toLocaleDateString('ja-JP')}</small></strong>
            <button type="button" className="wr-link" onClick={() => downloadArchive(key, arc)}><Download size={18} />ダウンロード</button>
            {isAdmin && <button type="button" className="wr-link wr-remove" aria-label={arc.label + 'を削除'} title="削除"
              onClick={() => { if (window.confirm(arc.label + 'の保存済み担当表を削除しますか？')) deleteArchive(key) }}><Trash2 size={18} /></button>}
          </div>
        ))}
      </div>
    )}
    <div className="wr-heading"><h2>表示月の担当表</h2></div>
    {ExportActions()}
  </>
}

export function CollabViewNew(props) {
  const { schedule, meetingNotes, memos, myMemo, mobile } = props
  const [tab, setTab] = useState('board')
  const [day, setDay] = useState('')
  const meetings = schedule.filter(session => session.meeting && !session.closed)
  const recent = [...meetings].reverse().find(session => meetingNotes[session.key])
  const saved = schedule.flatMap(session => [
    ...(session.meeting && !session.closed && meetingNotes[session.key] ? [{ id: 'meeting', session, title: '例会記録' }] : []),
    ...(memos[session.key] ? [{ id: 'memo', session, title: '各回メモ' }] : []),
  ]).reverse()
  if (myMemo) saved.push({ id: 'personal', title: '自分メモ' })
  const navigate = (next, session) => {
    setTab(next)
    setDay(session?.key ?? '')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  return <section className={'wr' + (mobile ? ' wr-mobile' : '')}>
    <div className="wr-cols">
      <div>
        <nav className="wr-tabs" aria-label="伝言板とメモ">
          {noteTabs.map(item => <button type="button" key={item.id} aria-pressed={tab === item.id}
            onClick={() => navigate(item.id)}>{item.short}</button>)}
        </nav>
        {tab === 'board' ? <Board {...props} /> : tab === 'saved' ? <SavedSchedules {...props} />
          : <Notes {...props} tab={tab} meetings={meetings} day={day} setDay={setDay} />}
      </div>
      <aside>
        {tab === 'board' ? <>
          <div className="wr-heading"><h2>メモ</h2></div>
          <div className="wr-box">
            {noteTabs.filter(item => item.icon).map(({ id, title, icon: Icon }) => (
              <button type="button" className="wr-row" key={id} onClick={() => navigate(id)}>
                <Icon size={19} /><strong>{title}</strong><small>{id === 'personal' ? '自分用' : '共有'}</small><ChevronRight size={16} />
              </button>
            ))}
          </div>
          {recent && <>
            <div className="wr-heading">
              <h2>今月の例会</h2>
              <button type="button" className="wr-link" onClick={() => navigate('meeting', recent)}>開く<ChevronRight size={16} /></button>
            </div>
            <div className="wr-box wr-section">
              <small>{recent.label}（土）</small>
              <p className="wr-clip">{meetingNotes[recent.key]}</p>
            </div>
          </>}
        </> : <>
          <div className="wr-heading"><h2>今月の記録・メモ</h2></div>
          {saved.length ? <div className="wr-box">
            {saved.map(({ id, title, session }) => (
              <button type="button" className="wr-row" key={id + session?.key} onClick={() => navigate(id, session)}>
                <NotepadText size={18} /><strong>{title}</strong><small>{session?.label || '自分用'}</small><ChevronRight size={16} />
              </button>
            ))}
          </div> : <p className="wr-empty">今月の記録・メモはありません。</p>}
        </>}
      </aside>
    </div>
  </section>
}
