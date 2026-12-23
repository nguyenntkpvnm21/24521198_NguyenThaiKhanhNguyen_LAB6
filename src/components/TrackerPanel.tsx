import { summarizeTracker, resultOf, type Tracker } from '../../server/tracker-contracts'
import { StoriesStrip } from './StoriesStrip'
import type { RealtimeStatus } from '../hooks/usePusherDelta'
const labels = { loss: 'Thua', draw: 'Hòa', win: 'Thắng' }
export function TrackerPanel({ tracker, status, realtime }: { tracker: Tracker | null; status: string; realtime: RealtimeStatus }) {
  const summary = tracker ? summarizeTracker(tracker) : null
  return <section className="tracker-panel" aria-labelledby="tracker-title" id="man-dan-fc">
    <div className="section-heading"><div><p className="eyebrow">HOMEWORK 3 · DEMO LEAGUE</p><h2 id="tracker-title">Man Dan FC · Match journal</h2></div><span className="demo-label">Dữ liệu minh họa · Demo</span></div>
    <p className="tracker-note">Giải đấu và phản ứng sau trận là dữ liệu demo, không phải kết quả bóng đá thật.</p>
    <p className="tracker-status" role="status">{status} · Realtime: {realtime === 'live' ? 'Đã kết nối' : realtime === 'connecting' ? 'Đang kết nối' : 'Chưa kết nối'}{tracker && ` · Phiên bản ${tracker.version}`}</p>
    {tracker && summary && <>
      <dl className="tracker-metrics">
        <div><dt>Chuỗi thua hiện tại</dt><dd data-testid="losing-streak">{summary.losingStreak}<small>trận đã kết thúc</small></dd></div>
        <div><dt>Vị trí bảng xếp hạng</dt><dd data-testid="standing">{tracker.standing.position} / {tracker.standing.totalTeams}<small>{summary.penultimate ? 'Áp chót' : 'Chưa ở vị trí áp chót'}</small></dd></div>
        <div><dt>So với lần trước</dt><dd data-testid="rank-change">{summary.rankChange === null ? '—' : summary.rankChange === 0 ? 'Không đổi' : `${summary.rankChange > 0 ? '↑' : '↓'} ${Math.abs(summary.rankChange)}`}<small>{summary.rankChange === null ? 'Chưa có lần trước' : 'bậc xếp hạng'}</small></dd></div>
      </dl>
      <h3>Kết quả gần đây</h3>
      <ol className="tracker-results" aria-label="Kết quả Man Dan FC">
        {summary.recent.slice(0, 6).map(m => <li key={m.id} data-match-id={m.id}><span className={`match-result ${resultOf(m)}`}>{labels[resultOf(m)!]}</span><span>Man Dan FC <strong>{m.goalsFor} – {m.goalsAgainst}</strong> {m.opponent}</span><time dateTime={m.playedAt}>{new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(m.playedAt))}</time></li>)}
      </ol>
      {!summary.recent.length && <p>Chưa có trận đã kết thúc.</p>}
      {!!summary.recent.length && <StoriesStrip title="Phản ứng sau trận · Man Dan FC" label="Stories Man Dan FC demo" controlPrefix="Man Dan FC" stories={summary.recent.slice(0, 6).map(m => ({
        id: m.id, date: resultOf(m) === 'loss' ? 'L' : resultOf(m) === 'draw' ? 'D' : 'W',
        title: `${labels[resultOf(m)!]} trước ${m.opponent}`,
        summary: resultOf(m) === 'loss' ? 'Demo · Cùng nhìn lại hàng thủ, giữ bình tĩnh và chuẩn bị trận tới.' : resultOf(m) === 'draw' ? 'Demo · Một điểm để bắt đầu lại; chuỗi thua đã dừng.' : 'Demo · Ăn mừng chiến thắng, ghi nhận nỗ lực của cả đội.',
      }))} />}
      <p className="tracker-note">Cập nhật: <time dateTime={tracker.updatedAt}>{new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(tracker.updatedAt))}</time> · Chỉ tính trận đã kết thúc.</p>
    </>}
  </section>
}
