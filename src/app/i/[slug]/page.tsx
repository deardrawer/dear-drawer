import { getInvitationBySlug, getInvitationByAlias, getInvitationById, recordPageView, getGuestById, getGreetingTemplateById, recordGuestView } from "@/lib/db";
import { guestSafeContent, guestSafeRow } from "@/lib/accountReveal";
import { preloadFirstScreenImage } from "@/lib/firstScreenImage";
import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import InvitationClient from "./InvitationClient";
import InvitationClientFamily from "./InvitationClientFamily";
import InvitationClientMagazine from "./InvitationClientMagazine";
import InvitationClientFilm from "./InvitationClientFilm";
import InvitationClientRecord from "./InvitationClientRecord";
import InvitationClientExhibit from "./InvitationClientExhibit";
import InvitationClientEssay from "./InvitationClientEssay";
import InvitationClientThankYou from "./InvitationClientThankYou";
import InvitationClientTheSimple from "./InvitationClientTheSimple";
import InvitationClientPhone from "./InvitationClientPhone";
import InvitationClientClassic from "./InvitationClientClassic";
import type { Invitation } from "@/types/invitation";
import type { Viewport } from "next";
import { isUUID } from "@/lib/slug";
import { createSampleInvitation, ourSampleContent, familySampleContent, theSimpleSampleContent, classicSampleContent, filmTicketSamplePhoto } from "@/lib/sample-data";

import GuestShareFab from "./GuestShareFab";
import { getCoupleGuestShareByUser } from "@/lib/postDrawer";
import { daysSinceWeddingKST } from "@/lib/weddingLifecycle";
import { GUEST_SHARE_OPEN_DAYS } from "@/lib/guestShareLook";
import { isPublicViewClosed } from "@/lib/weddingLifecycle";
import { isAdminViewer } from "@/lib/adminCookie";
import PublicClosedNotice from "@/components/invitation/PublicClosedNotice";
import { resolvePresetId } from "@/lib/introPresets";

// 핀치 줌 비활성화를 위한 viewport 설정
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ preview?: string; colorTheme?: string; fontStyle?: string; skipIntro?: string; guest?: string; intro?: string }>;
}

