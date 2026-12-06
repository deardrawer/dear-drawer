import type { Metadata } from 'next';

interface LayoutProps {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: LayoutProps): Promise<Metadata> {
  const { slug } = await params;

  return {
    other: {
      'mobile-web-app-capable': 'yes',
      'apple-mobile-web-app-capable': 'yes',
      'apple-mobile-web-app-status-bar-style': 'default',
      'apple-mobile-web-app-title': '데이드로어',
    },
    icons: {
      apple: '/favicon.png',
    },
    manifest: `/g/${slug}/manifest.webmanifest`,
  };
}

// 데이드로어 본문 글꼴 — SUIT (굵기별 파일). 팝업 · 시트가 body 로 그려져도 같게 body 에 적용,
// 이 화면을 떠나면 함께 사라짐. 제목(이사만루) · 손글씨처럼 따로 정한 글꼴은 그대로.
const SUIT_CSS =
  ['Regular:400', 'Medium:500', 'SemiBold:600', 'Bold:700']
    .map((w) => {
      const [name, weight] = w.split(':');
      return `@font-face{font-family:'SUIT Geunnal';src:url('https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_suit@1.0/SUIT-${name}.woff2') format('woff2');font-weight:${weight};font-display:swap}`;
    })
    .join('') +
  "html body,html body.font-sans,.geunnal-page{font-family:'SUIT Geunnal','Pretendard',-apple-system,BlinkMacSystemFont,system-ui,sans-serif}";

export default function GeunnalLayout({ children }: LayoutProps) {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: SUIT_CSS }} />
      {children}
    </>
  );
}
