'use client'

/**
 * 휴대폰 에디터 애플 디자인 — 모든 템플릿 에디터 공용 (루트에 ed-apple class 가 붙었을 때만 적용)
 * 위: 옅은 바탕 위에 미리보기가 떠 있고, 아래: 편집 칸이 흰 시트로 올라옴
 * 표시용 class — ed-canvas(미리보기 영역) · ed-grabber(손잡이) · ed-sheet(편집 칸) · ed-guide-box(단계 위 회색 안내 상자)
 * ?look=classic 이면 루트에 ed-apple 이 안 붙어 이전 화면 그대로
 */
export function useAppleLook(searchParams: { get: (k: string) => string | null } | null) {
  return searchParams?.get('look') !== 'classic'
}

export default function AppleEditorStyle() {
  return (
    <style>{`
      /* 누르는 순간 바로 살짝 눌림 (손을 뗄 때가 아니라) — 미리보기 속 청첩장 버튼 · data-nopress 안은 제외
         transform 대신 scale 속성 — 버튼에 걸린 위치 맞춤 transform 은 그대로 둠 */
      .ed-apple button, .ed-apple a { -webkit-tap-highlight-color: transparent; }
      .ed-apple button:not(:disabled):not(.ed-preview *):not([data-nopress] *) { transition: scale 160ms cubic-bezier(.2,.8,.2,1), color .15s, background-color .15s, border-color .15s, opacity .15s, box-shadow .15s; }
      .ed-apple button:not(:disabled):not(.ed-preview *):not([data-nopress] *):active { scale: 0.97; transition-duration: 60ms; }
      /* 에디터 기본 스타일(globals.css)과 같은 층에 넣어야 덮어써짐 */
      @layer components {
        .ed-apple { background: #F3F1EE; }
        .ed-apple .editor-header { background: rgba(243,241,238,.82) !important; border-bottom: none !important; }
        .ed-apple .ed-canvas { background: #F3F1EE !important; justify-content: flex-start !important; }
        .ed-apple .ed-canvas > * { flex-shrink: 0 !important; }  /* 미리보기 위 줄(인트로/본문 버튼 등)이 눌려 사라지지 않게 */
        /* 미리보기는 늘 '편집 칸을 다 내렸을 때' 크기 — 편집 칸이 그 위를 덮음 (아래 메뉴가 있는 청첩장도 똑같이) */
        .ed-apple .ed-canvas > .ed-preview:not(.ed-preview-fixed), .ed-apple .ed-canvas > :has(.ed-preview):not(:has(.ed-preview-fixed)) { flex: none !important; height: var(--ed-full-h, 100%) !important; max-height: none !important; }
        /* 정해진 크기로 축소해 그리는 미리보기(클래식) — 크기는 그대로, 영역이 좁아져도 줄이지 않고 덮이게 */
        .ed-apple .ed-canvas > .ed-preview-fixed { flex: none !important; max-height: none !important; }
        .ed-apple .ed-canvas .ed-preview { border-color: transparent !important; box-shadow: 0 1px 2px rgba(44,40,36,.06), 0 10px 30px -6px rgba(44,40,36,.16) !important; }
        .ed-apple .ed-grabber { background: #fff !important; border: none !important; box-shadow: 0 -6px 20px -8px rgba(44,40,36,.14); position: relative; z-index: 2; }
        .ed-apple .ed-grabber > div { height: 5px !important; }
        .ed-apple .ed-sheet { background: #fff; position: relative; z-index: 1; }
        /* 탭 아래 딱딱한 선 대신 — 내용이 탭 밑으로 들어가는 자리만 살짝 흐려짐 */
        .ed-apple .wizard-sticky-header { border-bottom: none !important; position: relative; z-index: 3; background: #fff !important; }
        .ed-apple .wizard-sticky-header::after { content: ''; position: absolute; left: 0; right: 0; top: 100%; height: 14px; pointer-events: none; background: linear-gradient(#fff, rgba(255,255,255,0)); }
        /* 글자 — 작은 글자는 자간 0, 큰 제목은 조이고 행간 좁게 */
        .ed-apple .neu-tab { letter-spacing: 0 !important; font-size: 12.5px !important; }
        .ed-apple .ed-sheet h2 { letter-spacing: -0.03em !important; line-height: 1.2 !important; }
        .ed-apple .ed-sheet label { letter-spacing: -0.01em !important; }
        .ed-apple .ed-guide-box { display: none; }
      }
    `}</style>
  )
}

/** 손잡이 가운데 막대 — 애플: 누르는 동안 넓고 진하게 / 이전: 회색 막대 */
export function SplitGrabberBar({ apple, pressed }: { apple: boolean; pressed: boolean }) {
  return apple
    ? <div className="h-1 rounded-full" style={{ width: pressed ? 52 : 40, background: pressed ? '#6B7280' : '#9CA3AF', transition: 'width 120ms ease-out, background-color 120ms ease-out' }} />
    : <div className="w-10 h-1 rounded-full bg-gray-400" />
}
