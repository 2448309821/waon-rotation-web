import { planMonthlyRoster } from './monthlyRoster.js'

export const ALL_CLASSES = ['きく', 'さくら', 'わかば', '入門', '入門(denji)', '入門(王)']
export const DEFAULT_CLASSES = ['きく', 'さくら', 'わかば', '入門']

export const DEFAULT_TEACHERS = [
  { name: '岡本', remote: true,  skipMeeting: false, defaultStatus: 'no', classes: ['きく', 'さくら', 'わかば', '入門', '入門(denji)', '入門(王)'] },
  { name: '柴田', remote: false, skipMeeting: false, defaultStatus: 'no', classes: ['さくら', 'わかば', '入門', '入門(denji)', '入門(王)'] },
  { name: '今村', remote: false, skipMeeting: true,  defaultStatus: 'no', classes: ['さくら', 'わかば', '入門', '入門(denji)', '入門(王)'] },
  { name: '門馬', remote: false, skipMeeting: false, defaultStatus: 'no', classes: ['さくら', 'わかば', '入門', '入門(denji)', '入門(王)'] },
  { name: '蔦尾', remote: false, skipMeeting: false, defaultStatus: 'no', classes: ['さくら', 'わかば', '入門', '入門(denji)', '入門(王)'] },
  { name: '岡崎', remote: true,  skipMeeting: false, defaultStatus: 'no', classes: ['きく', 'さくら'] },
  { name: '相良', remote: false, skipMeeting: false, defaultStatus: 'no', classes: ['きく', 'さくら', 'わかば', '入門', '入門(denji)', '入門(王)'] },
  { name: '裴',   remote: false, skipMeeting: false, defaultStatus: 'no', classes: ['さくら', '入門(王)'] },
  { name: 'インシカン', remote: false, skipMeeting: false, defaultStatus: 'no', activeFromMonth: '2026-12', classes: ['入門'] },
]

export const COMBINED_CLASS = 'わかば・入門'
export const PREVIOUS_CLASSES = ['わかば', '入門']
const mergedNames = [...PREVIOUS_CLASSES, '入門(denji)', '入門(王)', COMBINED_CLASS]

export function combinedClassActive(monthKey) {
  const [year, month] = monthKey.split('-').map(Number)
  return year * 12 + month >= 2027 * 12 + 1
}

// Project the shared catalogue for the requested month, never rewrite past rosters.
export function classesForMonth(classes, monthKey, combinedEnabled) {
  if (!combinedClassActive(monthKey)) return classes
  const result = []
  for (const cls of classes) {
    if (!mergedNames.includes(cls)) result.push(cls)
    else if (combinedEnabled !== false && !result.includes(COMBINED_CLASS)) result.push(COMBINED_CLASS)
  }
  if (combinedEnabled && !result.includes(COMBINED_CLASS)) result.push(COMBINED_CLASS)
  return result
}

export function teacherForMonth(teacher, monthKey) {
  if (!combinedClassActive(monthKey)) return teacher
  const eligible = teacher.combinedClassEligible ?? teacher.classes.some(cls => PREVIOUS_CLASSES.includes(cls) || cls === COMBINED_CLASS)
  return { ...teacher, classes: classesForMonth(teacher.classes, monthKey, eligible) }
}

export function teachersForMonth(teachers, monthKey) {
  const [year, month] = String(monthKey).split('-').map(Number)
  const target = year * 12 + month
  return teachers.filter((teacher) => {
    if (!teacher.activeFromMonth) return true
    const [startYear, startMonth] = String(teacher.activeFromMonth).split('-').map(Number)
    return target >= startYear * 12 + startMonth
  }).map(teacher => teacherForMonth(teacher, monthKey))
}

// status.behavior controls scheduling logic; label is user-facing display text
export const DEFAULT_STATUS_OPTIONS = [
  { id: 'yes',           label: '○',        behavior: 'yes' },
  { id: 'maybe',         label: '△',        behavior: 'maybe' },
  { id: 'maybe_meeting', label: '△・会議○', behavior: 'maybe_meeting' },
  { id: 'no',            label: '×',        behavior: 'no' },
  { id: 'meeting_only',  label: '例会のみ',  behavior: 'meeting_only' },
]

