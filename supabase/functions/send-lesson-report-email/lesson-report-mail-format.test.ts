import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveLessonReport } from './lesson-report-mail-format.ts'

function archivedTeacher(month: string, date: string, cell: string, subject: string) {
  const id = `${date}__${subject}`
  const report = { unit: '第1課', content: '会話', handoff: '復習', updatedAt: '2027-01-10T00:00:00Z' }
  const markdown = `|  | ${date} |
| --- | --- |
| 先生A | ${cell} |`
  return resolveLessonReport({
    teachers: [{ name: '先生A' }],
    lessonReportsByMonth: { [month]: { [id]: report } },
    archivedSchedules: { [month]: { markdown } },
  }, month, id).teacherName
}

test('resolves the merged class alongside another assignment in a roster cell', () => {
  assert.equal(archivedTeacher('2027-1', '1/9', 'さくら / わかば・入門', 'わかば・入門'), '先生A')
})

test('a merged assignment does not authorize a separate class report', () => {
  for (const name of ['入門', 'わかば']) {
    assert.throws(() => archivedTeacher('2027-1', '1/9', 'わかば・入門', name), /report_teacher_unavailable/)
  }
})

test('old archives still allow a middle dot to separate two classes', () => {
  assert.equal(archivedTeacher('2026-12', '12/12', 'わかば・入門', '入門'), '先生A')
})
