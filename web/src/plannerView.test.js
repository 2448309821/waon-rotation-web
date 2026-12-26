import test from 'node:test'
import assert from 'node:assert/strict'
import { appearanceFor, readMonth, stepMonth, reportSyncLabel, responses, rosterAttendanceBehavior } from './plannerView.js'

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
