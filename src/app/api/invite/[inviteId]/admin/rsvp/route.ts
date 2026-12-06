import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/adminAuth";
import { getRSVPsByInvitationId, getRSVPSummary, deleteRSVP } from "@/lib/db";

/**
 * 혼주용 하객 관리 — 참석 회신 (부모님 PIN 토큰으로 조회 · 삭제)
 * /api/rsvp 는 신랑신부 로그인 쿠키가 있어야 해서 부모님 화면에서는 비어 보였음
 */

// GET: 회신 목록 + 요약
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ inviteId: string }> }
) {
  try {
    const { inviteId } = await params;
    const auth = await verifyAdminRequest(request, inviteId);
    if (!auth.valid) return auth.response;

    const data = await getRSVPsByInvitationId(inviteId);

    const summary = await getRSVPSummary(inviteId);
    return NextResponse.json({ data, summary });
  } catch (error) {
    console.error("Admin RSVP get error:", error);
    return NextResponse.json({ error: "회신 조회 중 오류가 발생했습니다" }, { status: 500 });
  }
}

// DELETE: 회신 하나 삭제 (?id=)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ inviteId: string }> }
) {
  try {
    const { inviteId } = await params;
    const auth = await verifyAdminRequest(request, inviteId);
    if (!auth.valid) return auth.response;

    const id = new URL(request.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID가 필요합니다" }, { status: 400 });

    const deleted = await deleteRSVP(id, inviteId);
    if (!deleted) return NextResponse.json({ error: "해당 응답을 찾을 수 없습니다" }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Admin RSVP delete error:", error);
    return NextResponse.json({ error: "삭제 중 오류가 발생했습니다" }, { status: 500 });
  }
}
