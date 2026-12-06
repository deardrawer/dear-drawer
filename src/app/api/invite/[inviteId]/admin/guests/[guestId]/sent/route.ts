import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/adminAuth";
import { markGuestSent } from "@/lib/db";

// POST: 카톡으로 보낸 것으로 표시 (양가 부모님 화면에 같이 반영)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ inviteId: string; guestId: string }> }
) {
  try {
    const { inviteId, guestId } = await params;
    const auth = await verifyAdminRequest(request, inviteId);
    if (!auth.valid) return auth.response;

    const ok = await markGuestSent(guestId, inviteId);
    if (!ok) return NextResponse.json({ error: "하객을 찾을 수 없습니다" }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Mark guest sent error:", error);
    return NextResponse.json({ error: "저장 중 오류가 발생했습니다" }, { status: 500 });
  }
}
