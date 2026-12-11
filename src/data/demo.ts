import { postSchema, type StoryProps } from '../lib/schemas'

export const stories: StoryProps[] = [
  { id: 'demo-day-01', title: 'Ghi nhận ban đầu', date: '01', summary: 'Lưu mốc thời gian và nguồn gốc thông tin.' },
  { id: 'demo-day-02', title: 'Đối chiếu nguồn', date: '02', summary: 'So sánh các bản ghi, đánh dấu điểm chưa rõ.' },
  { id: 'demo-day-03', title: 'Bổ sung ngữ cảnh', date: '03', summary: 'Đọc đầy đủ nội dung trước khi kết luận.' },
  { id: 'demo-day-04', title: 'Chờ xác minh', date: '04', summary: 'Giữ câu hỏi mở khi chưa có đủ dữ kiện.' },
]
export const initialFeed = postSchema.array().safeParse([
  {
    _id: 'demo-timeline', author: 'Nhóm nhật ký · Demo', createdAt: '2026-12-10T09:00:00+07:00',
    caption: 'Một timeline tốt bắt đầu từ việc ghi lại điều đã biết và điều còn thiếu. Đây là sơ đồ minh họa cách sắp xếp dữ kiện, không phải bằng chứng về người hoặc sự kiện thật.',
    imageUrl: '/demo-timeline.svg', imageAlt: 'Sơ đồ demo: ghi nhận, đối chiếu, bổ sung ngữ cảnh; chưa đưa ra kết luận.',
    verification: 'reviewing', isDemo: true,
  },
  {
    _id: 'demo-context', author: 'Người lưu trữ · Demo', createdAt: '2026-12-09T16:30:00+07:00',
    caption: 'Trước khi chia sẻ, hãy kiểm tra nguồn gốc, thời điểm và ngữ cảnh. Một đoạn trích có thể chưa kể hết câu chuyện. Bài viết này là nội dung minh họa cho giao diện Lab 6.',
    verification: 'unverified', isDemo: true,
  },
])
