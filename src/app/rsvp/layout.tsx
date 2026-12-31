// 참석 현황 — 데이드로어 글꼴을 일부만: 영문 세리프 제목(Guest list.) · 큰 숫자 (한글은 그대로 Pretendard)
const RB_CSS = `.rb-serif{font-family:var(--font-instrument-serif),'Instrument Serif',serif;font-weight:400;letter-spacing:-.025em}`

export default function RsvpLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: RB_CSS }} />
      {children}
    </>
  )
}
