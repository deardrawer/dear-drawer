import type { Metadata } from 'next';
import { Geist } from 'next/font/google';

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
      apple: '/daydrawer-apple-icon.png',
    },
    manifest: `/g/${slug}/manifest.webmanifest`,
  };
}

// 데이드로어 글꼴 — 숫자 · 영문 Geist, 한글 Noto Sans KR (루트 레이아웃의 --font-noto-sans-kr).
// 팝업 · 시트가 body 로 그려져도 같게 body 에 적용, 이 화면을 떠나면 함께 사라짐.
//   .dd-serif : 영문 세리프 제목 (Day Drawer. · Venues. · Photo booth. 등)
//   .dd-num   : 큰 숫자 (가는 Geist)
const geist = Geist({ subsets: ['latin'], weight: ['300', '400', '500', '600'], display: 'swap' });
const DD_CSS =
  `html body,html body.font-sans,.geunnal-page{font-family:${geist.style.fontFamily},var(--font-noto-sans-kr),'Noto Sans KR',-apple-system,BlinkMacSystemFont,system-ui,sans-serif}` +
  `.dd-serif{font-family:var(--font-instrument-serif),'Instrument Serif',serif;font-weight:400;letter-spacing:-.025em}` +
  `.dd-num{font-family:${geist.style.fontFamily},sans-serif}`;

export default function GeunnalLayout({ children }: LayoutProps) {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: DD_CSS }} />
      {children}
    </>
  );
}
