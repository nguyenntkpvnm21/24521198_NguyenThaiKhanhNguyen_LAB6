import type { StoryProps } from '../lib/schemas'

export function StoriesStrip({ stories }: { stories: StoryProps[] }) {
  return (
    <section className="stories-section" aria-labelledby="stories-title">
      <div className="section-heading"><h2 id="stories-title">Nhật ký sự kiện</h2><span className="demo-label">Minh họa · Demo</span></div>
      <ol className="stories-strip">
        {stories.map((story) => <li key={story.id}>
          <span className="story-number" aria-hidden="true">{story.date}</span>
          <div><h3>{story.title}</h3><p>{story.summary}</p></div>
        </li>)}
      </ol>
    </section>
  )
}
