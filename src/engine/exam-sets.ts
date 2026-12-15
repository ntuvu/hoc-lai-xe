import { CHAPTER_CODES, type Question } from './types'

/**
 * Seed cố định của bộ đề. KHÔNG đổi: đổi là nội dung mọi đề thay đổi, trong khi dấu "đã làm Đề N"
 * của người dùng vẫn gắn với số đề cũ.
 */
const EXAM_SET_SEED = 600

/** RNG có seed (mulberry32). */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j]!, a[i]!]
  }
  return a
}

/** Thứ tự câu trong một đề: theo chương, rồi theo số câu. */
export function byChapterThenId(a: Question, b: Question): number {
  return CHAPTER_CODES.indexOf(a.chapter) - CHAPTER_CODES.indexOf(b.chapter) || a.id - b.id
}

/**
 * Chia toàn bộ câu hỏi thành ít đề nhất có thể, mỗi câu nằm trong đúng một đề.
 * Câu được xếp theo nhóm (điểm liệt trước, rồi từng chương), xáo trong nhóm và chia vòng tròn,
 * nên các đề chênh nhau tối đa 1 câu ở mỗi nhóm.
 */
export function buildExamSets(questions: readonly Question[], setSize: number): Question[][] {
  const rng = createSeededRng(EXAM_SET_SEED)
  const sorted = [...questions].sort((a, b) => a.id - b.id)
  const groups = [true, false].flatMap((pd) =>
    CHAPTER_CODES.map((code) => sorted.filter((q) => q.isPointDeduction === pd && q.chapter === code)),
  )
  const sets: Question[][] = Array.from({ length: Math.ceil(sorted.length / setSize) }, () => [])
  groups.flatMap((g) => shuffle(g, rng)).forEach((q, i) => sets[i % sets.length]!.push(q))
  return sets.map((s) => s.sort(byChapterThenId))
}
