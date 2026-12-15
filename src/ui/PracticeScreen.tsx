import { useEffect, useState, type FormEvent } from 'react'
import { WRONG_STREAK_TO_CLEAR, type QuestionFilter, type StudyEngine } from '../engine/engine'
import type { OptionKey, Question } from '../engine/types'
import { hrefFor, navigate } from './route'
import { useQuestionKeys } from './useQuestionKeys'
import { AnswerFeedback, GuideBox, QuestionCard, TipList } from './QuestionCard'

interface Props {
  engine: StudyEngine
  filter: QuestionFilter
  questionId?: number
}

export function filterTitle(engine: StudyEngine, filter: QuestionFilter): string {
  switch (filter.kind) {
    case 'chapter':
      return `Chương ${filter.chapter}`
    case 'pointDeduction':
      return '60 câu điểm liệt'
    case 'wrong':
      return 'Ôn câu sai'
    case 'tip':
      return `Mẹo: ${engine.getTip(filter.tipId)?.title ?? filter.tipId}`
    case 'examSet':
      return `Ôn Đề ${filter.setNo}`
    case 'examWrong':
      return filter.examId ? 'Câu sai của bài thi' : 'Câu sai khi thi'
  }
}

export function PracticeScreen({ engine, filter, questionId }: Props) {
  // Danh sách co lại khi thuộc câu (khác với câu sai của một bài thi: danh sách cố định).
  const isWrongList = filter.kind === 'wrong' || (filter.kind === 'examWrong' && !filter.examId)
  const wrongLeft = () => (filter.kind === 'examWrong' ? engine.listExamWrong().length : engine.wrongCount())
  // Danh sách câu sai thay đổi khi trả lời; giữ cố định trong một lượt ôn để không bị nhảy câu.
  // Muốn trả lời lại các câu còn sai (lần đúng thứ 2) thì bắt đầu lượt mới.
  const [frozen, setFrozen] = useState<Question[] | null>(() => (isWrongList ? engine.listQuestions(filter) : null))
  const [, setVersion] = useState(0)
  const rerender = () => setVersion((v) => v + 1)
  const questions = frozen ?? engine.listQuestions(filter)

  const [answers, setAnswers] = useState<Record<number, OptionKey>>({})
  const [tipsOpen, setTipsOpen] = useState(false)
  const [tab, setTab] = useState<'questions' | 'chapterTips'>('questions')
  const [jumpValue, setJumpValue] = useState('')
  const [jumpError, setJumpError] = useState<string | null>(null)

  const found = questionId === undefined ? -1 : questions.findIndex((q) => q.id === questionId)
  const saved = engine.getPosition(filter)
  const restored = found < 0 && saved !== undefined ? questions.findIndex((q) => q.id === saved) : -1
  const index = found >= 0 ? found : restored >= 0 ? restored : 0
  const question = questions[index]

  useEffect(() => {
    if (question) engine.setPosition(filter, question.id)
    setTipsOpen(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question?.id])

  const goTo = (i: number) => navigate({ name: 'practice', filter, questionId: questions[i]!.id })

  const choose = (key: OptionKey) => {
    if (!question) return
    engine.recordAnswer(question.id, key)
    setAnswers((a) => ({ ...a, [question.id]: key }))
  }

  useQuestionKeys({
    onChoose: (i) => {
      if (!question || tab !== 'questions' || answers[question.id]) return
      const opt = question.options[i]
      if (opt) choose(opt.key)
    },
    onPrev: () => {
      if (tab === 'questions' && index > 0) goTo(index - 1)
    },
    onNext: () => {
      if (tab === 'questions' && index < questions.length - 1) goTo(index + 1)
    },
  })

  const title = filterTitle(engine, filter)
  const back =
    filter.kind === 'tip' ? { href: hrefFor({ name: 'tip', tipId: filter.tipId }), label: 'Mẹo' }
    : filter.kind === 'examSet' ? { href: hrefFor({ name: 'examSets' }), label: 'Bộ đề' }
    : filter.kind === 'examWrong' ? { href: hrefFor({ name: 'examWrong', examId: filter.examId }), label: 'Danh sách câu sai' }
    : { href: hrefFor({ name: 'home' }), label: 'Trang chủ' }
  const chapterTips = filter.kind === 'chapter' ? engine.getChapterTips(filter.chapter) : []

  if (!question) {
    return (
      <main className="page">
        <nav className="topbar">
          <a href={hrefFor({ name: 'home' })}>← Trang chủ</a>
          <span className="muted">{title}</span>
        </nav>
        <p className="empty">
          {isWrongList
            ? '🎉 Danh sách câu sai đang trống. Câu nào bạn trả lời sai sẽ xuất hiện ở đây.'
            : 'Không có câu hỏi nào.'}
        </p>
      </main>
    )
  }

  const chosen = answers[question.id] ?? null
  const revealed = chosen !== null
  const tips = engine.getTipsForQuestion(question.id)
  const tipStatus = filter.kind === 'tip' ? tips.find((t) => t.tip.id === filter.tipId)?.status : undefined


  const startNewRound = () => {
    const next = engine.listQuestions(filter)
    setFrozen(next)
    setAnswers({})
    navigate({ name: 'practice', filter, questionId: next[0]?.id })
  }

  const streak = isWrongList ? engine.wrongStreak(question.id) : null
  const answeredInRound = Object.keys(answers).length

  const onJump = (e: FormEvent) => {
    e.preventDefault()
    const value = jumpValue.trim()
    if (!value) return
    const target = /^\d+$/.test(value) ? questions.findIndex((q) => q.id === Number(value)) : -1
    if (target < 0) {
      setJumpError(`${title} không có câu số ${value}`)
      return
    }
    setJumpError(null)
    setJumpValue('')
    goTo(target)
  }

  return (
    <main className="page">
      <nav className="topbar">
        <a href={back.href}>← {back.label}</a>
        <span className="muted">
          {title} · {index + 1}/{questions.length}
          {isWrongList && ` · còn ${wrongLeft()} câu sai`}
        </span>
      </nav>

      <div className="toolbar">
        {!isWrongList && filter.kind !== 'examWrong' && (
          <label className="switch">
            <input
              type="checkbox"
              checked={engine.isShuffled(filter)}
              onChange={(e) => {
                engine.setShuffled(filter, e.target.checked)
                rerender()
              }}
            />
            Ngẫu nhiên
          </label>
        )}
        {isWrongList && answeredInRound > 0 && (
          <button type="button" onClick={startNewRound}>
            {wrongLeft() > 0 ? `↻ Lượt ôn mới (${wrongLeft()} câu còn sai)` : '↻ Làm mới danh sách'}
          </button>
        )}
        {chapterTips.length > 0 && (
          <div className="tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'questions'} onClick={() => setTab('questions')}>
              Câu hỏi
            </button>
            <button type="button" role="tab" aria-selected={tab === 'chapterTips'} onClick={() => setTab('chapterTips')}>
              Mẹo chương này
            </button>
          </div>
        )}
      </div>

      {tab === 'chapterTips' ? (
        <section className="chapter-tips">
          <p className="muted">Các mẹo phải nhìn hình (biển báo, vạch kẻ, sa hình). Chưa gắn vào từng câu.</p>
          <ul className="card-list">
            {chapterTips.map((t) => (
              <li key={t.id} className="card">
                <strong>{t.title}</strong>
                <p>{t.rule}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <>
          {tipStatus === 'exception' && (
            <p className="banner warn">⚠️ Câu này là ngoại lệ của mẹo đang học — mẹo cho sai đáp án.</p>
          )}
          {tipStatus === 'ambiguous' && (
            <p className="banner warn">⚠️ Mẹo đang học không phân biệt được đáp án ở câu này.</p>
          )}
          {isWrongList && !revealed && streak !== null && streak > 0 && (
            <p className="banner info">Đã đúng {streak}/{WRONG_STREAK_TO_CLEAR} lần liên tiếp. Đúng thêm lần nữa để bỏ câu này khỏi danh sách.</p>
          )}
          {isWrongList && revealed && (
            <p className={`banner ${streak === null ? 'good' : 'info'}`}>
              {streak === null
                ? '✅ Đã đúng 2 lần liên tiếp: câu này đã ra khỏi danh sách câu sai.'
                : streak === 0
                  ? `Vẫn sai: câu còn trong danh sách, cần đúng ${WRONG_STREAK_TO_CLEAR} lần liên tiếp mới được bỏ.`
                  : `Đúng ${streak}/${WRONG_STREAK_TO_CLEAR}: câu còn trong danh sách. Trả lời đúng thêm 1 lần nữa ở lượt ôn mới để bỏ câu này.`}
            </p>
          )}
          <QuestionCard question={question} showPointDeduction chosen={chosen} revealed={revealed} onChoose={choose}>
            {!revealed && tips.length > 0 && (
              <button type="button" className="link-button" onClick={() => setTipsOpen((o) => !o)}>
                {tipsOpen ? 'Ẩn mẹo' : `Xem mẹo (${tips.length})`}
              </button>
            )}
            {!revealed && tipsOpen && <TipList question={question} tips={tips} revealed={false} />}
            {revealed && (
              <>
                <AnswerFeedback question={question} chosen={chosen} />
                <GuideBox question={question} />
                <TipList question={question} tips={tips} revealed />
              </>
            )}
          </QuestionCard>

          <footer className="pager">
            <button type="button" disabled={index === 0} onClick={() => goTo(index - 1)}>
              ← Câu trước
            </button>
            <form className="jump" onSubmit={onJump}>
              <input
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="Số câu"
                aria-label="Nhảy đến số câu"
                value={jumpValue}
                onChange={(e) => setJumpValue(e.target.value)}
              />
              <button type="submit">Đi</button>
            </form>
            <button type="button" disabled={index === questions.length - 1} onClick={() => goTo(index + 1)}>
              Câu sau →
            </button>
          </footer>
          {jumpError && <p className="error">{jumpError}</p>}
          <p className="key-hint">
            Phím <kbd>1</kbd>–<kbd>4</kbd> chọn đáp án · <kbd>←</kbd> <kbd>→</kbd> chuyển câu
          </p>
        </>
      )}
    </main>
  )
}
