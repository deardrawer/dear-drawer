/**
 * QR 이미지 저장 — 아이폰 · 아이패드는 공유 시트('이미지 저장' → 사진 앱), 그 밖(안드로이드 · 컴퓨터)은 지금처럼 파일 다운로드
 * - 공유 시트는 버튼을 누른 순간 바로 요청해야 떠서, data URL → 파일 변환을 기다림 없이(동기) 처리
 * - 공유 시트를 지원하지 않는 환경(일부 앱 안 브라우저 등)은 다운로드로
 * - 사용자가 공유 시트에서 취소하면 아무것도 안 함
 */
function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  // iPadOS 는 맥처럼 보이므로 터치 지원으로 구분
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
}

function dataUrlToFile(dataUrl: string, filename: string): File | null {
  const m = /^data:([^;,]+)(;base64)?,(.*)$/.exec(dataUrl)
  if (!m) return null
  const bin = m[2] ? atob(m[3]) : decodeURIComponent(m[3])
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new File([bytes], filename, { type: m[1] || 'image/png' })
}

function download(dataUrl: string, filename: string) {
  const link = document.createElement('a')
  link.download = filename
  link.href = dataUrl
  link.click()
}

export function saveQrImage(dataUrl: string, filename: string): void {
  if (isIOS() && typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
    const file = dataUrlToFile(dataUrl, filename)
    if (file && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file] }).catch((e: unknown) => {
        // 취소는 그대로 두고, 그 밖의 실패만 다운로드로
        if (!(e instanceof DOMException && e.name === 'AbortError')) download(dataUrl, filename)
      })
      return
    }
  }
  download(dataUrl, filename)
}
