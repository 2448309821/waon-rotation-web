import test from 'node:test'
import assert from 'node:assert/strict'
import { appearanceFor, previousReports, readMonth, stepMonth, reportSyncLabel, responses, rosterAttendanceBehavior, studentCountFor } from './plannerView.js'

test('a merged headcount uses the two old values only until the combined value is set, including zero', () => {
  const defaults = { わかば: 2, 入門: 3 }
  const combined = 'わかば・入門'
  assert.equal(studentCountFor(combined, defaults), 5)
  assert.equal(studentCountFor(combined, defaults, { 入門: 4 }), 6)
  assert.equal(studentCountFor(combined, { ...defaults, [combined]: 7 }), 7)
  assert.equal(studentCountFor(combined, defaults, { 入門: 4, [combined]: 0 }), 0)
  assert.equal(studentCountFor('入門', defaults, { [combined]: 7 }), 3)
})

test('joint class handoff shows the last saved notes of each old class until a joint report is saved', () => {
  const reports = { '2026-12': { a: {}, b: {}, c: {} }, '2027-1': {} }
  const timeline = [
    { id: 'a', dateTimestamp: 1, className: 'わかば', monthKey: '2026-12' },
    { id: 'b', dateTimestamp: 2, className: 'わかば', monthKey: '2026-12' },
    { id: 'c', dateTimestamp: 2, className: '入門', monthKey: '2026-12' },
    { id: 'd', dateTimestamp: 3, className: 'わかば・入門', monthKey: '2027-1' },
    { id: 'e', dateTimestamp: 4, className: 'わかば・入門', monthKey: '2027-1' },
  ]
  const previous = index => previousReports(timeline, reports, timeline[index]).map(item => item.id)
  assert.deepEqual(previous(1), ['a'])
  assert.deepEqual(previous(3), ['b', 'c'])
  reports['2027-1'].d = {}
  assert.deepEqual(previous(4), ['d'])
  assert.deepEqual(previous(3), ['b', 'c'])
})

test('the original design is the default and each teacher chooses independently', () => {
  const prefs = { one: 'a', two: 'c', three: 'classic', four: 'invalid' }
  assert.deepEqual(appearanceFor(prefs, 'new'), { design: 'classic', showNotice: true })
  assert.deepEqual(appearanceFor(prefs, 'one'), { design: 'a', showNotice: false })
  assert.deepEqual(appearanceFor(prefs, 'two'), { design: 'c', showNotice: false })
  assert.deepEqual(appearanceFor(prefs, 'three'), { design: 'classic', showNotice: false })
  assert.equal(appearanceFor(prefs, 'four').design, 'classic')
})

test('the register and home view count real answers, not the class scheduling defaults', () => {
  const [lesson, event] = responses({
    sessions: [{ key: '1/9' }, { key: '1/16', eventLabel: '交流会' }],
    monthTeachers: [{ name: 'one', defaultStatus: 'yes' }, { name: 'two' }],
    attendance: { two: { '1/9': 'maybe_meeting', '1/16': 'yes' } },
    statusOptions: [{ id: 'maybe_meeting', behavior: 'maybe_meeting' }, { id: 'yes', behavior: 'yes' }],
  })
  assert.deepEqual(lesson.totals, { yes: 0, maybe: 1, no: 0, meeting_only: 0, blank: 1 })
  assert.deepEqual(event.totals, { yes: 1, maybe: 0, no: 1, meeting_only: 0, blank: 0 })
})

test('an unanswered event is counted as absent even with a present default', () => {
  const options = [{ id: 'yes', behavior: 'yes' }, { id: 'maybe', behavior: 'maybe' }]
  assert.equal(rosterAttendanceBehavior(options, undefined, 'yes', true), 'no')
  assert.equal(rosterAttendanceBehavior(options, 'yes', 'no', true), 'yes')
  assert.equal(rosterAttendanceBehavior(options, 'maybe', 'no', true), 'maybe')
  assert.equal(rosterAttendanceBehavior(options, undefined, 'yes', false), 'yes')
})

test('month navigation stays in range and crosses years in both directions', () => {
  assert.deepEqual(stepMonth(2026, 12, 1), { year: 2027, month: 1 })
  assert.deepEqual(stepMonth(2026, 1, -1), { year: 2025, month: 12 })
  assert.deepEqual(stepMonth(2020, 1, -1), { year: 2020, month: 1 })
  assert.deepEqual(readMonth('2027-00', new Date(2026, 10, 1)), { year: 2026, month: 11 })
  assert.deepEqual(readMonth('2027-01'), { year: 2027, month: 1 })
})

test('an empty, pending or failed report is not marked as saved', () => {
  assert.equal(reportSyncLabel(false, 'ready', false), '未入力')
  assert.equal(reportSyncLabel(true, 'ready', false), '未同期')
  assert.equal(reportSyncLabel(true, 'saving', false), '保存中')
  assert.equal(reportSyncLabel(true, 'error', false), '同期失敗')
  assert.equal(reportSyncLabel(true, 'ready', true), '保存済み')
})
