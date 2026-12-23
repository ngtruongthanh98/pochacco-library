import { useEffect, useState } from 'react'
import { setBlocked } from '../data/driveFetch'
import { googleSignIn, googleSignOut, loadGoogle, useGoogle } from '../data/googleAuth'

/** Nút đăng nhập Google; tải sẵn thư viện khi nút hiện ra để bấm là mở được cửa sổ. */
export function GoogleSignIn({ clientId, label = 'Đăng nhập Google', className, onDone }: { clientId: string; label?: string; className?: string; onDone?: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    loadGoogle().catch(() => undefined)
  }, [])
  const go = () => {
    setBusy(true)
    setError(null)
    googleSignIn(clientId)
      .then(() => {
        setBlocked(false)
        onDone?.()
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setBusy(false))
  }
  return (
    <>
      <button type="button" className={className} disabled={busy} onClick={go}>
        {busy ? 'Đang chờ Google…' : label}
      </button>
      {error && (
        <span className="google-error" role="alert">
          {' '}
          {error}
        </span>
      )}
    </>
  )
}

/** Phần đăng nhập ở Cài đặt. */
export function GoogleAccount({ clientId }: { clientId: string }) {
  const until = useGoogle()
  return (
    <div className="google-account">
      <h4>Tải sách bằng tài khoản Google</h4>
      <p className="muted">
        Khi tải nhiều, Google có thể tạm chặn lượt tải ẩn danh. Đăng nhập thì sách tải bằng tài khoản của bạn. Ứng dụng chỉ xin quyền xem Drive, không sửa hay xóa được tệp. Mỗi lần
        đăng nhập dùng được khoảng một giờ, chỉ trong tab này.
      </p>
      {until ? (
        <p>
          <span className="ok-text">Đang đăng nhập, tới {new Date(until).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}.</span>{' '}
          <button type="button" className="link" onClick={googleSignOut}>
            Đăng xuất Google
          </button>
        </p>
      ) : (
        <p>
          <GoogleSignIn clientId={clientId} />
        </p>
      )}
    </div>
  )
}
