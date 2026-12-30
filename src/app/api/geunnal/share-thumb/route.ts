import { NextRequest, NextResponse } from "next/server";
import { getEventById, getPageById } from "@/lib/geunnalDb";
import { verifyGeunnalToken } from "@/lib/geunnalAuth";
import { shareThumbKeyFor, shareThumbPath, shareThumbExists, putShareThumb } from "@/lib/geunnalShareThumb.server";

// 카카오톡 공유 썸네일 — GET: 지금 이름 · 테마의 썸네일이 있는지 / POST: 브라우저에서 그린 PNG 저장
// 저장 위치(파일 이름)는 서버가 DB 값으로 정함 → 받은 이미지는 항상 지금 이름 · 테마 자리에 저장
const MAX_SIZE = 2 * 1024 * 1024;

async function authorize(request: NextRequest, eventId: string | null) {
  const token = request.headers.get("authorization")?.replace("Bearer ", "");
  const payload = token ? await verifyGeunnalToken(token) : null;
  if (!payload || !eventId) return null;
  const event = await getEventById(eventId);
  if (!event || event.page_id !== payload.pageId) return null;
  const page = await getPageById(event.page_id);
  return page ? { event, page } : null;
}

export async function GET(request: NextRequest) {
  try {
    const found = await authorize(request, request.nextUrl.searchParams.get("eventId"));
    if (!found) return NextResponse.json({ error: "권한이 없습니다" }, { status: 403 });
    const key = shareThumbKeyFor(found.page, found.event);
    return NextResponse.json({ url: (await shareThumbExists(key)) ? shareThumbPath(key) : null });
  } catch (error) {
    console.error("Share thumb GET error:", error);
    return NextResponse.json({ error: "서버 오류가 발생했습니다" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const found = await authorize(request, form.get("eventId") as string | null);
    if (!found) return NextResponse.json({ error: "권한이 없습니다" }, { status: 403 });
    const file = form.get("file") as File | null;
    if (!file || file.type !== "image/png" || file.size > MAX_SIZE) {
      return NextResponse.json({ error: "PNG 이미지(2MB 이하)가 필요합니다" }, { status: 400 });
    }
    const key = shareThumbKeyFor(found.page, found.event);
    await putShareThumb(key, await file.arrayBuffer());
    return NextResponse.json({ url: shareThumbPath(key) });
  } catch (error) {
    console.error("Share thumb POST error:", error);
    return NextResponse.json({ error: "서버 오류가 발생했습니다" }, { status: 500 });
  }
}
