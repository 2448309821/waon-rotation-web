import test from 'node:test'
import assert from 'node:assert/strict'

import { ALL_CLASSES, DEFAULT_CLASSES, DEFAULT_STATUS_OPTIONS, DEFAULT_TEACHERS, buildSchedule, generateSessions, sessionTypeOptions, teachersForMonth } from './schedule.js'

test('a generic event stays open without classes and keeps its own label', () => {
  assert.ok(sessionTypeOptions.some(option => option.value === 'event' && option.label === 'イベント'))
  const days = generateSessions(2026, 12, {'2026-12': {'12/12': 'event'}},
    {'2026-12': {'12/12': ['X']}}, {'2026-12': {'12/12': {X: 'A'}}}, {}, ['X'], ['X'])
  const schedule = buildSchedule({}, days, [{ name: 'A', classes: ['X'], defaultStatus: 'yes' }], yesStatus)
  const day = schedule.find(session => session.key === '12/12')
  assert.equal(day.closed, false)
  assert.deepEqual(day.requiredClasses, [])
  assert.deepEqual(day.assignments, {})
  assert.deepEqual(day.unassignedClasses, [])
  assert.equal(day.special, 'イベント')
  assert.equal(schedule.find(session => session.key === '12/19').special, '交流会')
})

test('December year-end event stays open without lessons, even with previous overrides', () => {
  const make = types => generateSessions(2026, 12, types, {}, {'2026-12': {'12/19': {X:'A'}}}, {}, ['X'], ['X'])
  const days = make({})
  const event = buildSchedule({}, days, [{name:'A', classes:['X'], defaultStatus:'yes'}], yesStatus)[2]
  assert.equal(event.eventLabel, '交流会')
  assert.equal(event.closed, false)
  assert.deepEqual(event.assignments, {})
  assert.deepEqual(event.unassignedClasses, [])
  assert.equal(event.special, '交流会')
  assert.equal(event.specialNote, '')
  assert.equal(days[3].closed, true)
  assert.equal(make({'2026-12': {'12/19':'normal'}})[2].eventLabel, '')
})

const yesStatus = [{ id: 'yes', label: '○', behavior: 'yes' }]

test('January 2027 starts a single weekly joint class, keeping earlier classes and the New Year break', () => {
  const month = (year, m, rules = {}) => generateSessions(year, m, {}, {}, {}, {}, DEFAULT_CLASSES, ALL_CLASSES, rules)
  assert.deepEqual(month(2026, 12)[1].requiredClasses, ['きく', 'さくら', 'わかば', '入門'])
  assert.deepEqual(month(2026, 12)[0].requiredClasses, ['きく', 'さくら', 'わかば', '入門(denji)', '入門(王)'])
  const january = month(2027, 1)
  assert.deepEqual(january.filter(s => !s.closed).map(s => s.key), ['1/9', '1/16', '1/23', '1/30'])
  for (const day of [...january.slice(1), ...month(2027, 2, { wangSplit: false }), ...month(2028, 1)]) {
    assert.deepEqual(day.requiredClasses, ['きく', 'さくら', 'わかば・入門'])
  }
  assert.deepEqual(DEFAULT_CLASSES, ['きく', 'さくら', 'わかば', '入門'])
})

test('either original qualification is sufficient, but absence, start month and unrelated qualifications still matter', () => {
  const teachers = [
    { name: 'A', classes: ['わかば'] },
    { name: 'B', classes: ['入門'] },
    { name: 'C', classes: ['さくら'], defaultStatus: 'yes' },
    { name: 'D', classes: ['入門'], activeFromMonth: '2027-02', defaultStatus: 'yes' },
  ]
  const sessions = generateSessions(2027, 1, {}, {}, {}, {}, ['わかば', '入門'], ALL_CLASSES)
  const result = buildSchedule({ A: { '1/9': 'yes' }, B: { '1/16': 'yes' } }, sessions, teachers, yesStatus, { monthKey: '2027-1' })
  assert.deepEqual(result[1].assignments, { 'わかば・入門': 'A' })
  assert.deepEqual(result[2].assignments, { 'わかば・入門': 'B' })
  assert.deepEqual(result[3].unassignedClasses, ['わかば・入門'])
  assert.deepEqual(teachersForMonth(teachers, '2026-12')[1].classes, ['入門'])
  assert.deepEqual(teachersForMonth(teachers, '2027-02')[3].classes, ['わかば・入門'])
})

