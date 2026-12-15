import { EXAM_CONFIG_B, type ExamConfig } from './exam-config'
import { buildExamSets, byChapterThenId, shuffle } from './exam-sets'
import {
  emptyProgress,
  normalizeProgress,
  validateProgress,
  PROGRESS_VERSION,
  type ActiveExam,
  type AnswerRecord,
  type AnswerSource,
  type ExamRecord,
  type ProgressState,
} from './progress'
import { createQuestionSearch, type QuestionSearch, type SearchHit } from './search'
import { CHAPTER_CODES, type ChapterCode, type ChapterTip, type OptionKey, type Question, type QuestionTip, type Tip } from './types'

export { createSeededRng } from './exam-sets'

export const CHAPTERS: readonly { code: ChapterCode; title: string }[] = [
  { code: 'I', title: 'Quy định chung và quy tắc giao thông đường bộ' },
  { code: 'II', title: 'Văn hóa giao thông, đạo đức người lái xe, kỹ năng phòng cháy, chữa cháy và cứu hộ, cứu nạn' },
  { code: 'III', title: 'Kỹ thuật lái xe' },
  { code: 'IV', title: 'Cấu tạo và sửa chữa' },
  { code: 'V', title: 'Báo hiệu đường bộ' },
  { code: 'VI', title: 'Giải thế sa hình và kỹ năng xử lý tình huống giao thông' },
]

/** Một câu trả lời đúng liên tiếp bao nhiêu lần thì ra khỏi danh sách câu sai. */
export const WRONG_STREAK_TO_CLEAR = 2

export type QuestionFilter =
  | { kind: 'chapter'; chapter: ChapterCode }
  | { kind: 'pointDeduction' }
  | { kind: 'wrong' }
  | { kind: 'tip'; tipId: string }
  | { kind: 'examSet'; setNo: number }
  /** Câu sai khi thi: của một bài thi (`examId`), hoặc gộp mọi bài thi và chưa thuộc lại (bỏ trống). */
  | { kind: 'examWrong'; examId?: string }

export function filterKey(filter: QuestionFilter): string {
  switch (filter.kind) {
    case 'chapter':
      return `chuong-${filter.chapter}`
    case 'pointDeduction':
      return 'diem-liet'
    case 'wrong':
      return 'cau-sai'
    case 'tip':
      return `meo-${filter.tipId}`
    case 'examSet':
      return `de-${filter.setNo}`
    case 'examWrong':
      return filter.examId ? `thi-sai-${filter.examId}` : 'thi-sai'
  }
}

export interface ChapterSummary {
  code: ChapterCode
  title: string
  questionCount: number
}

export interface AnswerCheck {
  correct: boolean
  correctAnswer: OptionKey
}

export type TipStatus = 'applies' | 'exception' | 'ambiguous'

export interface TipForQuestion {
  tip: QuestionTip
  status: TipStatus
  /** Đáp án mẹo chỉ ra (không có khi mơ hồ). */
  tipAnswer: OptionKey | null
  /** Lý do ngoại lệ hoặc ghi chú câu mơ hồ. */
  note: string | null
  /** Các mẹo ở câu này mâu thuẫn nhau và đây là mẹo nên theo. */
  recommended: boolean
}

export interface TipQuestionEntry {
  question: Question
  status: TipStatus
}

export interface ChapterStats {
  code: ChapterCode
  title: string
  total: number
  answered: number
  correct: number
  wrong: number
}

export interface ExamItemResult {
  question: Question
  /** Đáp án đã chọn khi đánh dấu đúng một ô; null nếu bỏ trống hoặc đánh dấu nhiều ô. */
  chosen: OptionKey | null
  /** Toàn bộ các ô đã đánh dấu (rỗng = chưa trả lời). */
  chosenKeys: OptionKey[]
  correct: boolean
}

export type ExamAnswer = OptionKey | readonly OptionKey[]

export interface ExamResult {
  id: string
  /** Số đề trong bộ đề; undefined = đề ngẫu nhiên. */
  setNo?: number
  startedAt: number
  submittedAt: number
  correctCount: number
  total: number
  passed: boolean
  failedByPointDeduction: boolean
  items: ExamItemResult[]
}

export type ExamSetStatus = 'new' | 'active' | 'passed' | 'failed'

