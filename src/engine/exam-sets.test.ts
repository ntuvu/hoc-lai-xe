import { describe, expect, it } from 'vitest'
import { createMemoryStorage, createSeededRng, createStudyEngine, type StudyEngine } from './engine'
import { buildQuestions, loadRawQuestions } from '../../scripts/build-data'

const questions = buildQuestions(loadRawQuestions())
function make(storage = createMemoryStorage(), seed = 1) {
  let t = 1_700_000_000_000
  return createStudyEngine({ questions, storage, rng: createSeededRng(seed), now: () => (t += 1000) })
}
const idsOf = (e: StudyEngine, setNo: number) => e.listQuestions({ kind: 'examSet', setNo }).map((q) => q.id)

function take(e: StudyEngine, setNo: number, wrong = 0) {
  const exam = e.startExam(setNo)
  const skip = new Set(exam.questions.filter((q) => !q.isPointDeduction).slice(0, wrong).map((q) => q.id))
  for (const q of exam.questions) if (!skip.has(q.id)) e.answerExamQuestion(q.id, q.correctAnswer)
  return e.submitExam()
}
const set = (e: StudyEngine, setNo: number) => e.listExamSets()[setNo - 1]!

describe('bộ đề', () => {
  it('20 đề × 30 câu, mỗi câu của bộ 600 nằm trong đúng một đề', () => {
    const e = make()
    const sets = e.listExamSets()
    expect(sets).toHaveLength(20)
    expect(sets.every((s) => s.questionCount === 30)).toBe(true)
    const all = sets.flatMap((s) => idsOf(e, s.setNo))
    expect(all.sort((a, b) => a - b)).toEqual(questions.map((q) => q.id).sort((a, b) => a - b))
  })

  it('mỗi đề có 3 câu điểm liệt, các chương chia đều, câu xếp theo chương', () => {
    const e = make()
    const order = ['I', 'II', 'III', 'IV', 'V', 'VI']
    const counts = e.listExamSets().map((s) => {
      const qs = e.listQuestions({ kind: 'examSet', setNo: s.setNo })
      expect(qs.filter((q) => q.isPointDeduction)).toHaveLength(3)
      const ranks = qs.map((q) => order.indexOf(q.chapter))
      expect(ranks).toEqual([...ranks].sort((a, b) => a - b))
      return order.map((c) => qs.filter((q) => q.chapter === c && !q.isPointDeduction).length)
    })
    for (let c = 0; c < order.length; c++) {
      const n = counts.map((x) => x[c]!)
      expect(Math.max(...n) - Math.min(...n)).toBeLessThanOrEqual(1)
    }
  })

  it('nội dung đề cố định, không phụ thuộc RNG của engine', () => {
    expect(idsOf(make(undefined, 1), 7)).toEqual(idsOf(make(undefined, 2), 7))
    // Đổi nội dung đề làm dấu "đã làm" của người dùng sai nghĩa: chỉ cập nhật khi cố ý.
    expect(idsOf(make(), 1)).toMatchInlineSnapshot(`
      [
        7,
        30,
        37,
        43,
        52,
        61,
        93,
        112,
        169,
        170,
        188,
        210,
        235,
        242,
        286,
        318,
        352,
        362,
        386,
        387,
        406,
        452,
        461,
        464,
        483,
        504,
        525,
        532,
        580,
        592,
      ]
    `)
  })

  it('đánh dấu chưa làm → đang làm → chưa đạt → đạt; làm lại trượt vẫn giữ "đã đạt"', () => {
    const e = make()
    expect(set(e, 5)).toMatchObject({ status: 'new', attempts: 0, bestCorrect: null, last: null })
    e.startExam(5)
    expect(set(e, 5).status).toBe('active')
    take(e, 5, 10)
    expect(set(e, 5)).toMatchObject({ status: 'failed', attempts: 1, passed: false, bestCorrect: 20 })
    take(e, 5)
    expect(set(e, 5)).toMatchObject({ status: 'passed', attempts: 2, bestCorrect: 30 })
    take(e, 5, 5)
    expect(set(e, 5)).toMatchObject({ status: 'passed', attempts: 3, passed: true, bestCorrect: 30, last: { correctCount: 25 } })
    expect(set(e, 6).status).toBe('new')
  })

  it('làm lại ra đúng các câu cũ, phiếu trắng', () => {
    const e = make()
    const first = take(e, 3)
    const again = e.startExam(3)
    expect(again.questions.map((q) => q.id)).toEqual(first.items.map((i) => i.question.id))
    expect(again.answers).toEqual({})
  })

  it('số đề được lưu qua reload và export/import; thi ngẫu nhiên không đánh dấu đề nào', () => {
    const storage = createMemoryStorage()
    const e = make(storage)
    const r = take(e, 2)
    e.startExam()
    e.submitExam()
    e.startExam(4)
    const copy = make()
    expect(copy.importProgress(JSON.parse(JSON.stringify(e.exportProgress())))).toEqual({ ok: true })
    for (const x of [make(storage), copy]) {
      expect(x.examResult(r.id)!.setNo).toBe(2)
      expect(x.getActiveExam()!.setNo).toBe(4)
      expect(x.listExamSets().filter((s) => s.attempts > 0).map((s) => s.setNo)).toEqual([2])
    }
  })

  it('gợi ý đề tiếp theo: dở → chưa làm (kế sau trước) → chưa đạt → null', () => {
    const e = make()
    expect(e.nextExamSet()).toBe(1)
    take(e, 3, 10)
    expect(e.nextExamSet(3)).toBe(4)
    e.startExam(9)
    expect(e.nextExamSet()).toBe(9)
    e.submitExam()
    for (const s of e.listExamSets()) if (s.setNo !== 3) take(e, s.setNo)
    expect(e.nextExamSet(20)).toBe(3)
    take(e, 3)
    expect(e.nextExamSet()).toBeNull()
  })

  it('từ chối số đề không tồn tại mà không mất bài đang làm', () => {
    const e = make()
    e.startExam(1)
    expect(() => e.startExam(21)).toThrow()
    expect(e.getActiveExam()!.setNo).toBe(1)
    expect(idsOf(e, 21)).toEqual([])
  })
})
