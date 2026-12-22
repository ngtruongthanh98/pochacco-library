import { Component, type ReactNode } from 'react'

/**
 * Chặn lỗi giao diện để cả trang không trắng xóa. Hay gặp nhất: ứng dụng vừa cập nhật trong lúc tab đang mở,
 * phần tải sau (trình đọc, trò chơi, sơ đồ) không còn tệp cũ; tải lại trang là hết.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  render() {
    const { error } = this.state
    if (!error) return this.props.children
    const stale = /dynamically imported module|Importing a module script|Failed to fetch|preload/i.test(error.message)
    return (
      <main>
        <div className="card">
          <h2>{stale ? 'Ứng dụng vừa có bản mới' : 'Trang gặp lỗi'}</h2>
          <p>
            {stale
              ? 'Trang đang mở là bản cũ nên không tải được phần này. Tải lại trang là dùng tiếp được.'
              : 'Dữ liệu sách trên GitHub không bị ảnh hưởng. Tải lại trang, hoặc về trang đầu nếu vẫn lỗi.'}
          </p>
          {!stale && <p className="muted small">Chi tiết: {error.message}</p>}
          <div className="actions">
            <button
              className="secondary"
              onClick={() => {
                window.location.hash = '#/'
                window.location.reload()
              }}
            >
              Về trang đầu
            </button>
            <button onClick={() => window.location.reload()}>Tải lại trang</button>
          </div>
        </div>
      </main>
    )
  }
}