test('explicit classes, manual selections and event dates respect the merged slot', () => {
  const sessions = generateSessions(2027, 1, { '2027-1': { '1/16': 'event' } },
    { '2027-1': { '1/9': ['わかば', '入門', '特別'], '1/23': [], '1/30': ['わかば・入門'] } },
    { '2027-1': { '1/9': { 入門: 'A' }, '1/16': { 入門: 'A' }, '1/23': { 'わかば・入門': 'B' }, '1/30': { 'わかば・入門': 'B' } } },
    {}, DEFAULT_CLASSES, [...ALL_CLASSES, '特別'])
  const result = buildSchedule({}, sessions, [], yesStatus)
  assert.deepEqual(result[1].requiredClasses, ['わかば・入門', '特別'])
  assert.deepEqual(result[1].assignments, { 'わかば・入門': 'A' })
  assert.deepEqual(result[2].assignments, {})
  assert.deepEqual(result[3].assignments, {})
  assert.deepEqual(result[4].assignments, { 'わかば・入門': 'B' })
})

test('changing joint eligibility or defaults does not modify earlier qualifications or individual classes', () => {
  const teachers = [{ name: 'A', classes: ['入門'], combinedClassEligible: false }, { name: 'B', classes: [], combinedClassEligible: true }]
  assert.deepEqual(teachersForMonth(teachers, '2027-1').map(t => t.classes), [[], ['わかば・入門']])
  assert.deepEqual(teachersForMonth(teachers, '2026-12').map(t => t.classes), [['入門'], []])
  const sessions = generateSessions(2027, 2, {}, {}, {}, {}, DEFAULT_CLASSES, ALL_CLASSES, { combinedClassOpen: false })
  assert.deepEqual(sessions[0].requiredClasses, ['きく', 'さくら'])
})

function session(key, manualAssignments = {}) {
  return {
    key,
    label: key,
    requiredClasses: ['X', 'Y'],
    manualAssignments,
    meeting: false,
    closed: false,
  }
}

test('random assignment avoids repeating the same class for a teacher when teachers can swap', () => {
  const teachers = [
    { name: 'A', classes: ['X', 'Y'], defaultStatus: 'yes' },
    { name: 'B', classes: ['X', 'Y'], defaultStatus: 'yes' },
  ]

  const schedule = buildSchedule(
    {},
    [session('1/1'), session('1/8')],
    teachers,
    yesStatus,
    { random: true, randomSeed: '0', avoidRepeatedClasses: true },
  )

  for (const teacher of teachers) {
    const assignedClasses = schedule.flatMap((entry) => (
      Object.entries(entry.assignments)
        .filter(([, teacherName]) => teacherName === teacher.name)
        .map(([className]) => className)
    ))
    assert.equal(new Set(assignedClasses).size, 2)
  }
})

test('repeated classes remain allowed when capability rules leave no alternative', () => {
  const teachers = [
    { name: 'A', classes: ['X'], defaultStatus: 'yes' },
    { name: 'B', classes: ['Y'], defaultStatus: 'yes' },
  ]

  const schedule = buildSchedule(
    {},
    [session('1/1'), session('1/8')],
    teachers,
    yesStatus,
    { random: true, randomSeed: '0', avoidRepeatedClasses: true },
  )

  assert.deepEqual(schedule.map((entry) => entry.assignments), [
    { X: 'A', Y: 'B' },
    { X: 'A', Y: 'B' },
  ])
})

test('looks ahead and swaps the first week when the next week has only one eligible teacher', () => {
  const teachers = [
    { name: 'B', classes: ['X', 'Y'], defaultStatus: 'yes', maxMonthlyAssignments: 2 },
    { name: 'A', classes: ['X', 'Y'], defaultStatus: 'no', maxMonthlyAssignments: 1 },
    { name: 'C', classes: ['Y'], defaultStatus: 'no', maxMonthlyAssignments: 1 },
  ]
  const attendance = { A: { '1/1': 'yes' }, C: { '1/15': 'yes' } }
  const sessions = [
    session('1/1'),
    { ...session('1/8'), eventLabel: 'イベント' },
    session('1/15'),
  ]
  const rules = { avoidRepeatedClasses: true }
  const original = buildSchedule(attendance, sessions, teachers, yesStatus, { ...rules, optimizeRepeats: false })
  const improved = buildSchedule(attendance, sessions, teachers, yesStatus, rules)
  assert.deepEqual(original.map(day => day.assignments), [{ X: 'B', Y: 'A' }, {}, { X: 'B', Y: 'C' }])
  assert.deepEqual(improved.map(day => day.assignments), [{ X: 'A', Y: 'B' }, {}, { X: 'B', Y: 'C' }])
  assert.deepEqual(improved.map(day => day.selectedTeachers), original.map(day => day.selectedTeachers))
  assert.deepEqual(improved.map(day => day.unassignedClasses), original.map(day => day.unassignedClasses))

  const withManual = buildSchedule(attendance, [session('1/1', { X: 'B' }), ...sessions.slice(1)], teachers, yesStatus, rules)
  assert.deepEqual(withManual.map(day => day.assignments), original.map(day => day.assignments))
})