export interface ExamSetSummary {
  /** Số đề, từ 1. */
  setNo: number
  questionCount: number
  /** active = đang làm dở; passed = đã đạt ít nhất một lần; failed = đã nộp nhưng chưa lần nào đạt. */
  status: ExamSetStatus
  attempts: number
  /** Đã đạt ít nhất một lần (giữ nguyên khi đang làm lại). */
  passed: boolean
  bestCorrect: number | null
  last: ExamRecord | null
}

export interface ExamWrongEntry {
  question: Question
  /** Số lần sai (kể cả bỏ trống) tính trên mọi bài thi. */
  missCount: number
  /** Số lần đúng liên tiếp từ lần sai gần nhất; null = đã ra khỏi danh sách câu sai. */
  streak: number | null
}

export interface ActiveExamView {
  id: string
  /** Số đề trong bộ đề; undefined = đề ngẫu nhiên. */
  setNo?: number
  questions: Question[]
  /** Các ô đang đánh dấu của từng câu (có thể nhiều ô — khi đó câu tính sai). */
  answers: Record<number, OptionKey[]>
  startedAt: number
  endsAt: number
  remainingMs: number
}

export type ProgressExport = ProgressState & { exportedAt: number }

export type ImportResult = { ok: true } | { ok: false; error: string }

/** Lưu trữ tiến độ (app: localStorage, test: in-memory). */
export interface StorageAdapter {
  get(key: string): string | null
  set(key: string, value: string): void
}

export const STORAGE_KEY = 'gplx-b-progress'

export interface StudyEngineDeps {
  questions: readonly Question[]
  tips?: readonly Tip[]
  storage?: StorageAdapter
  /** Trả về số trong [0, 1). Mặc định Math.random. */
  rng?: () => number
  /** Trả về thời điểm hiện tại (ms). Mặc định Date.now. */
  now?: () => number
  examConfig?: ExamConfig
}

export interface StudyEngine {
  readonly examConfig: ExamConfig
  listChapters(): ChapterSummary[]
  getQuestion(id: number): Question | undefined
  /** Danh sách câu của bộ lọc, theo số câu (hoặc theo thứ tự xáo nếu bộ lọc đang bật ngẫu nhiên). */
  listQuestions(filter: QuestionFilter): Question[]
  /** Vị trí (0-based) của câu trong danh sách của bộ lọc, hoặc -1. */
  locateQuestion(filter: QuestionFilter, questionId: number): number
  checkAnswer(questionId: number, chosen: OptionKey): AnswerCheck
  /** Ghi nhận câu trả lời (cập nhật thống kê + danh sách câu sai) và tự lưu. */
  recordAnswer(questionId: number, chosen: OptionKey | null, source?: AnswerSource): AnswerCheck
  lastAnswer(questionId: number): AnswerRecord | undefined

  isShuffled(filter: QuestionFilter): boolean
  setShuffled(filter: QuestionFilter, on: boolean): void
  getPosition(filter: QuestionFilter): number | undefined
  setPosition(filter: QuestionFilter, questionId: number): void

  isInWrongList(questionId: number): boolean
  /** Số lần đúng liên tiếp của câu đang trong danh sách câu sai; null nếu câu không nằm trong danh sách. */
  wrongStreak(questionId: number): number | null
  wrongCount(): number

  /** Full-text search câu hỏi (không phân biệt dấu). */
  searchQuestions(query: string, limit?: number): SearchHit[]

  listTips(): Tip[]
  getTip(id: string): Tip | undefined
  getTipsForQuestion(questionId: number): TipForQuestion[]
  getChapterTips(chapter: ChapterCode): ChapterTip[]
  listTipQuestions(tipId: string): TipQuestionEntry[]

