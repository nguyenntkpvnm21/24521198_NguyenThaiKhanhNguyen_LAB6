import { PostCard } from './PostCard'
import type { FeedPost } from '../lib/schemas'
import type { RealtimeStatus } from '../hooks/usePusherDelta'

const messages: Record<RealtimeStatus, string> = {
  unconfigured: 'Realtime chưa được kết nối · Đang hiển thị demo',
  connecting: 'Đang kết nối cập nhật realtime…',
  live: 'Đã kết nối · Nhận bài mới trực tiếp',
  error: 'Mất kết nối realtime · Các bài hiện có vẫn được giữ lại',
}
export function PostStream({ posts, status, error, loading = false, onReload }: { posts: FeedPost[]; status: RealtimeStatus; error: string | null; loading?: boolean; onReload?: () => void }) {
  return (
    <section className="post-stream" aria-labelledby="feed-title">
      <div className="section-heading"><h2 id="feed-title">Dòng bằng chứng</h2><span className="post-count">{posts.length} bài</span></div>
      <p className={`realtime-status ${status}`} role="status"><span className="status-dot" aria-hidden="true" />{messages[status]}</p>
      {loading && <p role="status">Đang tải bài viết…</p>}{error && <div className="state-card"><p role="alert">{error}</p>{onReload && <button type="button" className="text-button" onClick={onReload}>Thử tải lại feed</button>}</div>}
      {!loading && !error && posts.length === 0 && <p className="state-card">Chưa có bài viết. Bài mới sẽ xuất hiện ở đây khi nhận được cập nhật.</p>}
      <div className="post-list">{posts.map((post) => <PostCard key={post._id} post={post} />)}</div>
    </section>
  )
}