// Behaviors used in scheduling logic
export const BEHAVIORS = [
  { value: 'yes',           label: '出席・担当あり (○ 相当)' },
  { value: 'maybe',         label: '人数不足なら担当 (△ 相当)' },
  { value: 'maybe_meeting', label: '人数不足なら担当、例会は確実に出席 (△・会議○)' },
  { value: 'no',            label: '欠席 (× 相当)' },
  { value: 'meeting_only',  label: '例会のみ参加、担当なし' },
]

const eventLabels = { event: 'イベント', social: '交流会' }

export const sessionTypeOptions = [
  ...Object.entries(eventLabels).map(([value, label]) => ({ value, label })),
  { value: 'normal',  label: '通常' },
  { value: 'meeting', label: '例会' },
  { value: 'holiday', label: 'やすみ' },
]

// ── Date helpers ──────────────────────────────────────────────────────────────

export function getSaturdaysInMonth(year, month) {
  const dates = []
  const d = new Date(year, month - 1, 1)
  while (d.getDay() !== 6) d.setDate(d.getDate() + 1)
  while (d.getMonth() === month - 1) {
    dates.push(new Date(d))
    d.setDate(d.getDate() + 7)
  }
  return dates
}

// Wang attends on odd weeks (1st, 3rd, 5th Saturday of the month)
function wangAttends(weekIndex) {
  return weekIndex % 2 === 1
}

// Smart default: Wang weeks auto-split 入門 into 入門(denji)+入門(王) if both exist in allClasses
function smartDefault(weekIndex, defaultClasses, allClasses, wangSplit) {
  if (wangSplit && wangAttends(weekIndex)) {
    const hasDenji = allClasses.includes('入門(denji)')
    const hasWang  = allClasses.includes('入門(王)')
    if (hasDenji && hasWang) {
      const base     = defaultClasses.filter(c => c !== '入門')
      const splitSet = new Set([...base, '入門(denji)', '入門(王)'])
      return allClasses.filter(c => splitSet.has(c))
    }
  }
  return [...defaultClasses]
}

const calendarDefaults = {
  '2026-12': {
    '12/19': 'social',
    '12/26': 'holiday',
  },
  '2027-1': { '1/2': 'holiday' },
}

export function combinedAssignments(manual, requiredClasses) {
  const result = { ...manual }
  const previous = new Set(mergedNames.map(cls => manual[cls]).filter(Boolean))
  for (const cls of mergedNames) delete result[cls]
  // Only carry an old selection over when there is one unambiguous teacher.
  const teacher = manual[COMBINED_CLASS] ?? (previous.size === 1 ? [...previous][0] : null)
  if (teacher && requiredClasses.includes(COMBINED_CLASS)) result[COMBINED_CLASS] = teacher
  return result
}

export function generateSessions(year, month, sessionTypesByMonth, sessionClassesByMonth, sessionManualByMonth = {}, sessionSpecialNotesByMonth = {}, defaultClasses, allClasses, specialRules = {}) {
  const { wangSplit = true } = specialRules
  const monthKey = `${year}-${month}`
  const typeMap  = sessionTypesByMonth[monthKey] ?? {}
  const classMap = sessionClassesByMonth[monthKey] ?? {}
  const manualMap = sessionManualByMonth[monthKey] ?? {}
  const specialNotesMap = sessionSpecialNotesByMonth[monthKey] ?? {}
  const combined = combinedClassActive(monthKey)
  const defaults = classesForMonth(defaultClasses, monthKey, specialRules.combinedClassOpen)

  return getSaturdaysInMonth(year, month).map((date, index) => {
    const key       = `${month}/${date.getDate()}`
    const type      = typeMap[key] ?? calendarDefaults[monthKey]?.[key] ?? (month === 4 ? 'meeting' : 'normal')
    const eventLabel = Object.hasOwn(eventLabels, type) ? eventLabels[type] : ''
    const weekIndex = index + 1
    const requiredClasses = eventLabel || type === 'holiday' ? []
      : classMap[key] ? classesForMonth(classMap[key], monthKey)
        : smartDefault(weekIndex, defaults, allClasses, !combined && wangSplit)
    const manual = manualMap[key] ?? {}
    return {
      key,
      monthKey,
      label: key,
      weekIndex,
      type,
      eventLabel,
      meeting: type === 'meeting',
      closed:  type === 'holiday',
      requiredClasses,
      classesOverridden: !!classMap[key],
      manualAssignments: combined ? combinedAssignments(manual, requiredClasses) : manual,
      specialNote: specialNotesMap[key] ?? '',
    }
  })
}

