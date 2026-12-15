import { useState } from 'react'
import type { ExamSetStatus, ExamSetSummary, StudyEngine } from '../engine/engine'
import { hrefFor } from './route'

type Tab = 'all' | 'todo' | 'failed' | 'passed'

const TABS: readonly { id: Tab; label: string; match: (s: ExamSetSummary) => boolean }[] = [
  { id: 'all', label: 'Tất cả', match: () => true },
  { id: 'todo', label: 'Chưa làm', match: (s) => s.attempts === 0 },
  { id: 'failed', label: 'Chưa đạt', match: (s) => s.attempts > 0 && !s.passed },
  { id: 'passed', label: 'Đã đạt', match: (s) => s.passed },
]

const STATUS: Record<ExamSetStatus, { label: string; badge: string }> = {
  new: { label: 'Chưa làm', badge: '' },
  active: { label: '⏳ Đang làm', badge: 'badge-warn' },
  passed: { label: '✅ Đạt', badge: 'badge-applies' },
  failed: { label: '❌ Chưa đạt', badge: 'badge-danger' },
}

const dateFmt = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short' })

/** Bộ đề cố định: mỗi câu nằm trong đúng một đề, có đánh dấu đề đã làm và kết quả. */
export function ExamSetsScreen({ engine }: { engine: StudyEngine }) {
  const [tab, setTab] = useState<Tab>('all')
  const sets = engine.listExamSets()
  const total = sets.reduce((n, s) => n + s.questionCount, 0)
  const done = sets.filter((s) => s.attempts > 0).length
  const passed = sets.filter((s) => s.passed).length
  const next = engine.nextExamSet()
  const wrongCount = engine.listExamWrong().length
  const nextSet = sets.find((s) => s.setNo === next)
  const shown = sets.filter(TABS.find((t) => t.id === tab)!.match)
  const pct = (n: number) => `${sets.length ? (n / sets.length) * 100 : 0}%`

  return (
    <main className="page">
      <nav className="topbar">
        <a href={hrefFor({ name: 'home' })}>← Trang chủ</a>
        <a href={hrefFor({ name: 'progress' })}>Lịch sử thi</a>
      </nav>
      <h1>Bộ {sets.length} đề</h1>
      <p className="muted">
        Mỗi câu nằm trong đúng một đề: làm hết {sets.length} đề là đã làm đủ {total} câu.
      </p>

      <section className="card">
        <p>
          Đã làm <strong>{done}</strong>/{sets.length} đề · đạt <strong>{passed}</strong>
        </p>
        <div className="bar" role="img" aria-label={`${passed} đề đạt, ${done - passed} đề chưa đạt trên ${sets.length}`}>
          <span className="bar-ok" style={{ width: pct(passed) }} />
          <span className="bar-bad" style={{ width: pct(done - passed) }} />
        </div>
        {nextSet ? (
          <p className="set-next">
            <a className="button primary" href={hrefFor({ name: 'exam', setNo: nextSet.setNo })}>
              {nextSet.status === 'active' ? 'Làm tiếp' : nextSet.status === 'failed' ? 'Làm lại' : 'Làm'} Đề {nextSet.setNo}
            </a>
          </p>
        ) : (
          <p>🎉 Bạn đã đạt tất cả các đề.</p>
        )}
        {wrongCount > 0 && (
          <p>
            <a href={hrefFor({ name: 'examWrong' })}>Làm lại {wrongCount} câu sai khi thi →</a>
          </p>
        )}
      </section>

      <div className="toolbar">
        <div className="tabs" role="tablist" aria-label="Lọc đề">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
              {t.label} ({sets.filter(t.match).length})
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 && <p className="empty muted">Không có đề nào.</p>}
      <ul className="set-list">
        {shown.map((s) => (
          <li key={s.setNo} className={`card set-card is-${s.status}`}>
            <div className="set-head">
              <strong>Đề {s.setNo}</strong>
              <span className={`badge ${STATUS[s.status].badge}`}>{STATUS[s.status].label}</span>
            </div>
            <p className="muted">
              {s.last
                ? `Cao nhất ${s.bestCorrect}/${s.questionCount} · gần nhất ${s.last.correctCount}/${s.last.total} (${dateFmt.format(s.last.submittedAt)}) · ${s.attempts}\u00a0lần`
                : `${s.questionCount} câu`}
            </p>
            <div className="set-actions">
              <a className="button" href={hrefFor({ name: 'exam', setNo: s.setNo })}>
                {s.status === 'active' ? 'Làm tiếp' : s.attempts ? 'Làm lại' : 'Làm đề'}
              </a>
              <a href={hrefFor({ name: 'practice', filter: { kind: 'examSet', setNo: s.setNo } })}>Ôn từng câu</a>
              {s.last && <a href={hrefFor({ name: 'examResult', id: s.last.id })}>Xem bài</a>}
            </div>
          </li>
        ))}
      </ul>
      <p className="muted">
        Mỗi đề có nhiều câu điểm liệt hơn đề thật (đề thật chỉ 1 câu) để phủ hết 60 câu điểm liệt. "Ôn từng câu" hiện đáp án ngay và không tính là
        đã làm đề.
      </p>
    </main>
  )
}