  createExam(): Question[]
  gradeExam(questionIds: readonly number[], answers: Readonly<Record<number, ExamAnswer>>, startedAt?: number): ExamResult
  /** Bộ đề cố định: mỗi câu nằm trong đúng một đề, nên làm hết các đề là làm hết bộ câu hỏi. */
  listExamSets(): ExamSetSummary[]
  /**
   * Câu sai khi thi. Có `examId`: mọi câu sai của bài đó, theo thứ tự trong đề.
   * Bỏ trống: câu từng sai ở bất kỳ bài thi nào và còn trong danh sách câu sai — điểm liệt trước, rồi sai nhiều trước.
   */
  listExamWrong(examId?: string): ExamWrongEntry[]
  /** Đề nên làm tiếp: đang dở → chưa làm (kế sau `after` trước) → chưa đạt; null nếu đã đạt hết. */
  nextExamSet(after?: number): number | null
  /** Bắt đầu thi (thay bài đang làm dở nếu có): đề `setNo` trong bộ đề, hoặc đề ngẫu nhiên nếu bỏ trống. */
  startExam(setNo?: number): ActiveExamView
  getActiveExam(): ActiveExamView | null
  /** Chọn đúng một đáp án cho câu (bỏ các ô khác). */
  answerExamQuestion(questionId: number, chosen: OptionKey): void
  /** Bật/tắt một ô đáp án, giữ nguyên các ô khác — như phím 1–4 của phần mềm sát hạch. */
  toggleExamOption(questionId: number, key: OptionKey): void
  /** Bỏ hết các ô đã đánh dấu của câu (phím Delete). */
  clearExamAnswer(questionId: number): void
  submitExam(): ExamResult
  /** Nếu bài thi đang làm đã hết giờ thì tự nộp và trả kết quả; ngược lại null. */
  submitExamIfExpired(): ExamResult | null
  examHistory(): ExamRecord[]
  examResult(id: string): ExamResult | undefined

  chapterStats(): ChapterStats[]
  pointDeductionMastery(): { mastered: number; total: number }

  exportProgress(): ProgressExport
  importProgress(data: unknown): ImportResult
  resetProgress(): void
}

export function createMemoryStorage(initial: Record<string, string> = {}): StorageAdapter & { data: Record<string, string> } {
  const data = { ...initial }
  return { data, get: (k) => data[k] ?? null, set: (k, v) => void (data[k] = v) }
}

