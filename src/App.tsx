import { TrackerPanel } from './components/TrackerPanel'
import { WebVitalsPanel } from './components/WebVitalsPanel'
import { useTracker } from './hooks/useTracker'
import { AuthControls } from './components/AuthControls'
import { EvidenceUploadForm } from './components/EvidenceUploadForm'
import { PostStream } from './components/PostStream'
import { StoriesStrip } from './components/StoriesStrip'
import { stories } from './data/demo'
import { useAuth } from './hooks/useAuth'
import { usePusherDelta } from './hooks/usePusherDelta'
import { useFeed } from './hooks/useFeed'

function App() {
  const session = useAuth()
  const { posts, setPosts, addPost, beginPost, settlePost, loading, error, reload } = useFeed()
  const tracker = useTracker()
  const realtime = usePusherDelta(setPosts, tracker.receiveDelta)
  return (
    <>
      <a className="skip-link" href="#main">Đến nội dung chính</a>
      <header className="site-header">
        <a className="brand" href="#" title="Trang đầu"><span className="brand-mark" aria-hidden="true">J/</span><span>JUSTICE JOURNAL<small>LAB 6 · SOCIAL EVIDENCE FEED</small></span></a>
        <AuthControls session={session} />
      </header>
      <main id="main" className="page-shell">
        <section className="hero" aria-labelledby="page-title">
          <p className="eyebrow"><span aria-hidden="true" /> GHI NHẬN. ĐỐI CHIẾU. THẤU HIỂU.</p>
          <h1 id="page-title">Mỗi dữ kiện,<br /><em>một góc nhìn.</em></h1>
          <p className="hero-description">Một nơi để ghi lại dòng sự kiện, bổ sung ngữ cảnh và cùng kiểm tra thông tin trước khi kết luận.</p>
          <p className="campaign-tag">#JusticeForHimassTanVuu</p>
          <div className="hero-stamp" aria-hidden="true"><span>GIỮ LẠI</span><strong>NGỮ<br />CẢNH</strong><span>ĐẶT CÂU HỎI</span></div>
        </section>
        <div className="demo-banner"><span className="demo-label">LAB 6 · DEMO</span><p>Stories và bài mẫu là minh họa, không phải bằng chứng thật. Like/Verify chỉ ghi nhận lựa chọn trên trang này; không xác nhận tính đúng sai.</p></div>
        <StoriesStrip stories={stories} />
        <TrackerPanel tracker={tracker.tracker} status={tracker.status} realtime={realtime} />
        <div className="feed-layout">
          <PostStream posts={posts} status={realtime} error={error} loading={loading} onReload={reload} />
          <aside className="feed-sidebar">
            <EvidenceUploadForm authenticated={Boolean(session.user)} author={session.user?.displayName || 'Bạn'} getToken={session.getToken} onCreated={addPost} onPending={beginPost} onSettled={settlePost} />
            <div className="reading-note"><span aria-hidden="true">“</span><p>Chia sẻ điều bạn có thể đối chiếu.<br />Giữ chỗ cho điều bạn chưa biết.</p><small>MỘT LỜI NHẮC TRƯỚC KHI CHIA SẺ</small></div>
          </aside>
        </div>
      </main>
      <WebVitalsPanel />
      <footer className="site-footer"><span>JUSTICE JOURNAL / LAB 6</span><span>Thông tin cần được kiểm chứng.</span></footer>
    </>
  )
}
export default App
