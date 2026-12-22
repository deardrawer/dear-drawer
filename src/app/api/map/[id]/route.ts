import { NextRequest, NextResponse } from "next/server";
import { getInvitationById, getInvitationBySlug, getInvitationByAlias } from "@/lib/db";

/**
 * 카카오톡 공유 카드의 '위치보기' 버튼 → 이 청첩장의 예식장을 카카오맵으로 (2026-12-22)
 * 카카오 카드 버튼은 등록된 우리 도메인으로만 걸 수 있어서, 우리 주소를 거쳐 지도로 보냄
 * 주소를 못 찾으면 청첩장으로 보냄
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const base = "https://invite.deardrawer.com";
  const invitation =
    (await getInvitationById(id).catch(() => null)) ||
    (await getInvitationBySlug(id).catch(() => null)) ||
    (await getInvitationByAlias(id).catch(() => null));
  if (!invitation) return NextResponse.redirect(base, 302);

  let address = (invitation.venue_address || "").trim();
  let name = (invitation.venue_name || "").trim();
  if (invitation.content) {
    try {
      const c = JSON.parse(invitation.content) as { wedding?: { venue?: { address?: string; name?: string } }; venue?: { address?: string; name?: string } };
      address = (c.wedding?.venue?.address || c.venue?.address || address || "").trim();
      name = (c.wedding?.venue?.name || c.venue?.name || name || "").trim();
    } catch { /* 내용을 못 읽으면 표의 값 그대로 */ }
  }
  const q = address || name;
  if (!q) return NextResponse.redirect(`${base}/invitation/${invitation.slug || invitation.id}`, 302);
  return NextResponse.redirect(`https://map.kakao.com/link/search/${encodeURIComponent(q)}`, 302);
}
