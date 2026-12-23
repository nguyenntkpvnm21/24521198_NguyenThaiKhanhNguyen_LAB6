import { useState } from 'react'
import type { PostProps } from '../lib/schemas'

const labels = { unverified: 'Chưa xác minh', reviewing: 'Đang đối chiếu', verified: 'Nguồn gửi: đã xác minh' }
const formatter = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })
export function PostCard({ post }: PostProps) {
  const [liked, setLiked] = useState(false)
  const [reviewed, setReviewed] = useState(false)
  const [shareMessage, setShareMessage] = useState('')
  async function share() {
    const url = new URL(window.location.href)
    url.hash = `post-${post._id}`
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Lab 6 · Nhật ký bằng chứng', text: `${post.isDemo ? '[DEMO] ' : ''}${post.caption}`, url: url.href })
        setShareMessage('Đã mở chia sẻ qua trình duyệt.')
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url.href)
        setShareMessage('Đã sao chép liên kết của bài trên trang hiện tại.')
      } else setShareMessage(`Liên kết bài viết: ${url.href}`)
    } catch (error) {
      setShareMessage(error instanceof DOMException && error.name === 'AbortError' ? 'Đã đóng chia sẻ.' : `Chưa chia sẻ được. Liên kết: ${url.href}`)
    }
  }
  return (
    <article className={`post-card${post.pending ? ' pending-post' : ''}`} id={`post-${post._id}`} aria-busy={post.pending || undefined} data-pending={post.pending || undefined} aria-label={`Bài viết của ${post.author}`}>
      <header className="post-header">
        <span className="avatar" aria-hidden="true">{post.author.slice(0, 1)}</span>
        <div className="post-author"><h3>{post.author}</h3><time dateTime={post.createdAt}>{formatter.format(new Date(post.createdAt))} · ICT</time></div>
        {post.isDemo && <span className="demo-label">Demo</span>}
      </header>
      {post.pending && <p className="pending-notice" role="status">Đang gửi bài… Chưa được lưu trên server.</p>}
      <p className="post-caption">{post.caption}</p>
      {post.imageUrl && <img className="post-image" src={post.imageUrl} alt={post.imageAlt || 'Ảnh đính kèm từ nguồn gửi; cần đối chiếu ngữ cảnh.'} loading="lazy" />}
      <div className={`verification ${post.verification}`}><span aria-hidden="true">◉</span> {labels[post.verification]}</div>
      <div className="post-actions" aria-label="Thao tác cá nhân với bài viết">
        <button type="button" disabled={post.pending} aria-pressed={liked} onClick={() => setLiked((current) => !current)}><span aria-hidden="true">{liked ? '♥' : '♡'}</span> Like</button>
        <button type="button" disabled={post.pending} aria-pressed={reviewed} onClick={() => setReviewed((current) => !current)}><span aria-hidden="true">✓</span> Verify</button>
        <button type="button" disabled={post.pending} aria-label={`Chia sẻ bài viết của ${post.author}`} onClick={share}><span aria-hidden="true">↗</span> Chia sẻ</button>
      </div>
      {reviewed && <p className="local-feedback" role="status">Bạn đã đánh dấu tự đối chiếu; trạng thái nguồn gửi không thay đổi.</p>}
      {shareMessage && <p className="local-feedback" role="status">{shareMessage}</p>}
    </article>
  )
}
