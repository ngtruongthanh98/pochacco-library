import { driveFetch } from './driveFetch'
import { driveErrorText, driveFileMeta, driveHeaders, driveMediaUrl } from './configStore'
import { extractPdfText, type BookText } from './pdfText'
import { googleToken } from './googleAuth'
import { openPdf, openPdfByAccount } from './pdfjs'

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
  const size = googleToken() ? (await driveFileMeta(file.fileId, key, file.resourceKey)).size : undefined
  let fail: (e: Error) => void = () => undefined
  const failed = new Promise<never>((_ok, no) => (fail = no))
  failed.catch(() => undefined)
  const task = size ? openPdfByAccount(url, size, headers, fail) : openPdf(url, headers)
  try {
    return await Promise.race([task.promise.then((d) => extractPdfText(d, onProgress, stop)), failed])
  } finally {
    void task.destroy()
  }
}
