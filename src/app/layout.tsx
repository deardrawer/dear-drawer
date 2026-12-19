import type { Metadata, Viewport } from "next";
import Script from "next/script";
import {
  Noto_Sans_KR,
  Noto_Serif_KR,
  Cormorant_Garamond,
  Playfair_Display,
  Montserrat,
  Great_Vibes,
  Lora,
  Cinzel,
  EB_Garamond,
  Nanum_Myeongjo,
  Nanum_Gothic,
  Gowun_Batang,
  Gowun_Dodum,
  Song_Myung,
  Hahmlet,
  Italiana,
  Italianno,
  Instrument_Serif,
} from "next/font/google";
import "./fonts.css";
import "./globals.css";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { ErrorBoundaryProvider } from "@/components/providers/ErrorBoundaryProvider";
import PressFeedback from "@/components/invitation/PressFeedback";

// 기본 폰트
const notoSansKR = Noto_Sans_KR({
  variable: "--font-noto-sans-kr",
  subsets: ["latin"],
  weight: ["300", "400", "500", "700"],
  display: "swap",
});

const cormorantGaramond = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});

// Classic 스타일
const playfairDisplay = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});

const nanumMyeongjo = Nanum_Myeongjo({
  variable: "--font-nanum-myeongjo",
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
  preload: false,
});

// Modern 스타일
const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
  preload: false,
});

// Romantic 스타일
const greatVibes = Great_Vibes({
  variable: "--font-great-vibes",
  subsets: ["latin"],
  weight: ["400"],
  display: "swap",
  preload: false,
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: ["400"],
  display: "swap",
  preload: false,
});

const lora = Lora({
  variable: "--font-lora",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});

const gowunBatang = Gowun_Batang({
  variable: "--font-gowun-batang",
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
  preload: false,
});

// Contemporary 스타일
const cinzel = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});

const gowunDodum = Gowun_Dodum({
  variable: "--font-gowun-dodum",
  subsets: ["latin"],
  weight: ["400"],
  display: "swap",
  preload: false,
});

// Luxury 스타일
const ebGaramond = EB_Garamond({
  variable: "--font-eb-garamond",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});

const notoSerifKR = Noto_Serif_KR({
  variable: "--font-noto-serif-kr",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});

// 추가 한글 폰트 (Parents 템플릿용)
const nanumGothic = Nanum_Gothic({
  variable: "--font-nanum-gothic",
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
  preload: false,
});

const songMyung = Song_Myung({
  variable: "--font-song-myung",
  weight: ["400"],
  display: "swap",
});

const hahmlet = Hahmlet({
  variable: "--font-hahmlet",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});

const italiana = Italiana({
  variable: "--font-italiana",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

const italianno = Italianno({
  variable: "--font-italianno",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "디어드로어 | 스토리형 감성 모바일 청첩장",
  description: "우리의 이야기를 담는 스토리형 감성 모바일 청첩장. 사진과 러브스토리를 함께 담는 디어드로어 모바일 청첩장 제작 서비스.",
  keywords: ["모바일 청첩장", "감성 청첩장", "스토리형 청첩장", "모바일 청첩장 제작", "청첩장", "웨딩", "결혼식", "디어드로어", "dear drawer"],
  icons: {
    icon: "/favicon.png",
    apple: "/favicon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  interactiveWidget: "resizes-visual", // visual viewport만 리사이즈 → 키보드 높이 감지 가능
};

const fontVariables = [
  notoSansKR.variable,
  cormorantGaramond.variable,
  playfairDisplay.variable,
  nanumMyeongjo.variable,
  montserrat.variable,
  greatVibes.variable,
  lora.variable,
  gowunBatang.variable,
  cinzel.variable,
  gowunDodum.variable,
  ebGaramond.variable,
  notoSerifKR.variable,
  // Parents 템플릿용 추가 폰트
  nanumGothic.variable,
  songMyung.variable,
  hahmlet.variable,
  italiana.variable,
  italianno.variable,
  instrumentSerif.variable,
].join(' ');

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // THE PHONE 은 그리기 전에 스크립트가 <html> 에 화면 높이(--pf-vh)를 적어 둠 (화면 튐 방지) — 그 차이는 의도된 것이라 이 태그만 경고 끔
    <html lang="ko" suppressHydrationWarning>
      <head>
        {/* 로컬 폰트: public 정적 CSS로 직접 로드 (번들러 미처리 → 프로덕션에서 @font-face 확실히 유지) */}
        <link rel="stylesheet" href="/local-fonts.css" />
        {/* Google Tag Manager */}
        <Script id="gtm" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','GTM-KHX6HJRM');`}
        </Script>
      </head>
      <body className={`${fontVariables} font-sans antialiased`}>
        {/* Google Tag Manager (noscript) */}
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-KHX6HJRM"
            height="0"
            width="0"
            style={{ display: 'none', visibility: 'hidden' }}
          />
        </noscript>
        <ErrorBoundaryProvider>
          <AuthProvider>{children}</AuthProvider>
          {/* 하객 청첩장 화면 — 버튼 누르는 순간 살짝 눌림 */}
          <PressFeedback />
        </ErrorBoundaryProvider>
        {/* Portal root for modals */}
        <div id="modal-root" />
        <Script
          id="kakao-sdk"
          src="https://developers.kakao.com/sdk/js/kakao.min.js"
          strategy="afterInteractive"
        />
        <Script id="kakao-init" strategy="lazyOnload">
          {`
            (function() {
              var kakaoKey = '${process.env.NEXT_PUBLIC_KAKAO_JS_KEY || '0890847927f3189d845391481ead8ecc'}';
              function initKakao() {
                if (window.Kakao && !window.Kakao.isInitialized() && kakaoKey) {
                  window.Kakao.init(kakaoKey);
                  console.log('Kakao SDK initialized:', window.Kakao.isInitialized());
                }
              }
              var checkKakao = setInterval(function() {
                if (window.Kakao) {
                  clearInterval(checkKakao);
                  initKakao();
                }
              }, 100);
              setTimeout(function() { clearInterval(checkKakao); }, 10000);
            })();
          `}
        </Script>
      </body>
    </html>
  );
}
