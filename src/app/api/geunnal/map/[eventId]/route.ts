import { NextRequest, NextResponse } from "next/server";
import { getEventById, getPageById, getVenuesByPageId } from "@/lib/geunnalDb";

/**
 * 모임 초대장 카카오톡 공유 카드의 '지도 보기' 버튼 → 이 모임 장소를 카카오맵으로 (2026-12-30)
 * 카카오 카드 버튼은 등록된 우리 도메인으로만 걸 수 있어서, 우리 주소를 거쳐 지도로 보냄 (/api/map/[id] 와 같은 방식)
 * 장소를 못 찾으면 모임 초대장으로 보냄
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const base = "https://invite.deardrawer.com";
  const event = await getEventById(eventId).catch(() => null);
  if (!event) return NextResponse.redirect(base, 302);

  const venue = (await getVenuesByPageId(event.page_id).catch(() => [])).find((v) => v.event_id === eventId);
  if (venue?.lat && venue?.lng && venue.name) {
    return NextResponse.redirect(`https://map.kakao.com/link/map/${encodeURIComponent(venue.name)},${venue.lat},${venue.lng}`, 302);
  }
  const q = (venue?.address || event.location || [event.area, event.restaurant].filter(Boolean).join(" ") || "").trim();
  if (q) return NextResponse.redirect(`https://map.kakao.com/link/search/${encodeURIComponent(q)}`, 302);

  const page = await getPageById(event.page_id).catch(() => null);
  return NextResponse.redirect(page ? `${base}/g/${page.slug}/share/${eventId}` : base, 302);
}
