import { NextRequest, NextResponse } from "next/server";
import { verifyToken, getAuthCookieName } from "@/lib/auth";
import {
  getInvitationById,
  updateInvitation,
  deleteInvitation,
} from "@/lib/db";
import type { InvitationInput } from "@/types/invitation";
import { isThankYouEditClosed, THANKYOU_EDIT_CLOSED_MESSAGE } from "@/lib/weddingLifecycle";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// 청첩장 상세 조회
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;

    // Admin 인증 확인
    const adminPassword = request.headers.get("x-admin-password");
    const isAdmin =
      adminPassword && adminPassword === process.env.ADMIN_PASSWORD;

    if (!isAdmin) {
      // 기존 토큰 기반 인증
      const cookieName = getAuthCookieName();
      const token = request.cookies.get(cookieName)?.value;

      if (!token) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const payload = await verifyToken(token);
      if (!payload) {
        return NextResponse.json({ error: "Invalid token" }, { status: 401 });
      }

      const invitation = await getInvitationById(id);

      if (!invitation) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }

      // 본인 청첩장만 조회 가능
      if (invitation.user_id !== payload.user.id) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      return NextResponse.json({ invitation });
    }

    // Admin: 소유권 검증 없이 조회
    const invitation = await getInvitationById(id);

    if (!invitation) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({ invitation });
  } catch (error) {
    console.error("Get invitation error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// 청첩장 업데이트
export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;

    // Admin 인증 확인
    const adminPassword = request.headers.get("x-admin-password");
    const isAdmin =
      adminPassword && adminPassword === process.env.ADMIN_PASSWORD;

    let userId: string;

    if (!isAdmin) {
      // 기존 토큰 기반 인증
      const cookieName = getAuthCookieName();
      const token = request.cookies.get(cookieName)?.value;

      if (!token) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const payload = await verifyToken(token);
      if (!payload) {
        return NextResponse.json({ error: "Invalid token" }, { status: 401 });
      }

      userId = payload.user.id;
    } else {
      // Admin: 원래 소유자의 user_id로 업데이트
      const existingInvitation = await getInvitationById(id);
      if (!existingInvitation) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
      userId = existingInvitation.user_id;
    }

    const rawBody = await request.text();

    // Content 크기 제한 (5MB)
    if (rawBody.length > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "요청 데이터가 너무 큽니다." },
        { status: 413 }
      );
    }

    let body: InvitationInput;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        { error: "잘못된 요청 형식입니다." },
        { status: 400 }
      );
    }

    // 기본 필드 검증
    if (body.groom_name && body.groom_name.length > 50) {
      return NextResponse.json({ error: "신랑 이름이 너무 깁니다." }, { status: 400 });
    }
    if (body.bride_name && body.bride_name.length > 50) {
      return NextResponse.json({ error: "신부 이름이 너무 깁니다." }, { status: 400 });
    }
    // 목록 이름(title)은 "내 청첩장"에서 이름만 보낸 요청으로만 바꾼다.
    // 에디터 저장처럼 다른 값과 함께 온 title 은 무시해 사용자가 지은 이름을 덮어쓰지 않게 한다.
    if (body.title !== undefined && Object.keys(body).some((k) => k !== "title")) {
      delete body.title;
    }
    if (typeof body.title === "string" && body.title.trim().length > 40) {
      return NextResponse.json({ error: "청첩장 이름은 40자 이내로 입력해주세요." }, { status: 400 });
    }
    if (body.slug && body.slug.length > 100) {
      return NextResponse.json({ error: "슬러그가 너무 깁니다." }, { status: 400 });
    }

    // 감사장 — 결혼식 후 7일이 지나면 수정할 수 없음 (저장된 예식일 기준 · 관리자와 '내 청첩장' 목록 이름 바꾸기는 예외)
    const titleOnly = Object.keys(body).every((k) => k === "title");
    if (!isAdmin && !titleOnly) {
      const current = await getInvitationById(id);
      if (current?.template_id === "narrative-thankyou" && isThankYouEditClosed(current.wedding_date)) {
        return NextResponse.json({ error: THANKYOU_EDIT_CLOSED_MESSAGE, code: "THANKYOU_EDIT_CLOSED" }, { status: 403 });
      }
    }

    const invitation = await updateInvitation(id, userId, body);

    if (!invitation) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({ invitation });
  } catch (error) {
    console.error("Update invitation error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// 청첩장 삭제
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const cookieName = getAuthCookieName();
    const token = request.cookies.get(cookieName)?.value;

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const payload = await verifyToken(token);
    if (!payload) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 });
    }

    const deleted = await deleteInvitation(id, payload.user.id);

    if (!deleted) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete invitation error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
