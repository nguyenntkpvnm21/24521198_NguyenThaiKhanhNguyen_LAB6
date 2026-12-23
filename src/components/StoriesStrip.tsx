import { useId, useRef, type KeyboardEvent } from 'react'
import type { StoryProps } from '../lib/schemas'

export function StoriesStrip({ stories }: { stories: StoryProps[] }) {
  const id = useId()
  const strip = useRef<HTMLOListElement>(null)
  function move(direction: number) {
    const list = strip.current
    if (list) list.scrollBy({ left: direction * list.clientWidth * 0.85, behavior: 'instant' })
  }
  function navigate(event: KeyboardEvent<HTMLOListElement>) {
    if (event.target !== event.currentTarget) return
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault(); move(event.key === 'ArrowLeft' ? -1 : 1)
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      const list = event.currentTarget
      list.scrollTo({ left: event.key === 'Home' ? 0 : list.scrollWidth, behavior: 'instant' })
    }
  }
  return (
    <section className="stories-section" aria-labelledby="stories-title" aria-roledescription="carousel">
      <div className="section-heading"><h2 id="stories-title">Nhật ký sự kiện</h2><span className="demo-label">Minh họa · Demo</span></div>
      <div className="stories-controls" aria-label="Điều hướng Stories">
        <button type="button" className="button secondary" aria-label="Stories trước" aria-controls={id} onClick={() => move(-1)}>← Trước</button>
        <p id={`${id}-hint`}>Cuộn để xem · Phím ←/→, Home/End khi chọn danh sách.</p>
        <button type="button" className="button secondary" aria-label="Stories tiếp" aria-controls={id} onClick={() => move(1)}>Tiếp →</button>
      </div>
      <ol ref={strip} id={id} className="stories-strip" tabIndex={0} aria-label="Incident Stories minh họa" aria-describedby={`${id}-hint`} onKeyDown={navigate}>
        {stories.map((story) => <li key={story.id}>
          <span className="story-number" aria-hidden="true">{story.date}</span>
          <div><h3>{story.title}</h3><p>{story.summary}</p></div>
        </li>)}
      </ol>
    </section>
  )
}