export default async function InvitationPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const { preview, colorTheme, fontStyle, skipIntro, guest: guestId, intro: introParam } = await searchParams;
  const isPreview = preview === 'true';
  const shouldSkipIntro = skipIntro === 'true';

  let invitation: Awaited<ReturnType<typeof getInvitationById>> | ReturnType<typeof createSampleInvitation> | null = null;
  let isSampleInvitation = false;

  // 샘플 청첩장 처리
  const sampleSlugs = ['sample-our', 'sample-family', 'sample-magazine', 'sample-classic', 'sample-film', 'sample-record', 'sample-exhibit', 'sample-feed', 'sample-essay', 'sample-essay-paper', 'sample-essay-book', 'sample-essay-modern', 'sample-the-simple', 'sample-phone'];
  if (sampleSlugs.includes(slug)) {
    let sampleType: 'our' | 'family' | 'magazine' | 'classic' | 'film' | 'record' | 'exhibit' | 'essay' | 'the-simple' | 'phone' = 'our';
    if (slug === 'sample-the-simple') sampleType = 'the-simple';
    else if (slug === 'sample-phone') sampleType = 'phone';
    else if (slug === 'sample-classic') sampleType = 'classic';
    else if (slug === 'sample-essay' || slug === 'sample-essay-paper' || slug === 'sample-essay-book' || slug === 'sample-essay-modern') sampleType = 'essay';
    else if (slug === 'sample-exhibit' || slug === 'sample-feed') sampleType = 'exhibit';
    else if (slug === 'sample-record') sampleType = 'record';
    else if (slug === 'sample-film') sampleType = 'film';
    else if (slug === 'sample-magazine') sampleType = 'magazine';
    else if (slug === 'sample-family') sampleType = 'family';

    const essayConcept = slug === 'sample-essay-paper' ? 'paper' : slug === 'sample-essay-book' ? 'book' : slug === 'sample-essay-modern' ? 'modern' : undefined;
    // THE PHONE 샘플 — 에디터에서 꾸민 샘플 청첩장을 그대로 보여 줌 (없으면 내장 샘플)
    invitation = createSampleInvitation(sampleType, essayConcept);
    isSampleInvitation = true;
  }

  // 1. slug로 청첩장 조회
  if (!invitation) {
    invitation = await getInvitationBySlug(slug);
  }

  // 2. ID로 조회 (UUID 또는 8자리 short ID)
  if (!invitation) {
    invitation = await getInvitationById(slug);
  }

  // 2. alias로 조회 (이전 slug로 접속한 경우)
  if (!invitation) {
    const byAlias = await getInvitationByAlias(slug);
    if (byAlias) {
      // 현재 slug로 리다이렉트 (guest 파라미터 유지)
      const redirectUrl = guestId
        ? `/i/${byAlias.slug || byAlias.id}?guest=${guestId}`
        : `/i/${byAlias.slug || byAlias.id}`;
      redirect(redirectUrl);
    }
  }

  if (!invitation) {
    notFound();
  }

  // 게스트 정보 조회 (guest 파라미터가 있는 경우)
  let guestInfo = null;
  if (guestId) {
    try {
      const guest = await getGuestById(guestId);
      // 게스트가 이 청첩장에 속하는지 확인
      if (guest && guest.invitation_id === invitation.id) {
        // 맞춤 인사말 결정: 템플릿 > custom_message
        let customMessage = guest.custom_message || undefined;

        // greeting_template_id가 있으면 템플릿 내용 가져오기
        if (guest.greeting_template_id && !customMessage) {
          try {
            const template = await getGreetingTemplateById(guest.greeting_template_id);
            if (template) {
              // 템플릿 내용에서 변수 치환 ({이름}, {관계})
              customMessage = template.content
                .replace(/\{이름\}/g, guest.name || '')
                .replace(/\{관계\}/g, guest.relation || '');
            }
          } catch (templateErr) {
            console.error("Failed to fetch greeting template:", templateErr);
          }
        }

        guestInfo = {
          id: guest.id,
          name: guest.name,
          relation: guest.relation,
          honorific: guest.honorific,
          introGreeting: guest.intro_greeting,
          customMessage: customMessage ?? null,
        };
        // 게스트 열람 기록
        await recordGuestView(guestId);
      }
    } catch (e) {
      console.error("Failed to fetch guest info:", e);
    }
  }

  // 페이지 조회 기록 (샘플 청첩장은 제외)
  if (!isSampleInvitation) {
    const headersList = await headers();
    const visitorIp = headersList.get("x-forwarded-for") || headersList.get("x-real-ip") || "unknown";
    const userAgent = headersList.get("user-agent") || undefined;

    try {
      await recordPageView(invitation.id, visitorIp, userAgent);
    } catch (e) {
      console.error("Failed to record page view:", e);
    }
  }

  // content 필드에서 전체 데이터 파싱
  let invitationContent = null;
  if (invitation.content) {
    try {
      invitationContent = JSON.parse(invitation.content);
    } catch (e) {
      console.error("Failed to parse invitation content:", e);
    }
  }
  // 계좌 공개 시점 전이면 하객에게 보내기 전에 계좌를 지움 (화면 · 페이지 데이터 모두)
  invitationContent = guestSafeContent(invitationContent, invitation.wedding_date);
  invitation = guestSafeRow(invitation as Parameters<typeof guestSafeRow>[0]) as typeof invitation;

  const isPaid = invitation.is_paid === 1;
  // 첫 화면(잠금화면) 사진은 페이지를 열자마자 받기 시작
  preloadFirstScreenImage(invitation.template_id, invitationContent);
  const isFamily = invitation.template_id === 'narrative-family';
  const isMagazine = invitation.template_id === 'narrative-magazine';
  const isFilm = invitation.template_id === 'narrative-film';
  const isRecord = invitation.template_id === 'narrative-record';
  const isExhibit = invitation.template_id === 'narrative-exhibit';
  const isEssay = invitation.template_id === 'narrative-essay';
  const isThankYou = invitation.template_id === 'narrative-thankyou';
  const isTheSimple = invitation.template_id === 'narrative-the-simple';
  const isPhone = invitation.template_id === 'narrative-phone';
  const isClassic = invitation.template_id === 'narrative-classic';

  // 샘플 청첩장만: ?intro= 로 인트로를 바꿔 본다 (/templates 미리보기용 · 실제 고객 청첩장에서는 무시)
  if (isSampleInvitation && introParam && invitationContent) {
    if (isFilm) {
      if (['frame', 'booth', 'dots', 'ott', 'ticket'].includes(introParam)) invitationContent.filmIntroStyle = introParam;
      // 티켓은 OTT 와 같은 사진 칸을 써서, 샘플에선 티켓용 사진으로 바꿔 끼운다
      if (introParam === 'ticket') { invitationContent.filmDaysImage = filmTicketSamplePhoto.image; invitationContent.filmDaysImageSettings = filmTicketSamplePhoto.settings; }
    } else if (isRecord) {
      if (['cd', 'days', 'lp'].includes(introParam)) invitationContent.recordIntroStyle = introParam;
    } else if (isMagazine) {
      if (['cover', 'clean', 'editorial'].includes(introParam)) invitationContent.magazineIntroStyle = introParam;
    } else if (invitation.template_id === 'narrative-our' || isFamily) {
      if (resolvePresetId(introParam) === introParam) invitationContent.intro = { ...invitationContent.intro, presetId: introParam };
    } else if (isExhibit) {
      // FEED 샘플: 기본은 바로 피드, 'lock' 이면 잠금화면 인트로부터 (폰트만 바꿔 다시 그릴 땐 건너뜀)
      if (introParam === 'lock' && !shouldSkipIntro && invitationContent.phoneIntro) invitationContent.phoneIntro = { ...invitationContent.phoneIntro, enabled: true };
    }
  }

  // 하객 사진 공유 진입 FAB — 공유 활성 + 실제 청첩장(프리뷰/샘플 제외)일 때만
  // (샘플은 union 타입이라 guest_share_* 미보유 → 실제 청첩장일 때만 접근하도록 캐스팅)
  const realInvitation = invitation as Invitation;
  const fabVisible = invitationContent?.meta?.guestShareFab !== false; // 청첩장별 팝업 표시 토글(기본 true)
  // 하객 공유는 커플(서랍) 단위 — 커플 공유가 켜져 있고 이 청첩장의 팝업 토글이 켜져 있을 때만 FAB 표시. 커플 링크로 연결.
  const coupleShare = !isSampleInvitation && !isPreview && isPaid ? await getCoupleGuestShareByUser(realInvitation.user_id) : null;
  // 떠 있는 버튼(FAB)은 사진을 받는 기간(예식 당일 ~ +10일, '미리 열기'면 예식 전부터)에만 — 사진 공유 화면의 열림 기준과 같음 (2026-12-27)
  // THE PHONE 카메라 · FEED 연결(photoShareHref)은 기간과 상관없이 그대로
  const shareSince = coupleShare
    ? daysSinceWeddingKST(String(realInvitation.wedding_date || invitationContent?.wedding?.date || coupleShare.weddingDate || "").slice(0, 10) || null)
    : null;
  const shareOpenNow = shareSince === null || ((shareSince >= 0 || !!coupleShare?.earlyOpen) && shareSince <= GUEST_SHARE_OPEN_DAYS);
  const guestShareOn = !isSampleInvitation && !isPreview && isPaid && fabVisible && !!(coupleShare?.enabled && coupleShare?.slug);
  const fabOn = guestShareOn && shareOpenNow;
  const coupleShareHref = coupleShare?.slug ? `/photo/${coupleShare.slug}` : '';

  // 공개 링크 접근제어(실제 청첩장만; preview/sample 제외):
  //  - Day 31+ : 예식 종료 자동 / Day 1~30: owner 수동 비공개(public_hidden=1)
  // 데이터는 삭제하지 않고 화면 노출만 막는다. (스위치: 관리자 페이지에서 청첩장별 토글 content.meta.publicAutoClose)
  // 단, 사이트 관리자(/admin 로그인 쿠키)는 종료 후에도 그대로 열람 가능.
  const publicHidden = (realInvitation as unknown as { public_hidden?: number }).public_hidden === 1;
  const publicAutoClose = invitationContent?.meta?.publicAutoClose === true;
  if (
    isPublicViewClosed({
      enabled: publicAutoClose,
      weddingDate: realInvitation.wedding_date,
      publicHidden,
      isPreview,
      isSample: isSampleInvitation,
    }) &&
    !(await isAdminViewer())
  ) {
    return <PublicClosedNotice />;
  }

  // 감사장은 별도 렌더링 (props가 다름)
  if (isThankYou) {
    return (
      <>
        <InvitationClientThankYou
          invitation={invitation}
          content={invitationContent}
          isPaid={isPaid}
          isPreview={isPreview}
          isSample={isSampleInvitation}
          photoShareHref={fabOn ? coupleShareHref : undefined}
        />
      </>
    );
  }

  // THE PHONE — 사진 공유는 떠 있는 버튼 대신 잠금화면 오른쪽 아래 카메라 버튼으로
  if (isPhone) {
    return (
      <InvitationClientPhone
        invitation={invitation}
        content={invitationContent}
        isPaid={isPaid}
        isPreview={isPreview}
        isSample={isSampleInvitation}
        photoShareHref={guestShareOn ? coupleShareHref : null}
      />
    );
  }

  // 템플릿에 따라 적절한 컴포넌트 렌더링
  const ClientComponent = isPhone ? InvitationClientPhone : isClassic ? InvitationClientClassic : isTheSimple ? InvitationClientTheSimple : isEssay ? InvitationClientEssay : isExhibit ? InvitationClientExhibit : isRecord ? InvitationClientRecord : isFilm ? InvitationClientFilm : isMagazine ? InvitationClientMagazine : isFamily ? InvitationClientFamily : InvitationClient;

  return (
    <>
      <ClientComponent
        invitation={invitation}
        content={invitationContent}
        isPaid={isPaid}
        isPreview={isPreview}
        overrideColorTheme={colorTheme}
        overrideFontStyle={fontStyle}
        skipIntro={shouldSkipIntro}
        guestInfo={guestInfo}
        isSample={isSampleInvitation}
        // FEED 잠금화면 인트로 — THE PHONE 처럼 잠금화면 카메라 버튼으로도 사진 공유
        photoShareHref={isExhibit && guestShareOn ? coupleShareHref : null}
      />
      {fabOn && <GuestShareFab href={coupleShareHref} />}
    </>
  );
}