// ── Scheduling logic ──────────────────────────────────────────────────────────

function buildClassRules(teachers) {
  const rules = {}
  for (const t of teachers) {
    for (const cls of t.classes) {
      if (!rules[cls]) rules[cls] = new Set()
      rules[cls].add(t.name)
    }
  }
  return rules
}

function teacherPriorityScore(teacher, allTeachers, meeting) {
  return [
    meeting && teacher.remote      ? 0 : 1,
    meeting && teacher.skipMeeting ? 1 : 0,
    allTeachers.indexOf(teacher),
  ]
}

function comparePriority(a, b, allTeachers, meeting) {
  const la = teacherPriorityScore(a, allTeachers, meeting)
  const lb = teacherPriorityScore(b, allTeachers, meeting)
  for (let i = 0; i < la.length; i++) if (la[i] !== lb[i]) return la[i] - lb[i]
  return 0
}

function monthlyLimitOf(teacher) {
  if (teacher.maxMonthlyAssignments === '' || teacher.maxMonthlyAssignments == null) return null
  const limit = Number(teacher.maxMonthlyAssignments)
  return Number.isFinite(limit) && limit >= 0 ? limit : null
}

function isUnderMonthlyLimit(teacher, assignmentCounts) {
  const limit = monthlyLimitOf(teacher)
  return limit === null || (assignmentCounts[teacher.name] ?? 0) < limit
}

function countLimitOverage(chosen, assignmentCounts) {
  return chosen.reduce((sum, teacher) => {
    const limit = monthlyLimitOf(teacher)
    if (limit === null) return sum
    return sum + Math.max(0, (assignmentCounts[teacher.name] ?? 0) + 1 - limit)
  }, 0)
}

function countRepeatedClasses(assignment, classAssignmentCounts) {
  return Object.entries(assignment).reduce(
    (sum, [className, teacherName]) => sum + (classAssignmentCounts[teacherName]?.[className] ?? 0),
    0,
  )
}

function countPreviousSessionRepeats(assignment, previousAssignments) {
  return Object.entries(assignment).reduce(
    (sum, [className, teacherName]) => sum + (previousAssignments[className] === teacherName ? 1 : 0),
    0,
  )
}

function scoreAssignment(chosen, assignment, allTeachers, meeting, assignmentCounts = {}, classAssignmentCounts = {}, previousAssignments = {}) {
  return [
    -countLimitOverage(chosen, assignmentCounts),
    -countPreviousSessionRepeats(assignment, previousAssignments),
    -countRepeatedClasses(assignment, classAssignmentCounts),
    -chosen.reduce((s, t) => s + (assignmentCounts[t.name] ?? 0), 0),
    chosen.filter(t => t.remote && meeting).length,
    -chosen.filter(t => t.skipMeeting && meeting).length,
    -chosen.reduce((s, t) => s + allTeachers.indexOf(t), 0),
  ]
}

function compareScore(a, b) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]
  return 0
}

function permute(vals) {
  if (vals.length <= 1) return [vals]
  const out = []
  vals.forEach((v, i) => {
    const rest = vals.slice(0, i).concat(vals.slice(i + 1))
    permute(rest).forEach(tail => out.push([v, ...tail]))
  })
  return out
}