test('coordinates more than two lesson dates without changing selected teachers', () => {
  const teachers = [
    { name: 'B', classes: ['X', 'Y'], defaultStatus: 'yes' },
    { name: 'A', classes: ['X', 'Y'], defaultStatus: 'yes' },
    { name: 'C', classes: ['Y'], defaultStatus: 'no' },
  ]
  const attendance = { A: { '1/22': 'no' }, C: { '1/22': 'yes' } }
  const sessions = ['1/1', '1/8', '1/15', '1/22'].map(key => session(key))
  const result = buildSchedule(attendance, sessions, teachers, yesStatus, { avoidRepeatedClasses: true })
  assert.deepEqual(result.map(day => day.assignments), [
    { X: 'A', Y: 'B' },
    { X: 'B', Y: 'A' },
    { X: 'A', Y: 'B' },
    { X: 'B', Y: 'C' },
  ])
})

test('a monthly-repeat tie avoids repeating the class from the immediately previous session', () => {
  const teachers = [
    { name: 'A', classes: ['X', 'Y'], defaultStatus: 'yes' },
    { name: 'B', classes: ['X', 'Y'], defaultStatus: 'yes' },
  ]

  const schedule = buildSchedule(
    {},
    [
      session('1/1', { X: 'A', Y: 'B' }),
      session('1/8', { X: 'B', Y: 'A' }),
      session('1/15'),
    ],
    teachers,
    yesStatus,
    { random: true, randomSeed: '1', avoidRepeatedClasses: true },
  )

  assert.deepEqual(schedule[2].assignments, { X: 'A', Y: 'B' })
})

test('an automatic assignment does not give a second class to a manually assigned teacher', () => {
  const teachers = [
    { name: 'A', classes: ['X', 'Y'], defaultStatus: 'yes' },
    { name: 'B', classes: ['Y'], defaultStatus: 'yes' },
  ]

  const schedule = buildSchedule(
    {},
    [session('1/1', { X: 'A' })],
    teachers,
    yesStatus,
    { random: false, avoidRepeatedClasses: true },
  )

  assert.deepEqual(schedule[0].assignments, { X: 'A', Y: 'B' })
})

test('a December joiner is absent from earlier months and waits for declared attendance', () => {
  assert.deepEqual(DEFAULT_TEACHERS.at(-1), {
    name: 'インシカン', remote: false, skipMeeting: false,
    defaultStatus: 'no', activeFromMonth: '2026-12', classes: ['入門'],
  })
  const teachers = [
    { name: 'New', classes: ['入門'], activeFromMonth: '2026-12', defaultStatus: 'no' },
  ]
  const lesson = { ...session('12/5'), requiredClasses: ['入門', '入門(王)'] }
  const statuses = [
    ...yesStatus,
    { id: 'no', label: '×', behavior: 'no' },
  ]

  assert.deepEqual(teachersForMonth(teachers, '2026-11'), [])
  assert.deepEqual(teachersForMonth(teachers, '2026-12'), teachers)
  assert.deepEqual(buildSchedule({ New: { '12/5': 'yes' } }, [lesson], teachers, statuses, { monthKey: '2026-11' })[0].assignments, {})
  assert.deepEqual(buildSchedule({}, [lesson], teachers, statuses, { monthKey: '2026-12' })[0].assignments, {})
  assert.deepEqual(buildSchedule({ New: { '12/5': 'yes' } }, [lesson], teachers, statuses, { monthKey: '2026-12' })[0].assignments, { 入門: 'New' })
})

