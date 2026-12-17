import { NextRequest, NextResponse } from "next/server";
import { verifyToken, getAuthCookieName } from "@/lib/auth";
import { getInvitationById, getVisitorStats } from "@/lib/db";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// 방문자 수 (공유 창) — 본인 청첩장만
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const token = request.cookies.get(getAuthCookieName())?.value;
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const payload = await verifyToken(token);
    if (!payload) return NextResponse.json({ error: "Invalid token" }, { status: 401 });

    const invitation = await getInvitationById(id);
    if (!invitation) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (invitation.user_id !== payload.user.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const stats = await getVisitorStats(id);
    return NextResponse.json(stats, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Get visitor stats error:", error);
    return NextResponse.json({ error: "Failed to load visitors" }, { status: 500 });
  }
}