function combinations(vals, k, start = 0, prefix = [], results = []) {
  if (prefix.length === k) { results.push(prefix); return results }
  for (let i = start; i < vals.length; i++)
    combinations(vals, k, i + 1, [...prefix, vals[i]], results)
  return results
}

function seededRandom(seed) {
  let s = 0
  for (let i = 0; i < seed.length; i++) s = ((s << 5) - s + seed.charCodeAt(i)) | 0
  s = Math.abs(s) || 1
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646 }
}

function tryAssign(available, classes, classRules, allTeachers, meeting, random, seed, assignmentCounts = {}, classAssignmentCounts = {}, previousAssignments = {}) {
  if (available.length < classes.length) return null
  if (!random) {
    const sorted = [...available].sort((a, b) => comparePriority(a, b, allTeachers, meeting))
    let best = null, bestScore = null
    for (const chosen of combinations(sorted, classes.length)) {
      for (const ordered of permute(chosen)) {
        const assignment = Object.fromEntries(classes.map((cls, i) => [cls, ordered[i].name]))
        if (!classes.every(cls => classRules[cls]?.has(assignment[cls]))) continue
        const score = scoreAssignment(chosen, assignment, allTeachers, meeting, assignmentCounts, classAssignmentCounts, previousAssignments)
        if (!bestScore || compareScore(bestScore, score) < 0) { best = assignment; bestScore = score }
      }
    }
    return best
  }

  const rng = seededRandom(seed)
  const validAssignments = []
  let bestScore = null
  const sorted = [...available].sort((a, b) => comparePriority(a, b, allTeachers, meeting))
  for (const chosen of combinations(sorted, classes.length)) {
    for (const ordered of permute(chosen)) {
      const assignment = Object.fromEntries(classes.map((cls, i) => [cls, ordered[i].name]))
      if (!classes.every(cls => classRules[cls]?.has(assignment[cls]))) continue
      const score = scoreAssignment(chosen, assignment, allTeachers, meeting, assignmentCounts, classAssignmentCounts, previousAssignments)
      if (!bestScore || compareScore(bestScore, score) < 0) {
        bestScore = score
        validAssignments.length = 0
      }
      if (compareScore(score, bestScore) === 0) validAssignments.push(assignment)
    }
  }
  if (validAssignments.length === 0) return null
  const pick = Math.floor(rng() * validAssignments.length)
  return validAssignments[pick]
}

function tryAssignWithinMonthlyLimit(available, classes, classRules, allTeachers, meeting, random, seed, assignmentCounts = {}, classAssignmentCounts = {}, previousAssignments = {}) {
  return tryAssign(
    available.filter(t => isUnderMonthlyLimit(t, assignmentCounts)),
    classes,
    classRules,
    allTeachers,
    meeting,
    random,
    seed,
    assignmentCounts,
    classAssignmentCounts,
    previousAssignments,
  )
}

// ── Public API ────────────────────────────────────────────────────────────────

function classOrderOptions(day, classRules) {
  const baseline = day.assignments
  const movable = Object.keys(baseline).filter(cls => !Object.hasOwn(day.manualAssignments ?? {}, cls))
  const names = movable.map(cls => baseline[cls])
  const choices = [{ assignments: baseline, changed: 0 }]

  function addChoice(order) {
    if (!movable.every((cls, i) => classRules[cls]?.has(order[i]))) return
    const changed = order.reduce((count, name, i) => count + (name !== names[i] ? 1 : 0), 0)
    if (changed) choices.push({
      assignments: { ...baseline, ...Object.fromEntries(movable.map((cls, i) => [cls, order[i]])) },
      changed,
    })
  }

  if (movable.length <= 6) {
    if (movable.length > 1) for (const order of permute(names)) addChoice(order)
  } else {
    // Keep unusually large custom timetables responsive by considering pair swaps only.
    for (let i = 0; i < names.length; i++) {
      for (let j = i + 1; j < names.length; j++) {
        const order = [...names]
        order[i] = names[j]
        order[j] = names[i]
        addChoice(order)
      }
    }
  }
  return choices
}

