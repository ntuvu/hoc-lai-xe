import { WRONG_STREAK_TO_CLEAR, type StudyEngine } from '../engine/engine'
import { hrefFor } from './route'

/** Danh sách câu làm sai khi thi (một bài thi, hoặc gộp mọi bài) để làm lại. Không hiện đáp án để còn tự làm. */
export function ExamWrongScreen({ engine, examId }: { engine: StudyEngine; examId?: string }) {
  const exam = examId ? engine.examResult(examId) : undefined
  const entries = engine.listExamWrong(examId)
  const filter = { kind: 'examWrong', examId } as const
  const first = entries[0]

  return (
    <main className="page">
      <nav className="topbar">
        {examId ? (
          <a href={hrefFor(exam ? { name: 'examResult', id: examId } : { name: 'progress' })}>← {exam ? 'Kết quả thi' : 'Tiến độ'}</a>
        ) : (
          <a href={hrefFor({ name: 'exam' })}>← Thi thử</a>
        )}
        {examId ? <a href={hrefFor({ name: 'examWrong' })}>Câu sai mọi bài thi</a> : <a href={hrefFor({ name: 'examSets' })}>Bộ đề</a>}
      </nav>
      <h1>{examId ? `Câu sai${exam?.setNo ? ` · Đề ${exam.setNo}` : ' của bài thi'}` : 'Câu sai khi thi'}</h1>

      {!first ? (
        <p className="empty">
          {examId && !exam
            ? 'Không tìm thấy bài thi này.'
            : examId
              ? '🎉 Bài thi này không sai câu nào.'
              : '🎉 Không còn câu sai nào từ các bài thi.'}
        </p>
      ) : (
        <>
          <p className="muted">
            {examId
              ? 'Các câu sai hoặc bỏ trống trong bài thi này.'
              : `Gộp từ mọi bài thi, kể cả câu bỏ trống. Câu ra khỏi danh sách khi trả lời đúng ${WRONG_STREAK_TO_CLEAR} lần liên tiếp.`}
          </p>
          <p>
            <a className="button primary" href={hrefFor({ name: 'practice', filter, questionId: first.question.id })}>
              Làm lại {entries.length} câu
            </a>
          </p>
          <ul className="card-list">
            {entries.map(({ question, missCount, streak }) => (
              <li key={question.id}>
                <a className="card search-hit" href={hrefFor({ name: 'practice', filter, questionId: question.id })}>
                  <span className="search-hit-where muted">
                    Câu {question.id} · Chương {question.chapter} · sai {missCount} lần
                    {question.isPointDeduction && <span className="badge badge-danger">Điểm liệt</span>}
                    {streak === null ? (
                      <span className="badge badge-applies">Đã thuộc lại</span>
                    ) : (
                      streak > 0 && <span className="badge badge-warn">Đúng {streak}/{WRONG_STREAK_TO_CLEAR}</span>
                    )}
                  </span>
                  <span className="search-hit-text">{question.text}</span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  )
}
