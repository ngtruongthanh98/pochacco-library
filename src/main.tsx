import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'

// Giữ sẵn vỏ ứng dụng trên máy để mở được khi mất mạng (kiểm tra sách lúc đi mua).
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  window.addEventListener('load', () => void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined))

// GitHub Pages không đặt được frame-ancestors: tự từ chối chạy khi bị nhúng vào trang khác (bẫy bấm nhầm).
const framed = (() => {
  try {
    return window.top !== window.self && window.top!.location.origin !== location.origin
  } catch {
    return true
  }
})()
if (framed) document.getElementById('root')!.textContent = 'Hãy mở Pochacco Library trong một thẻ riêng của trình duyệt.'
else createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
