/** 혼주용 하객 관리 — 글꼴 SUIT (굵기별 파일 · RSVP 페이지와 같은 글꼴) */
const SUIT_FACES = ['Regular:400', 'Medium:500', 'SemiBold:600', 'Bold:700']
  .map((w) => {
    const [name, weight] = w.split(':')
    return `@font-face{font-family:'SUIT Admin';src:url('https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_suit@1.0/SUIT-${name}.woff2') format('woff2');font-weight:${weight};font-display:swap}`
  })
  .join('')

export default function InviteAdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: SUIT_FACES }} />
      <div style={{ fontFamily: "'SUIT Admin', 'Pretendard', -apple-system, BlinkMacSystemFont, system-ui, sans-serif" }}>{children}</div>
    </>
  )
}
