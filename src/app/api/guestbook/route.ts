import { NextRequest, NextResponse } from "next/server";
import {
  createGuestbookMessage,
  getGuestbookMessages,
  deleteGuestbookMessage,
  getInvitationById,
  getRecentGuestbookMessage,
  getGuestbookMessage,
  updateGuestbookMessageText,
} from "@/lib/db";
import { verifyToken, getAuthCookieName } from "@/lib/auth";
import { canGuestEdit, hashEditKey, hashPassword, newEditKey, normalizePassword, passwordRateLimited, publicGuestbookMessage } from "@/lib/guestbookAuth";

// GET: 방명록 메시지 목록 조회
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const invitationId = searchParams.get("invitationId");

  if (!invitationId) {
    return NextResponse.json(
      { error: "invitationId is required" },
      { status: 400 }
    );
  }

  try {
    // 오너(로그인 + 소유)면 비공개(photo_share) 포함. 미인증/타인은 공개만.
    let includePrivate = false;
    const token = request.cookies.get(getAuthCookieName())?.value;
    if (token) {
      try {
        const payload = await verifyToken(token);
        const uid = (payload as { user?: { id?: string } } | null)?.user?.id;
        if (uid) {
          const inv = await getInvitationById(invitationId);
          if (inv && inv.user_id === uid) includePrivate = true;
        }
      } catch {
        /* 무효 토큰 → 공개만 */
      }
    }
    // 스냅(photo_share) 메시지는 방명록에 노출하지 않음(서랍 '받은 마음' 전용)
    const messages = await getGuestbookMessages(invitationId, includePrivate, false);
    // 수정 · 삭제용 해시는 빼고 보냄
    return NextResponse.json({ data: messages.map(publicGuestbookMessage) });
  } catch (error) {
    console.error("Failed to get guestbook messages:", error);
    return NextResponse.json(
      { error: "Failed to get guestbook messages" },
      { status: 500 }
    );
  }
}

// POST: 방명록 메시지 등록
export async function POST(request: NextRequest) {
  try {
    const body: { invitationId?: string; guestName?: string; message?: string; question?: string; password?: string } = await request.json();
    const { invitationId, guestName, message, question } = body;
    // 비밀번호(선택) — 숫자 4자리
    const password = normalizePassword(body.password);
    if (password === 'invalid') {
      return NextResponse.json({ error: "비밀번호는 숫자 4자리로 입력해주세요." }, { status: 400 });
    }

    if (!invitationId || !guestName || !message) {
      return NextResponse.json(
        { error: "invitationId, guestName, and message are required" },
        { status: 400 }
      );
    }

    // Validate input lengths
    if (guestName.length > 50) {
      return NextResponse.json(
        { error: "이름은 50자 이내로 입력해주세요." },
        { status: 400 }
      );
    }
    if (message.length > 500) {
      return NextResponse.json(
        { error: "메시지는 500자 이내로 입력해주세요." },
        { status: 400 }
      );
    }
    if (question && question.length > 200) {
      return NextResponse.json(
        { error: "질문은 200자 이내여야 합니다." },
        { status: 400 }
      );
    }

    // 청첩장 존재 여부 확인
    const invitation = await getInvitationById(invitationId);
    if (!invitation) {
      return NextResponse.json(
        { error: "Invitation not found" },
        { status: 404 }
      );
    }

    // 스팸 방지: 같은 이름으로 30초 이내 중복 등록 차단
    const recent = await getRecentGuestbookMessage(invitationId, guestName, 30);
    if (recent) {
      return NextResponse.json(
        { error: "잠시 후 다시 시도해주세요." },
        { status: 429 }
      );
    }

    // 글쓴이 브라우저에만 주는 열쇠 (같은 브라우저에서 수정 · 삭제) — DB 에는 해시만
    const id = crypto.randomUUID().split("-")[0];
    const editKey = newEditKey();
    const guestbookMessage = await createGuestbookMessage({
      id,
      invitation_id: invitationId,
      guest_name: guestName,
      message: message,
      question: question,
      edit_key_hash: await hashEditKey(id, editKey),
      password_hash: password ? await hashPassword(id, password) : null,
    });

    return NextResponse.json({ data: publicGuestbookMessage(guestbookMessage), editKey }, { status: 201 });
  } catch (error) {
    console.error("Failed to create guestbook message:", error);
    return NextResponse.json(
      { error: "Failed to create guestbook message" },
      { status: 500 }
    );
  }
}