export function createStudyEngine(deps: StudyEngineDeps): StudyEngine {
  const { tips = [], storage = createMemoryStorage(), rng = Math.random, now = Date.now, examConfig = EXAM_CONFIG_B } = deps
  const sorted = [...deps.questions].sort((a, b) => a.id - b.id)
  const byId = new Map(sorted.map((q) => [q.id, q]))
  const questionIds = new Set(byId.keys())
  const tipsById = new Map(tips.map((t) => [t.id, t]))
  const questionTips = tips.filter((t): t is QuestionTip => t.scope === 'question')

  const examSets = buildExamSets(sorted, examConfig.questionCount)

  let state = loadState()
  let searchIndex: QuestionSearch | null = null

  function loadState(): ProgressState {
    const raw = storage.get(STORAGE_KEY)
    if (!raw) return emptyProgress()
    try {
      const data: unknown = JSON.parse(raw)
      return validateProgress(data, questionIds) === null ? normalizeProgress(data as ProgressState) : emptyProgress()
    } catch {
      return emptyProgress()
    }
  }
  const save = () => storage.set(STORAGE_KEY, JSON.stringify(state))

  function requireQuestion(id: number): Question {
    const q = byId.get(id)
    if (!q) throw new Error(`Không có câu số ${id}`)
    return q
  }

  function baseList(filter: QuestionFilter): Question[] {
    switch (filter.kind) {
      case 'chapter':
        return sorted.filter((q) => q.chapter === filter.chapter)
      case 'pointDeduction':
        return sorted.filter((q) => q.isPointDeduction)
      case 'wrong':
        return sorted.filter((q) => state.wrong[q.id])
      case 'tip':
        return listTipQuestions(filter.tipId).map((e) => e.question)
      case 'examSet':
        return examSets[filter.setNo - 1] ?? []
      case 'examWrong':
        return listExamWrong(filter.examId).map((e) => e.question)
    }
  }

  function listQuestions(filter: QuestionFilter): Question[] {
    const base = baseList(filter)
    const order = state.shuffled[filterKey(filter)]
    if (!order) return base
    const members = new Set(base.map((q) => q.id))
    const ordered = order.filter((id) => members.has(id))
    const inOrder = new Set(ordered)
    return [...ordered, ...base.filter((q) => !inOrder.has(q.id)).map((q) => q.id)].map(requireQuestion)
  }

  function checkAnswer(questionId: number, chosen: OptionKey | null): AnswerCheck {
    const { correctAnswer } = requireQuestion(questionId)
    return { correct: chosen === correctAnswer, correctAnswer }
  }

  function applyAnswer(questionId: number, chosen: OptionKey | null, source: AnswerSource, at: number): AnswerCheck {
    const check = checkAnswer(questionId, chosen)
    state.answers.push({ questionId, chosen, correct: check.correct, at, source })
    if (!check.correct) state.wrong[questionId] = { streak: 0 }
    else if (state.wrong[questionId]) {
      const streak = state.wrong[questionId].streak + 1
      if (streak >= WRONG_STREAK_TO_CLEAR) delete state.wrong[questionId]
      else state.wrong[questionId] = { streak }
    }
    return check
  }

  function lastAnswer(questionId: number): AnswerRecord | undefined {
    for (let i = state.answers.length - 1; i >= 0; i--) if (state.answers[i]!.questionId === questionId) return state.answers[i]
    return undefined
  }

  // ---------- mẹo ----------
  function getTipsForQuestion(questionId: number): TipForQuestion[] {
    const found: TipForQuestion[] = []
    for (const tip of questionTips) {
      const a = tip.appliesTo.find((x) => x.id === questionId)
      if (a) found.push({ tip, status: 'applies', tipAnswer: a.answer, note: null, recommended: false })
      const e = tip.exceptions.find((x) => x.id === questionId)
      if (e) found.push({ tip, status: 'exception', tipAnswer: e.tipAnswer, note: e.reason, recommended: false })
      const m = tip.ambiguous.find((x) => x.id === questionId)
      if (m) found.push({ tip, status: 'ambiguous', tipAnswer: null, note: m.note, recommended: false })
    }
    const pointing = found.filter((f) => f.tipAnswer !== null)
    if (new Set(pointing.map((f) => f.tipAnswer)).size > 1) {
      const prio = (f: TipForQuestion) => f.tip.priority ?? 1
      const top = Math.max(...pointing.map(prio))
      const best = pointing.filter((f) => prio(f) === top)
      if (new Set(best.map((f) => f.tipAnswer)).size === 1) for (const f of best) f.recommended = true
    }
    const rank = { applies: 0, exception: 1, ambiguous: 2 }
    return found.sort((x, y) => Number(y.recommended) - Number(x.recommended) || rank[x.status] - rank[y.status])
  }

  function listTipQuestions(tipId: string): TipQuestionEntry[] {
    const tip = tipsById.get(tipId)
    if (!tip || tip.scope !== 'question') return []
    const entries: TipQuestionEntry[] = [
      ...tip.appliesTo.map((x) => ({ id: x.id, status: 'applies' as const })),
      ...tip.exceptions.map((x) => ({ id: x.id, status: 'exception' as const })),
      ...tip.ambiguous.map((x) => ({ id: x.id, status: 'ambiguous' as const })),
    ]
      .filter((x) => byId.has(x.id))
      .map((x) => ({ question: byId.get(x.id)!, status: x.status }))
    return entries.sort((a, b) => a.question.id - b.question.id)
  }

  // ---------- thi thử ----------
  function createExam(): Question[] {
    const picked: Question[] = []
    const take = (pool: Question[], n: number, what: string) => {
      if (pool.length < n) throw new Error(`Không đủ câu để tạo đề (${what}: cần ${n}, có ${pool.length})`)
      picked.push(...shuffle(pool, rng).slice(0, n))
    }
    take(sorted.filter((q) => q.isPointDeduction), examConfig.pointDeductionCount, 'điểm liệt')
    for (const code of CHAPTER_CODES) {
      take(sorted.filter((q) => q.chapter === code && !q.isPointDeduction), examConfig.chapterDistribution[code], `chương ${code}`)
    }
    return picked.sort(byChapterThenId)
  }

  function listExamWrong(examId?: string): ExamWrongEntry[] {
    const missed = (r: ExamRecord) =>
      r.items.filter((i) => i.chosen !== requireQuestion(i.questionId).correctAnswer).map((i) => i.questionId)
    const missCounts = new Map<number, number>()
    for (const r of state.examHistory) for (const id of missed(r)) missCounts.set(id, (missCounts.get(id) ?? 0) + 1)
    const entry = (id: number): ExamWrongEntry => ({
      question: requireQuestion(id),
      missCount: missCounts.get(id)!,
      streak: state.wrong[id]?.streak ?? null,
    })
    if (examId !== undefined) {
      const record = state.examHistory.find((e) => e.id === examId)
      return record ? missed(record).map(entry) : []
    }
    return [...missCounts.keys()]
      .filter((id) => state.wrong[id])
      .map(entry)
      .sort(
        (a, b) =>
          Number(b.question.isPointDeduction) - Number(a.question.isPointDeduction) ||
          b.missCount - a.missCount ||
          a.question.id - b.question.id,
      )
  }

  function listExamSets(): ExamSetSummary[] {
    return examSets.map((questions, i) => {
      const setNo = i + 1
      const records = state.examHistory.filter((e) => e.setNo === setNo)
      const passed = records.some((e) => e.passed)
      const status: ExamSetStatus =
        state.activeExam?.setNo === setNo ? 'active'
        : records.length === 0 ? 'new'
        : passed ? 'passed'
        : 'failed'
      return {
        setNo,
        questionCount: questions.length,
        status,
        attempts: records.length,
        passed,
        bestCorrect: records.length ? Math.max(...records.map((e) => e.correctCount)) : null,
        last: records[records.length - 1] ?? null,
      }
    })
  }

  function nextExamSet(after = 0): number | null {
    const sets = listExamSets()
    const ordered = [...sets.slice(after), ...sets.slice(0, after)]
    for (const status of ['active', 'new', 'failed'] as const) {
      const found = ordered.find((s) => s.status === status)
      if (found) return found.setNo
    }
    return null
  }

  function gradeExam(
    ids: readonly number[],
    answers: Readonly<Record<number, ExamAnswer>>,
    startedAt = now(),
    submittedAt = now(),
    id = `thi-${submittedAt}`,
    setNo?: number,
  ): ExamResult {
    const items = ids.map((qid) => {
      const question = requireQuestion(qid)
      const raw = answers[qid]
      const chosenKeys: OptionKey[] = raw === undefined ? [] : typeof raw === 'string' ? [raw] : [...raw]
      const chosen = chosenKeys.length === 1 ? chosenKeys[0]! : null
      return { question, chosen, chosenKeys, correct: chosen === question.correctAnswer }
    })
    const correctCount = items.filter((i) => i.correct).length
    const failedByPointDeduction = items.some((i) => i.question.isPointDeduction && !i.correct)
    return {
      id,
      setNo,
      startedAt,
      submittedAt,
      correctCount,
      total: items.length,
      passed: correctCount >= examConfig.passScore && !failedByPointDeduction,
      failedByPointDeduction,
      items,
    }
  }

  function viewExam(ax: ActiveExam): ActiveExamView {
    return {
      id: ax.id,
      setNo: ax.setNo,
      questions: ax.questionIds.map(requireQuestion),
      answers: Object.fromEntries(Object.entries(ax.answers).map(([k, v]) => [k, [...v]])),
      startedAt: ax.startedAt,
      endsAt: ax.endsAt,
      remainingMs: Math.max(0, ax.endsAt - now()),
    }
  }

  function setExamTicks(questionId: number, update: (current: OptionKey[]) => OptionKey[]) {
    const ax = state.activeExam
    if (!ax) throw new Error('Không có bài thi đang làm')
    if (!ax.questionIds.includes(questionId)) throw new Error(`Câu ${questionId} không thuộc đề thi`)
    if (now() >= ax.endsAt) return
    const next = update(ax.answers[questionId] ?? [])
    if (next.length) ax.answers[questionId] = next
    else delete ax.answers[questionId]
    save()
  }

  function submitExam(): ExamResult {
    const ax = state.activeExam
    if (!ax) throw new Error('Không có bài thi đang làm')
    const submittedAt = Math.min(now(), ax.endsAt)
    const result = gradeExam(ax.questionIds, ax.answers, ax.startedAt, submittedAt, ax.id, ax.setNo)
    for (const item of result.items) applyAnswer(item.question.id, item.chosen, 'exam', submittedAt)
    state.examHistory.push({
      id: result.id,
      setNo: result.setNo,
      startedAt: result.startedAt,
      submittedAt: result.submittedAt,
      correctCount: result.correctCount,
      total: result.total,
      passed: result.passed,
      failedByPointDeduction: result.failedByPointDeduction,
      items: result.items.map((i) =>
        i.chosenKeys.length > 1
          ? { questionId: i.question.id, chosen: null, chosenKeys: i.chosenKeys }
          : { questionId: i.question.id, chosen: i.chosen },
      ),
    })
    state.activeExam = null
    save()
    return result
  }

  function examResult(id: string): ExamResult | undefined {
    const r = state.examHistory.find((e) => e.id === id)
    if (!r) return undefined
    const answers: Record<number, ExamAnswer> = {}
    for (const i of r.items) {
      if (i.chosenKeys?.length) answers[i.questionId] = i.chosenKeys
      else if (i.chosen) answers[i.questionId] = i.chosen
    }
    return gradeExam(r.items.map((i) => i.questionId), answers, r.startedAt, r.submittedAt, r.id, r.setNo)
  }

  // ---------- thống kê ----------
  function latestByQuestion(): Map<number, AnswerRecord> {
    const m = new Map<number, AnswerRecord>()
    for (const a of state.answers) m.set(a.questionId, a)
    return m
  }

  return {
    examConfig,
    listChapters: () =>
      CHAPTERS.map((c) => ({ ...c, questionCount: sorted.filter((q) => q.chapter === c.code).length })),
    getQuestion: (id) => byId.get(id),
    listQuestions,
    locateQuestion: (filter, questionId) => listQuestions(filter).findIndex((q) => q.id === questionId),
    checkAnswer: (id, chosen) => checkAnswer(id, chosen),
    recordAnswer(questionId, chosen, source = 'practice') {
      const check = applyAnswer(questionId, chosen, source, now())
      save()
      return check
    },
    lastAnswer,
    searchQuestions(query, limit) {
      searchIndex ??= createQuestionSearch(sorted)
      return searchIndex.search(query, limit)
    },

    isShuffled: (filter) => !!state.shuffled[filterKey(filter)],
    setShuffled(filter, on) {
      const key = filterKey(filter)
      if (on) state.shuffled[key] = shuffle(baseList(filter).map((q) => q.id), rng)
      else delete state.shuffled[key]
      save()
    },
    getPosition: (filter) => state.positions[filterKey(filter)],
    setPosition(filter, questionId) {
      requireQuestion(questionId)
      state.positions[filterKey(filter)] = questionId
      save()
    },

    isInWrongList: (id) => !!state.wrong[id],
    wrongStreak: (id) => state.wrong[id]?.streak ?? null,
    wrongCount: () => Object.keys(state.wrong).length,

    listTips: () => [...tips],
    getTip: (id) => tipsById.get(id),
    getTipsForQuestion,
    getChapterTips: (chapter) => tips.filter((t): t is ChapterTip => t.scope === 'chapter' && t.chapter === chapter),
    listTipQuestions,

    createExam,
    gradeExam: (ids, answers, startedAt) => gradeExam(ids, answers, startedAt),
    listExamSets,
    listExamWrong,
    nextExamSet,
    startExam(setNo) {
      const questions = setNo === undefined ? createExam() : examSets[setNo - 1]
      if (!questions) throw new Error(`Không có đề số ${setNo}`)
      const startedAt = now()
      state.activeExam = {
        id: `thi-${startedAt}`,
        setNo,
        questionIds: questions.map((q) => q.id),
        startedAt,
        endsAt: startedAt + examConfig.durationMinutes * 60_000,
        answers: {},
      }
      save()
      return viewExam(state.activeExam)
    },
    getActiveExam: () => (state.activeExam ? viewExam(state.activeExam) : null),
    answerExamQuestion(questionId, chosen) {
      setExamTicks(questionId, () => [chosen])
    },
    toggleExamOption(questionId, key) {
      setExamTicks(questionId, (cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key].sort()))
    },
    clearExamAnswer(questionId) {
      setExamTicks(questionId, () => [])
    },
    submitExam,
    submitExamIfExpired: () => (state.activeExam && now() >= state.activeExam.endsAt ? submitExam() : null),
    examHistory: () => [...state.examHistory],
    examResult,

    chapterStats() {
      const latest = latestByQuestion()
      return CHAPTERS.map((c) => {
        const qs = sorted.filter((q) => q.chapter === c.code)
        const answered = qs.filter((q) => latest.has(q.id))
        const correct = answered.filter((q) => latest.get(q.id)!.correct).length
        return { ...c, total: qs.length, answered: answered.length, correct, wrong: answered.length - correct }
      })
    },
    pointDeductionMastery() {
      const latest = latestByQuestion()
      const qs = sorted.filter((q) => q.isPointDeduction)
      return { mastered: qs.filter((q) => latest.get(q.id)?.correct && !state.wrong[q.id]).length, total: qs.length }
    },

    exportProgress: () => ({ ...structuredClone(state), exportedAt: now() }),
    importProgress(data) {
      const error = validateProgress(data, questionIds)
      if (error) return { ok: false, error }
      const { exportedAt: _ignored, ...rest } = data as ProgressExport
      state = { ...emptyProgress(), ...structuredClone(rest), version: PROGRESS_VERSION }
      save()
      return { ok: true }
    },
    resetProgress() {
      state = emptyProgress()
      save()
    },
  }
}