// 이미지 URL을 절대 경로로 변환
function toAbsoluteImageUrl(imageUrl: string, baseUrl: string): string {
  if (!imageUrl) return "";
  // 이미 절대 URL인 경우 (http://, https://, //)
  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://') || imageUrl.startsWith('//')) {
    return imageUrl;
  }
  // 상대 경로인 경우 baseUrl 추가
  if (imageUrl.startsWith('/')) {
    return `${baseUrl}${imageUrl}`;
  }
  return `${baseUrl}/${imageUrl}`;
}

// 메타데이터 생성
export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  const baseUrl = "https://invite.deardrawer.com";

  // 클래식 샘플(테오 & 엘리스) 전용 메타데이터
  if (slug === 'sample-classic') {
    const c = classicSampleContent;
    const title = `${c.groom.name} ♥ ${c.bride.name} 결혼합니다`;
    const description = '저희 두 사람의 새로운 시작에 함께해 주세요.';
    const thumb = toAbsoluteImageUrl(c.content.classicOpeningBgImage || c.gallery.images[0]?.url || '', baseUrl);
    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: "website",
        url: `${baseUrl}/i/${slug}`,
        siteName: "dear drawer - 모바일 청첩장",
        locale: "ko_KR",
        ...(thumb && { images: [{ url: thumb, width: 800, height: 400, alt: title }] }),
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        ...(thumb && { images: [thumb] }),
      },
    };
  }

  // 샘플 청첩장 메타데이터 처리
  const metaSampleSlugs = ['sample-our', 'sample-family', 'sample-magazine', 'sample-film', 'sample-record', 'sample-exhibit', 'sample-feed', 'sample-essay', 'sample-essay-paper', 'sample-essay-book', 'sample-essay-modern', 'sample-the-simple'];
  if (metaSampleSlugs.includes(slug)) {
    // THE SIMPLE은 독자 스키마
    if (slug === 'sample-the-simple') {
      const ts = theSimpleSampleContent;
      const title = ts.meta.title || `${ts.groom.name} ♥ ${ts.bride.name} 결혼합니다`;
      const description = ts.meta.description || ts.sections.greeting.body;
      const tsThumb = toAbsoluteImageUrl(
        (ts.sections.intro.photo as { url: string })?.url || '',
        baseUrl
      );
      return {
        title,
        description,
        openGraph: {
          title,
          description,
          type: "website",
          url: `${baseUrl}/i/${slug}`,
          siteName: "dear drawer - 모바일 청첩장",
          locale: "ko_KR",
          ...(tsThumb && {
            images: [{ url: tsThumb, width: 800, height: 400, alt: title }],
          }),
        },
        twitter: {
          card: "summary_large_image",
          title,
          description,
          ...(tsThumb && { images: [tsThumb] }),
        },
      };
    }
    const sampleType = (slug === 'sample-essay' || slug === 'sample-essay-paper' || slug === 'sample-essay-book' || slug === 'sample-essay-modern') ? 'essay' : (slug === 'sample-exhibit' || slug === 'sample-feed') ? 'exhibit' : slug === 'sample-record' ? 'record' : slug === 'sample-film' ? 'film' : slug === 'sample-magazine' ? 'magazine' : (slug === 'sample-our' || slug === 'sample-classic') ? 'our' : 'family';
    const content = sampleType === 'family' ? familySampleContent : ourSampleContent;
    const title = `${content.groom.name} ♥ ${content.bride.name} 결혼합니다`;
    const description = content.content.greeting;
    const thumbnailImage = toAbsoluteImageUrl(content.media.coverImage, baseUrl);

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: "website",
        url: `${baseUrl}/i/${slug}`,
        siteName: "dear drawer - 모바일 청첩장",
        locale: "ko_KR",
        ...(thumbnailImage && {
          images: [
            {
              url: thumbnailImage,
              width: 800,
              height: 400,
              alt: title,
            },
          ],
        }),
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        ...(thumbnailImage && { images: [thumbnailImage] }),
      },
    };
  }

  // slug로 먼저 조회, 없으면 ID로 조회
  let invitation = await getInvitationBySlug(slug);
  if (!invitation) {
    invitation = await getInvitationById(slug);
  }

  if (!invitation) {
    return {
      title: "청첩장을 찾을 수 없습니다",
    };
  }

  const groomName = invitation.groom_name || "신랑";
  const brideName = invitation.bride_name || "신부";

  // content에서 커스텀 메타 정보 및 썸네일 추출
  let customTitle = "";
  let customDescription = "";
  let rawThumbnailImage = "";

  if (invitation.content) {
    try {
      const content = JSON.parse(invitation.content);
      // 커스텀 제목/설명 (설정된 경우)
      customTitle = content?.meta?.title || "";
      customDescription = content?.meta?.description || "";
      // 이미지 값에서 URL 추출 (string 또는 ImageCropData 객체 대응)
      const extractImageUrl = (img: unknown): string => {
        if (!img) return "";
        if (typeof img === "string") return img;
        if (typeof img === "object" && img !== null && "url" in img) return (img as { url: string }).url || "";
        return "";
      };
      // THE SIMPLE 갤러리 첫 번째 이미지 추출
      let theSimpleGalleryFirst = "";
      if (content?.galleries) {
        const galleryKeys = Object.keys(content.galleries);
        for (const key of galleryKeys) {
          const imgs = content.galleries[key];
          if (Array.isArray(imgs) && imgs.length > 0) {
            theSimpleGalleryFirst = imgs[0]?.webUrl || imgs[0]?.url || "";
            if (theSimpleGalleryFirst) break;
          }
        }
      }
      // OG 썸네일 우선순위: 사용자가 직접 지정한 별도 OG 이미지 > 자동 fallback(커버/히어로/
      //   갤러리 등) > 카카오 썸네일.
      //   ※ 카카오 썸네일(정사각형 소형)은 og:image로 쓰면 카톡/문자가 미리보기 카드를
      //     못 만들어 "링크만 뜨는" 문제가 생기므로, 커버 등 큰 이미지를 우선하고
      //     카카오 썸네일은 최후 fallback으로 둔다. (957d48f 재정렬 되돌림)
      rawThumbnailImage =
        (content?.meta?.ogImageCropped as string) ||
        extractImageUrl(content?.meta?.ogImage) ||
        extractImageUrl(content?.phone?.wallpaper) ||
        extractImageUrl(content?.media?.coverImage) ||
        extractImageUrl(content?.heroImage) ||
        extractImageUrl(content?.mainImage) ||
        extractImageUrl(content?.sections?.intro?.photo) ||
        extractImageUrl(content?.gallery?.images?.[0]) ||
        theSimpleGalleryFirst ||
        (content?.meta?.kakaoThumbnailCropped as string) ||
        extractImageUrl(content?.meta?.kakaoThumbnail) ||
        "";
    } catch (e) {
      console.error("Failed to parse content for metadata:", e);
    }
  }

  // 이미지 URL을 절대 경로로 변환
  const thumbnailImage = toAbsoluteImageUrl(rawThumbnailImage, baseUrl);

  // 커스텀 값이 있으면 사용, 없으면 자동 생성
  const isThankYouTemplate = invitation.template_id === 'narrative-thankyou';
  // THE SIMPLE · THE PHONE 은 같은 wedding{date,timeDisplay,venue} 구조라 같은 자동 설명을 쓴다
  const isTheSimpleTemplate = invitation.template_id === 'narrative-the-simple' || invitation.template_id === 'narrative-phone';
  const title = customTitle || (isThankYouTemplate ? `${groomName} ♥ ${brideName} 모바일 감사장` : `${groomName} ♥ ${brideName} 결혼합니다`);

  // THE SIMPLE: 날짜/장소 기반 자동 설명
  let autoDescription = '';
  if (!customDescription && isTheSimpleTemplate && invitation.content) {
    try {
      const c = JSON.parse(invitation.content);
      const wDate = c?.wedding?.date;
      const wTime = c?.wedding?.timeDisplay;
      const vName = c?.wedding?.venue?.name;
      if (wDate) {
        const d = new Date(wDate + 'T00:00:00');
        if (!isNaN(d.getTime())) {
          const wd = ['일','월','화','수','목','금','토'];
          autoDescription = `${d.getFullYear()}년 ${d.getMonth()+1}월 ${d.getDate()}일 ${wd[d.getDay()]}요일${wTime ? ` ${wTime}` : ''}`;
          if (vName) autoDescription += `\n${vName}`;
        }
      }
    } catch { /* ignore */ }
  }
  const description = customDescription || autoDescription || invitation.greeting_message || (isThankYouTemplate ? "보내 주신 따뜻한 마음에 감사드립니다." : "저희 결혼식에 초대합니다");

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      url: `${baseUrl}/i/${slug}`,
      siteName: "dear drawer - 모바일 청첩장",
      locale: "ko_KR",
      ...(thumbnailImage && {
        images: [
          {
            url: thumbnailImage,
            width: 800,
            height: 400,
            alt: title,
          },
        ],
      }),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(thumbnailImage && { images: [thumbnailImage] }),
    },
  };
}