/** 하객 확인 — 열쇠(같은 브라우저) 또는 비밀번호. 맞으면 글, 아니면 오류 응답 */
async function guestCheck(request: NextRequest, invitationId: string, messageId: string, editKey?: string | null, password?: string | null) {
  const msg = await getGuestbookMessage(messageId, invitationId);
  if (!msg) return { error: NextResponse.json({ error: "Message not found" }, { status: 404 }) };
  if (!editKey && password) {
    const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "unknown";
    if (passwordRateLimited(ip)) return { error: NextResponse.json({ error: "잠시 후 다시 시도해주세요." }, { status: 429 }) };
  }
  if (!(await canGuestEdit(msg, editKey, password))) {
    return { error: NextResponse.json({ error: password ? "비밀번호를 다시 확인해 주세요." : "수정할 수 없는 메시지입니다." }, { status: 403 }) };
  }
  return { msg };
}

// PATCH: 방명록 글 고치기 (글쓴 하객 — 열쇠 또는 비밀번호)
export async function PATCH(request: NextRequest) {
  try {
    const body: { invitationId?: string; messageId?: string; message?: string; editKey?: string; password?: string; verifyOnly?: boolean } = await request.json();
    const { invitationId, messageId, message } = body;
    // 비밀번호 확인만 (고치지 않음)
    if (body.verifyOnly && invitationId && messageId) {
      const chk = await guestCheck(request, invitationId, messageId, body.editKey, body.password);
      return chk.error || NextResponse.json({ success: true });
    }
    if (!invitationId || !messageId || !message?.trim()) {
      return NextResponse.json({ error: "invitationId, messageId, and message are required" }, { status: 400 });
    }
    if (message.length > 500) {
      return NextResponse.json({ error: "메시지는 500자 이내로 입력해주세요." }, { status: 400 });
    }
    const chk = await guestCheck(request, invitationId, messageId, body.editKey, body.password);
    if (chk.error) return chk.error;
    const updated = await updateGuestbookMessageText(messageId, invitationId, message.trim());
    if (!updated) return NextResponse.json({ error: "Message not found" }, { status: 404 });
    return NextResponse.json({ data: publicGuestbookMessage(updated) });
  } catch (error) {
    console.error("Failed to update guestbook message:", error);
    return NextResponse.json({ error: "Failed to update guestbook message" }, { status: 500 });
  }
}

// DELETE: 방명록 메시지 삭제 — 소유자(신랑신부) 또는 글쓴 하객(열쇠 · 비밀번호, 본문으로 받음)
export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const messageId = searchParams.get("messageId");
  const invitationId = searchParams.get("invitationId");

  if (!messageId || !invitationId) {
    return NextResponse.json(
      { error: "messageId and invitationId are required" },
      { status: 400 }
    );
  }

  // 하객 — 열쇠 또는 비밀번호가 오면 그걸로 확인 (주소에 남지 않게 본문으로)
  let guestBody: { editKey?: string; password?: string } = {};
  try { guestBody = await request.json(); } catch { /* 본문 없음 = 소유자 삭제 */ }
  if (guestBody.editKey || guestBody.password) {
    try {
      const chk = await guestCheck(request, invitationId, messageId, guestBody.editKey, guestBody.password);
      if (chk.error) return chk.error;
      const deleted = await deleteGuestbookMessage(messageId, invitationId);
      return deleted ? NextResponse.json({ success: true }) : NextResponse.json({ error: "Message not found" }, { status: 404 });
    } catch (error) {
      console.error("Failed to delete guestbook message (guest):", error);
      return NextResponse.json({ error: "Failed to delete guestbook message" }, { status: 500 });
    }
  }

  const cookieName = getAuthCookieName();
  const token = request.cookies.get(cookieName)?.value;
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const payload = await verifyToken(token);
  if (!payload) {
    return NextResponse.json({ error: "Invalid token" }, { status: 401 });
  }

  try {
    const invitation = await getInvitationById(invitationId);
    if (!invitation || invitation.user_id !== payload.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const deleted = await deleteGuestbookMessage(messageId, invitationId);
    if (!deleted) {
      return NextResponse.json(
        { error: "Message not found or already deleted" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete guestbook message:", error);
    return NextResponse.json(
      { error: "Failed to delete guestbook message" },
      { status: 500 }
    );
  }
}
