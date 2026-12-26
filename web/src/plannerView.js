import { COMBINED_CLASS, PREVIOUS_CLASSES, combinedClassActive } from './schedule.js'

export function studentCountFor(cls, defaults, students = {}) {
  if (students[cls] != null) return students[cls]
  if (cls !== COMBINED_CLASS) return defaults[cls] ?? 0
  if (defaults[cls] != null && !PREVIOUS_CLASSES.some(name => students[name] != null)) return defaults[cls]
  return PREVIOUS_CLASSES.reduce((sum, name) => sum + (students[name] ?? defaults[name] ?? 0), 0)
}

export function previousReports(timeline, reports, selected) {
  if (!selected) return []
  const saved = timeline.filter(item => item.dateTimestamp < selected.dateTimestamp && reports[item.monthKey]?.[item.id]).reverse()
  const last = saved.find(item => item.className === selected.className)
  if (last) return [last]
  if (selected.className !== COMBINED_CLASS) return []
  return PREVIOUS_CLASSES.map(name =>
    saved.find(item => item.className === name && !combinedClassActive(item.monthKey))
  ).filter(Boolean)
}

export function readMonth(value, today = new Date()) {
  if (/^(20[2-3]\d|2040)-(0[1-9]|1[0-2])$/.test(value)) {
    const [year, month] = value.split('-').map(Number)
    return { year, month }
  }
  return { year: today.getFullYear(), month: today.getMonth() + 1 }
}

export function stepMonth(year, month, delta) {
  const i = Math.max(2020 * 12, Math.min(2040 * 12 + 11, year * 12 + month - 1 + delta))
  return { year: Math.floor(i / 12), month: i % 12 + 1 }
}

export function reportSyncLabel(hasReport, status, acknowledged) {
  if (!hasReport) return '未入力'
  if (status === 'error') return '同期失敗'
  if (status === 'saving') return '保存中'
  return status === 'ready' && acknowledged ? '保存済み' : '未同期'
}

export function rosterAttendanceBehavior(options, declared, fallback, isEvent) {
  if (isEvent && declared == null) return 'no'
  return options.find(option => option.id === (declared ?? fallback ?? 'no'))?.behavior ?? 'no'
}

export const designs = [
  ['classic', 'クラシック'],
  ['a', 'モダン'],
  ['c', '和風'],
]

export function appearanceFor(preferences, identity) {
  const choice = preferences?.[identity]
  const known = designs.some(([id]) => choice === id)
  return { design: known ? choice : 'classic', showNotice: !known }
}

// Count actual replies separately from scheduling defaults, except for unanswered events.
export function responses({ sessions, monthTeachers, attendance, statusOptions }) {
  return sessions.map(day => {
    const totals = { yes: 0, maybe: 0, no: 0, meeting_only: 0, blank: 0 }
    for (const { name } of monthTeachers) {
      const value = attendance[name]?.[day.key]
      const behavior = value == null && !day.eventLabel
        ? 'blank' : rosterAttendanceBehavior(statusOptions, value, undefined, day.eventLabel)
      totals[behavior === 'maybe_meeting' ? 'maybe' : behavior]++
    }
    return { day, totals }
  })
}
