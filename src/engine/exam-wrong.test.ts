import { describe, expect, it } from 'vitest'
import { createStudyEngine, type StudyEngine } from './engine'
import { buildQuestions, loadRawQuestions } from '../../scripts/build-data'

const questions = buildQuestions(loadRawQuestions())
function make() {
  let t = 1_700_000_000_000
  return createStudyEngine({ questions, now: () => (t += 1000) })
}
/** Thi đề `setNo`, bỏ trống các câu ở vị trí `missed`. */
function take(e: StudyEngine, setNo: number, missed: number[]) {
  const exam = e.startExam(setNo)
  exam.questions.forEach((q, i) => missed.includes(i) || e.answerExamQuestion(q.id, q.correctAnswer))
  return { id: e.submitExam().id, missedIds: missed.map((i) => exam.questions[i]!.id) }
}
const ids = (e: StudyEngine, examId?: string) => e.listExamWrong(examId).map((x) => x.question.id)
const fix = (e: StudyEngine, id: number) => e.recordAnswer(id, e.getQuestion(id)!.correctAnswer)

describe('câu sai khi thi', () => {
  it('gộp câu sai từ mọi bài thi, không lấy câu chỉ sai khi ôn', () => {
    const e = make()
    const a = take(e, 1, [10, 12])
    const b = take(e, 2, [11])
    const other = e.listQuestions({ kind: 'examSet', setNo: 3 })[0]!
    e.recordAnswer(other.id, other.options.find((o) => o.key !== other.correctAnswer)!.key)
    expect(ids(e).sort()).toEqual([...a.missedIds, ...b.missedIds].sort())
    expect(ids(e)).toEqual(e.listQuestions({ kind: 'examWrong' }).map((q) => q.id))
  })

  it('câu đánh dấu nhiều ô cũng là câu sai', () => {
    const e = make()
    const q = e.startExam(1).questions[0]!
    e.toggleExamOption(q.id, 'a')
    e.toggleExamOption(q.id, 'b')
    expect(ids(e, e.submitExam().id)).toContain(q.id)
  })

  it('xếp điểm liệt trước, rồi câu sai nhiều lần', () => {
    const e = make()
    const qs = e.listQuestions({ kind: 'examSet', setNo: 1 })
    const pd = qs.findIndex((q) => q.isPointDeduction)
    const [x, y] = qs.map((_, i) => i).filter((i) => !qs[i]!.isPointDeduction) as [number, number]
    take(e, 1, [pd, x, y])
    take(e, 1, [y])
    expect(ids(e)).toEqual([pd, y, x].map((i) => qs[i]!.id))
    expect(e.listExamWrong()[1]!.missCount).toBe(2)
  })

  it('đúng 2 lần liên tiếp thì ra khỏi danh sách gộp, nhưng vẫn còn ở bài thi đó', () => {
    const e = make()
    const { id, missedIds } = take(e, 1, [10])
    fix(e, missedIds[0]!)
    expect(e.listExamWrong()[0]!.streak).toBe(1)
    fix(e, missedIds[0]!)
    expect(ids(e)).toEqual([])
    expect(e.listExamWrong(id)).toMatchObject([{ question: { id: missedIds[0] }, streak: null }])
  })

  it('bài không tồn tại hoặc không sai câu nào → rỗng', () => {
    const e = make()
    expect(ids(e, 'khong-co')).toEqual([])
    expect(ids(e, take(e, 1, []).id)).toEqual([])
  })
})