function optimizeConsecutiveClasses(schedule, classRules) {
  const lessonDays = schedule.filter(day => !day.closed && !day.eventLabel)
  if (!lessonDays.some((day, i) => i > 0 && countPreviousSessionRepeats(day.assignments, lessonDays[i - 1].assignments))) {
    return schedule
  }

  // Each day keeps its teachers and open classes. Score paths across the month,
  // preferring fewer consecutive repeats, then fewer changes to the original plan.
  const better = (repeats, changed, best) => !best || repeats < best.repeats || (repeats === best.repeats && changed < best.changed)
  let paths = [{ assignments: {}, repeats: 0, changed: 0, previous: null }]
  for (const day of lessonDays) {
    paths = classOrderOptions(day, classRules).map(({ assignments, changed }) => {
      const entries = Object.entries(assignments)
      let best
      for (const previous of paths) {
        let repeats = previous.repeats
        for (const [cls, name] of entries) if (previous.assignments[cls] === name) repeats++
        const totalChanged = previous.changed + changed
        if (better(repeats, totalChanged, best)) {
          best = { day, assignments, repeats, changed: totalChanged, previous }
        }
      }
      return best
    })
  }

  const updated = new Map()
  const bestPath = paths.reduce((best, next) => better(next.repeats, next.changed, best) ? next : best)
  for (let path = bestPath; path.previous; path = path.previous) {
    if (path.assignments !== path.day.assignments) updated.set(path.day, { ...path.day, assignments: path.assignments })
  }
  return schedule.map(day => updated.get(day) ?? day)
}

