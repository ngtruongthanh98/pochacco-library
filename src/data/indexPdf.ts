import { driveFetch } from './driveFetch'
import { driveErrorText, driveHeaders, driveMediaUrl } from './configStore'
import { extractPdfText, type BookText } from './pdfText'
import { openPdf } from './pdfjs'

/** Đọc một tệp PDF trên Drive và bóc lấy chữ. Tệp là ảnh quét thì dừng sớm, báo NoTextError. */
export async function readPdfText(
  file: { fileId: string; resourceKey?: string },
  key: string,
  onProgress: (done: number, total: number) => void,
  stop: () => boolean,
): Promise<BookText> {
  const url = driveMediaUrl(file.fileId, key)
  const headers = driveHeaders(file.fileId, file.resourceKey)
  const probe = await driveFetch(url, { headers: { ...headers, Range: 'bytes=0-1023' }, cache: 'no-store' })
  if (!probe.ok) throw new Error(await driveErrorText(probe))
  await probe.body?.cancel()
  const task = openPdf(url, headers)
  try {
    return await extractPdfText(await task.promise, onProgress, stop)
  } finally {
    void task.destroy()
  }
}