test('monthly planning covers teachers with limited availability across seeds', () => {
  const teachers = [
    { name: 'A', classes: ['K', 'S'], defaultStatus: 'yes' },
    { name: 'B', classes: ['K'], defaultStatus: 'no' },
    { name: 'C', classes: ['S'], defaultStatus: 'yes', maxMonthlyAssignments: 2 },
    { name: 'D', classes: ['S'], defaultStatus: 'yes' },
    { name: 'E', classes: ['S'], defaultStatus: 'no' },
  ]
  const days = ['a', 'b', 'c'].map(key => ({ key, requiredClasses: ['K', 'S'] }))
  const attendance = { B: { b: 'yes' }, E: { a: 'yes' } }
  const run = (randomSeed, options = {}) => buildSchedule(attendance, days, teachers, DEFAULT_STATUS_OPTIONS, {
    random: true, randomSeed, monthKey: '2027-1', avoidRepeatedClasses: true, ...options,
  })
  const variants = new Set()
  for (let i = 0; i < 24; i++) {
    const plan = run(String(i))
    const loads = teachers.map(t => plan.filter(day => day.selectedTeachers.includes(t.name)).length)
    assert.deepEqual(loads.sort(), [1, 1, 1, 1, 2])
    assert.deepEqual(plan.map(day => day.assignments.K), ['A', 'B', 'A'])
    assert.deepEqual(plan.flatMap(day => day.unassignedClasses), [])
    assert.equal(plan[0].assignments.S, 'E')
    variants.add(JSON.stringify(plan.map(day => day.assignments)))
  }
  assert.ok(variants.size > 1)
  assert.deepEqual(run('repeat'), run('repeat'))
  assert.equal(run('fixed', { random: false })[0].assignments.S, 'E')
  // Legacy selection misses the single opportunity of the last teacher.
  assert.equal(run('0', { optimizeRepeats: false }).some(day => day.selectedTeachers.includes('E')), false)
})

test('a flexible teacher leaves a scarce opportunity to someone available only once', () => {
  const teachers = ['A', 'B', 'C'].map(name => ({ name, classes: ['X'], defaultStatus: 'yes' }))
  const days = ['a', 'b', 'c'].map(key => ({ key, requiredClasses: ['X'] }))
  const result = buildSchedule({ B: { b: 'no', c: 'no' }, C: { c: 'no' } }, days, teachers, yesStatus)
  assert.deepEqual(result.map(day => day.assignments.X), ['B', 'C', 'A'])
})

test('future manual work reserves monthly capacity, and only actual substitutes are reported', () => {
  const teachers = [
    { name: 'A', classes: ['X'], maxMonthlyAssignments: 1, defaultStatus: 'yes' },
    { name: 'B', classes: ['X'], defaultStatus: 'maybe_meeting' },
    { name: 'C', classes: ['Y'], defaultStatus: 'maybe_meeting' },
    { name: 'D', classes: ['Y'], defaultStatus: 'yes' },
    { name: 'E', classes: ['Z'], defaultStatus: 'meeting_only' },
  ]
  const first = { ...session('a'), meeting: true, requiredClasses: ['X', 'Y', 'Z'] }
  const last = { ...session('b', { X: 'A' }), requiredClasses: ['X'] }
  const [a, b] = buildSchedule({}, [first, last], teachers, DEFAULT_STATUS_OPTIONS)
  assert.deepEqual(a.assignments, { X: 'B', Y: 'D' })
  assert.deepEqual(a.selectedMaybeTeachers, ['B'])
  assert.deepEqual(a.maybeMeetingTeachers, ['C'])
  assert.deepEqual(a.unassignedClasses, ['Z'])
  assert.deepEqual(b.assignments, { X: 'A' })
  assert.deepEqual(b.notes, ['手動設定あり'])
  const fallback = buildSchedule({ B: { a: 'no' } }, [first, last], teachers, DEFAULT_STATUS_OPTIONS)
  assert.equal(fallback[0].assignments.X, 'A')
  assert.ok(fallback[1].notes.includes('月上限超過: A'))
})

test('consecutive teaching is avoided even when teachers could switch classes', () => {
  const classes = ['W', 'X', 'Y', 'Z']
  const teachers = [...'ABCDEFGHI'].map(name => ({ name, classes, defaultStatus: 'yes' }))
  const days = [...'12345'].map(key => ({ key, requiredClasses: classes }))
  const plan = buildSchedule({}, days, teachers, yesStatus, { random: true, randomSeed: 'rotation' })
  for (const [i, day] of plan.entries()) {
    assert.equal(day.selectedTeachers.length, 4)
    assert.ok(day.selectedTeachers.every(name => !plan[i - 1]?.selectedTeachers.includes(name)))
  }
})

test('a new seed can select a different teacher even for a single class', () => {
  const teachers = [...'ABC'].map(name => ({ name, classes: ['X'], defaultStatus: 'yes' }))
  const draws = Array.from({ length: 32 }, (_, i) => buildSchedule(
    {}, [{ key: 'a', requiredClasses: ['X'] }], teachers, yesStatus, { random: true, randomSeed: String(i) },
  )[0].assignments.X)
  assert.deepEqual(new Set(draws), new Set(['A', 'B', 'C']))
})
