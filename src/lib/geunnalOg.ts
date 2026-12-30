// 데이드로어 링크 미리보기(카톡 등) 이미지 — 연결된 청첩장 사진, 없으면 기본 이미지
import { getInvitationById } from "@/lib/db";
import type { GeunnalPage } from "@/types/geunnal";

const DEFAULT_OG_IMAGE = 'https://invite.deardrawer.com/og-image.png';

export async function getPageOgImage(page: Pick<GeunnalPage, 'invitation_id'>): Promise<string> {
  if (!page.invitation_id) return DEFAULT_OG_IMAGE;
  try {
    const invitation = await getInvitationById(page.invitation_id);
    let found = invitation?.main_image || '';
    if (!found && invitation?.content) {
      try {
        const c = JSON.parse(invitation.content);
        found = c?.meta?.kakaoThumbnail || c?.meta?.ogImage || c?.media?.coverImage || c?.gallery?.images?.[0] || '';
      } catch { /* */ }
    }
    if (found) return found.startsWith('https://') ? found : `https://invite.deardrawer.com${found}`;
  } catch { /* fallback */ }
  return DEFAULT_OG_IMAGE;
}