export function buildSchedule(attendanceByTeacher, sessions, allTeachers, statusOptions, specialRules = {}) {
  const monthKey = specialRules.monthKey ?? sessions[0]?.monthKey
  const teachers = monthKey
    ? teachersForMonth(allTeachers, monthKey)
    : allTeachers
  const classRules = buildClassRules(teachers)
  // Map status id → behavior; unknown ids treated as 'no'
  const behaviorOf = Object.fromEntries(statusOptions.map(o => [o.id, o.behavior]))
  const random = specialRules.random === true
  const avoidRepeatedClasses = specialRules.avoidRepeatedClasses === true
  const seed = specialRules.randomSeed ?? monthKey ?? 'rotation'
  const assignmentCounts = {}
  const classAssignmentCounts = {}
  let previousAssignments = {}

  const lessonDays = sessions.filter(session => !session.closed && !session.eventLabel)
  const days = lessonDays.map((session, index) => {
    const fixed = new Set(Object.values(session.manualAssignments ?? {}))
    const classes = (session.requiredClasses ?? []).filter(cls => !Object.hasOwn(session.manualAssignments ?? {}, cls))
    const status = t => behaviorOf[attendanceByTeacher[t.name]?.[session.key] ?? t.defaultStatus ?? 'no']
    const candidates = []
    for (const teacher of teachers) {
      if (fixed.has(teacher.name)) continue
      const behavior = status(teacher)
      if (['yes', 'maybe', 'maybe_meeting'].includes(behavior)) {
        candidates.push({ teacher, maybe: behavior !== 'yes' })
      }
    }
    return { session, index, fixed, classes, candidates, status }
  })
  // Keep historical and locked schedules on their original selection rules.
  const balance = specialRules.optimizeRepeats !== false &&
    (!monthKey || Number(monthKey.split('-')[0]) >= 2027)
  const monthPlan = balance ? planMonthlyRoster(
    days, teachers.map(t => ({ name: t.name, limit: monthlyLimitOf(t) })),
    random ? seededRandom(`${seed}:roster`) : null,
  ) : null
  const bySession = new Map(days.map(day => [day.session, day]))
  const schedule = sessions.map(session => {
    if (session.closed || session.eventLabel) {
      return {
        ...session,
        special: session.eventLabel || 'わをん休み',
        assignments: {}, classes: [],
        selectedTeachers: [], selectedMaybeTeachers: [],
        meetingOnlyTeachers: [], unassignedClasses: [], notes: [],
      }
    }

    const manualAssignments = session.manualAssignments ?? {}
    const requiredClasses = session.requiredClasses ?? []

    // Apply manual assignments first
    let assignments = { ...manualAssignments }
    const { classes: remainingClasses, candidates, status } = bySession.get(session)
    const yesTeachers = candidates.filter(c => !c.maybe).map(c => c.teacher)
    const maybeTeachers = candidates.filter(c => c.maybe).map(c => c.teacher)
    const meetingOnlyTeachers = teachers.filter(t => status(t) === 'meeting_only')
    const maybeMeetingTeachers = teachers.filter(t => status(t) === 'maybe_meeting')

    const sessionSeed = `${seed}:${session.key}:${remainingClasses.join('|')}`
    let selectedMaybeTeachers = []
    let autoAssignments
    if (monthPlan) {
      const planned = monthPlan.get(session)
      const names = new Set(Object.values(planned))
      const chosen = teachers.filter(t => names.has(t.name))
      const filled = remainingClasses.filter(cls => Object.hasOwn(planned, cls))
      selectedMaybeTeachers = maybeTeachers.filter(t => names.has(t.name))
      // Rotate classes within the globally selected roster, never changing
      // who teaches. Avoid factorial enumeration on large custom timetables.
      autoAssignments = filled.length > 6 ? planned : tryAssign(
        chosen, filled, classRules, teachers, session.meeting, random, sessionSeed,
        assignmentCounts, classAssignmentCounts, previousAssignments,
      ) ?? planned
    } else {
      autoAssignments = remainingClasses.length > 0 ? tryAssignWithinMonthlyLimit(yesTeachers, remainingClasses, classRules, teachers, session.meeting, random, `${sessionSeed}:yes:within-limit`, assignmentCounts, classAssignmentCounts, previousAssignments) : {}
    }

    if (!autoAssignments) {
      const sortedMaybe = [...maybeTeachers].sort((a, b) => comparePriority(a, b, teachers, session.meeting))
      for (const t of sortedMaybe) {
        selectedMaybeTeachers = [...selectedMaybeTeachers, t]
        autoAssignments = remainingClasses.length > 0 ? tryAssignWithinMonthlyLimit(
          [...yesTeachers, ...selectedMaybeTeachers],
          remainingClasses, classRules, teachers, session.meeting, random, `${sessionSeed}:maybe:${selectedMaybeTeachers.map((teacher) => teacher.name).join('|')}`, assignmentCounts, classAssignmentCounts, previousAssignments,
        ) : {}
        if (autoAssignments) break
      }
    }

    if (!autoAssignments) {
      selectedMaybeTeachers = []
      autoAssignments = remainingClasses.length > 0 ? tryAssign(yesTeachers, remainingClasses, classRules, teachers, session.meeting, random, `${sessionSeed}:yes:limit-fallback`, assignmentCounts, classAssignmentCounts, previousAssignments) : {}
    }

    if (!autoAssignments) {
      const sortedMaybe = [...maybeTeachers].sort((a, b) => comparePriority(a, b, teachers, session.meeting))
      for (const t of sortedMaybe) {
        selectedMaybeTeachers = [...selectedMaybeTeachers, t]
        autoAssignments = remainingClasses.length > 0 ? tryAssign(
          [...yesTeachers, ...selectedMaybeTeachers],
          remainingClasses, classRules, teachers, session.meeting, random, `${sessionSeed}:maybe-limit-fallback:${selectedMaybeTeachers.map((teacher) => teacher.name).join('|')}`, assignmentCounts, classAssignmentCounts, previousAssignments,
        ) : {}
        if (autoAssignments) break
      }
    }

    // Merge manual and auto assignments
    assignments = { ...assignments, ...autoAssignments }

    let usedClasses = [...requiredClasses]
    const notes = []

    if (!autoAssignments && remainingClasses.length > 0) {
      const pool = [...yesTeachers, ...selectedMaybeTeachers]
      usedClasses = []
      for (const cls of remainingClasses) {
        if (tryAssignWithinMonthlyLimit(pool, [...usedClasses, cls], classRules, teachers, session.meeting, random, `${sessionSeed}:partial:${cls}:within-limit`, assignmentCounts, classAssignmentCounts, previousAssignments)
          || tryAssign(pool, [...usedClasses, cls], classRules, teachers, session.meeting, random, `${sessionSeed}:partial:${cls}`, assignmentCounts, classAssignmentCounts, previousAssignments))
          usedClasses.push(cls)
      }
      autoAssignments = tryAssignWithinMonthlyLimit(pool, usedClasses, classRules, teachers, session.meeting, random, `${sessionSeed}:fallback:within-limit`, assignmentCounts, classAssignmentCounts, previousAssignments)
        ?? tryAssign(pool, usedClasses, classRules, teachers, session.meeting, random, `${sessionSeed}:fallback`, assignmentCounts, classAssignmentCounts, previousAssignments)
        ?? {}
      assignments = { ...assignments, ...autoAssignments }
    }
    const unassignedClasses = remainingClasses.filter(c => !Object.hasOwn(assignments, c))
    if (unassignedClasses.length > 0) {
      usedClasses = usedClasses.filter(c => !unassignedClasses.includes(c))
      notes.push(`人数不足のため未定: ${unassignedClasses.join('、')}`)
    }

    const teacherNames = teachers.map(t => t.name)
    const selectedTeachers = [...new Set(Object.values(assignments))].sort(
      (a, b) => teacherNames.indexOf(a) - teacherNames.indexOf(b)
    )
    const overLimitTeachers = selectedTeachers.filter(name => {
      const teacher = teachers.find(t => t.name === name)
      const limit = teacher ? monthlyLimitOf(teacher) : null
      return limit !== null && (assignmentCounts[name] ?? 0) + 1 > limit
    })

    let special = ''
    if (session.specialNote && session.specialNote.trim()) {
      special = session.meeting ? `会議 ${session.specialNote}` : session.specialNote
    } else if (session.meeting) {
      special = '会議'
    }
    if (session.meeting && selectedMaybeTeachers.length > 0)
      special = `${special}。${selectedMaybeTeachers.map(t => t.name).join('、')}は人数不足のため追加`
    if (Object.keys(manualAssignments).length > 0)
      notes.push('手動設定あり')
    if (overLimitTeachers.length > 0)
      notes.push(`月上限超過: ${overLimitTeachers.join('、')}`)
    if (!session.meeting && session.classesOverridden && requiredClasses.some(c => c.includes('王')))
      notes.push('入門分割週（手動設定）')

    selectedTeachers.forEach(name => {
      assignmentCounts[name] = (assignmentCounts[name] ?? 0) + 1
    })
    if (avoidRepeatedClasses) {
      Object.entries(assignments).forEach(([className, teacherName]) => {
        classAssignmentCounts[teacherName] = classAssignmentCounts[teacherName] ?? {}
        classAssignmentCounts[teacherName][className] = (classAssignmentCounts[teacherName][className] ?? 0) + 1
      })
      previousAssignments = { ...assignments }
    }

    return {
      ...session,
      special,
      assignments,
      classes: usedClasses,
      selectedTeachers,
      selectedMaybeTeachers: selectedMaybeTeachers.map(t => t.name),
      meetingOnlyTeachers:   meetingOnlyTeachers.map(t => t.name),
      // △・会議○ teachers who were NOT selected for teaching (still at the meeting)
      maybeMeetingTeachers:  maybeMeetingTeachers.filter(t => !selectedMaybeTeachers.includes(t)).map(t => t.name),
      unassignedClasses,
      notes,
    }
  })

  return avoidRepeatedClasses && specialRules.optimizeRepeats !== false
    ? optimizeConsecutiveClasses(schedule, classRules)
    : schedule
}
