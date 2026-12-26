import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Invitation, InvitationInput } from "@/types/invitation";
import { parseDateOnly } from "@/lib/dateOnly";

// D1 Database 타입
interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = unknown>(colName?: string): Promise<T | null>;
  run<T = unknown>(): Promise<D1Result<T>>;
  all<T = unknown>(): Promise<D1Result<T>>;
}

interface D1Result<T = unknown> {
  results?: T[];
  success: boolean;
  meta: {
    changes: number;
  };
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
}

interface CloudflareEnvWithDB {
  DB?: D1Database;
}

// Cloudflare D1 데이터베이스 접근
// async:true → next dev의 SSR 워커에서도 바인딩 해석 가능(동기 호출은 워커에서 실패해 크래시).
//   프로덕션(workerd) 동작은 동일. (게스트/내서랍 등 SSR 페이지 로컬 크래시 해결)
export async function getDB(): Promise<D1Database> {
  const { env } = await getCloudflareContext({ async: true }) as { env: CloudflareEnvWithDB };
  if (!env.DB) {
    throw new Error("D1 Database not configured");
  }
  return env.DB;
}

// 짧은 ID 생성 (8자리)
function generateShortId(): string {
  return crypto.randomUUID().split('-')[0];
}

// 기존 UUID 생성 (하위 호환용)
function generateId(): string {
  return generateShortId();
}

// 청첩장별 공개 자동 종료(예식+30일) 플래그 저장. content.meta.publicAutoClose(boolean).
// 데이터는 삭제하지 않고 게스트 공개 노출만 제어. 관리자는 항상 열람.
export async function setInvitationPublicAutoClose(invitationId: string, enabled: boolean): Promise<boolean> {
  try {
    const db = await getDB();
    const row = await db
      .prepare("SELECT content FROM invitations WHERE id = ? LIMIT 1")
      .bind(invitationId)
      .first<{ content: string | null }>();
    if (!row) return false;
    let content: Record<string, unknown> = {};
    try {
      content = row.content ? (JSON.parse(row.content) as Record<string, unknown>) : {};
    } catch {
      content = {};
    }
    const meta = content.meta && typeof content.meta === "object" ? (content.meta as Record<string, unknown>) : {};
    if (enabled) meta.publicAutoClose = true;
    else delete meta.publicAutoClose;
    content.meta = meta;
    await db
      .prepare("UPDATE invitations SET content = ?, updated_at = ? WHERE id = ?")
      .bind(JSON.stringify(content), new Date().toISOString(), invitationId)
      .run();
    return true;
  } catch (e) {
    console.error("setInvitationPublicAutoClose failed:", e);
    return false;
  }
}

// 청첩장 생성
export async function createInvitation(
  userId: string,
  input: InvitationInput = {}
): Promise<Invitation> {
  const db = await getDB();
  const id = generateId();
  const now = new Date().toISOString();

  const result = await db
    .prepare(
      `INSERT INTO invitations (
        id, user_id, template_id, groom_name, bride_name,
        wedding_date, wedding_time, venue_name, venue_address,
        venue_detail, venue_map_url, main_image, gallery_images,
        greeting_message, contact_groom, contact_bride, account_info,
        content, is_paid, is_published, slug, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      RETURNING *`
    )
    .bind(
      id,
      userId,
      input.template_id || "classic",
      input.groom_name || null,
      input.bride_name || null,
      input.wedding_date || null,
      input.wedding_time || null,
      input.venue_name || null,
      input.venue_address || null,
      input.venue_detail || null,
      input.venue_map_url || null,
      input.main_image || null,
      JSON.stringify(input.gallery_images || []),
      input.greeting_message || null,
      input.contact_groom || null,
      input.contact_bride || null,
      JSON.stringify(input.account_info || []),
      input.content || null,
      0,
      input.is_published ? 1 : 0,
      input.slug || null,
      now,
      now
    )
    .first<Invitation>();

  if (!result) {
    throw new Error("Failed to create invitation");
  }

  return result;
}

// 청첩장 조회 (ID)
export async function getInvitationById(id: string): Promise<Invitation | null> {
  const db = await getDB();
  return db
    .prepare("SELECT * FROM invitations WHERE id = ?")
    .bind(id)
    .first<Invitation>();
}

// 청첩장 조회 (슬러그)
export async function getInvitationBySlug(slug: string): Promise<Invitation | null> {
  const db = await getDB();
  return db
    .prepare("SELECT * FROM invitations WHERE slug = ?")
    .bind(slug)
    .first<Invitation>();
}

// 사용자의 청첩장 목록
export async function getInvitationsByUserId(userId: string): Promise<Invitation[]> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM invitations WHERE user_id = ? ORDER BY updated_at DESC")
    .bind(userId)
    .all<Invitation>();

  return result.results || [];
}

// 청첩장 업데이트
export async function updateInvitation(
  id: string,
  userId: string,
  input: InvitationInput
): Promise<Invitation | null> {
  const db = await getDB();
  const now = new Date().toISOString();

  // 동적으로 업데이트할 필드 구성
  const updates: string[] = [];
  const values: unknown[] = [];

  if (input.template_id !== undefined) {
    updates.push("template_id = ?");
    values.push(input.template_id);
  }
  if (input.groom_name !== undefined) {
    updates.push("groom_name = ?");
    values.push(input.groom_name);
  }
  if (input.bride_name !== undefined) {
    updates.push("bride_name = ?");
    values.push(input.bride_name);
  }
  if (input.wedding_date !== undefined) {
    updates.push("wedding_date = ?");
    values.push(input.wedding_date);
  }
  if (input.wedding_time !== undefined) {
    updates.push("wedding_time = ?");
    values.push(input.wedding_time);
  }
  if (input.venue_name !== undefined) {
    updates.push("venue_name = ?");
    values.push(input.venue_name);
  }
  if (input.venue_address !== undefined) {
    updates.push("venue_address = ?");
    values.push(input.venue_address);
  }
  if (input.venue_detail !== undefined) {
    updates.push("venue_detail = ?");
    values.push(input.venue_detail);
  }
  if (input.venue_map_url !== undefined) {
    updates.push("venue_map_url = ?");
    values.push(input.venue_map_url);
  }
  if (input.main_image !== undefined) {
    updates.push("main_image = ?");
    values.push(input.main_image);
  }
  if (input.gallery_images !== undefined) {
    updates.push("gallery_images = ?");
    values.push(JSON.stringify(input.gallery_images));
  }
  if (input.greeting_message !== undefined) {
    updates.push("greeting_message = ?");
    values.push(input.greeting_message);
  }
  if (input.contact_groom !== undefined) {
    updates.push("contact_groom = ?");
    values.push(input.contact_groom);
  }
  if (input.contact_bride !== undefined) {
    updates.push("contact_bride = ?");
    values.push(input.contact_bride);
  }
  if (input.account_info !== undefined) {
    updates.push("account_info = ?");
    values.push(JSON.stringify(input.account_info));
  }
  if (input.content !== undefined) {
    updates.push("content = ?");
    values.push(input.content);
  }
  if (input.is_published !== undefined) {
    updates.push("is_published = ?");
    values.push(input.is_published ? 1 : 0);
  }
  if (input.slug !== undefined) {
    updates.push("slug = ?");
    values.push(input.slug);
  }
  if (input.title !== undefined) {
    updates.push("title = ?");
    values.push(input.title && input.title.trim() ? input.title.trim() : null);
  }

  if (updates.length === 0) {
    return getInvitationById(id);
  }

  // 목록 이름만 바꿀 때는 '수정일'과 목록 순서를 건드리지 않는다
  const titleOnly = updates.length === 1 && input.title !== undefined;
  if (!titleOnly) {
    updates.push("updated_at = ?");
    values.push(now);
  }
  values.push(id);
  values.push(userId);

  const result = await db
    .prepare(
      `UPDATE invitations SET ${updates.join(", ")} WHERE id = ? AND user_id = ? RETURNING *`
    )
    .bind(...values)
    .first<Invitation>();

  return result;
}

// 청첩장 삭제
export async function deleteInvitation(id: string, userId: string): Promise<boolean> {
  const db = await getDB();
  const result = await db
    .prepare("DELETE FROM invitations WHERE id = ? AND user_id = ?")
    .bind(id, userId)
    .run();

  return result.meta.changes > 0;
}

/**
 * [관리자 전용] 청첩장 영구 삭제 — 되돌릴 수 없음.
 * invitation_id로 연결된 모든 데이터를 자식→부모 순으로 원자적(batch) 삭제.
 * 보존: payment_requests(결제/정산 기록), rsvp_shares(user 단위), cloud_connections(user 공용 Google 연결), users.
 * 제외 대상은 의도적으로 남긴다. 하객 사진 원본은 신랑·신부 Google Drive에 있어 여기서 지우지 않는다.
 * R2에 저장된 청첩장 이미지는 이 함수 범위 밖(후속 정리 대상).
 * @returns 삭제된 invitations 행 수(0이면 없던 청첩장)
 */
export async function deleteInvitationCascadeAdmin(invitationId: string): Promise<boolean> {
  const db = await getDB();
  const gPages = `SELECT id FROM geunnal_pages WHERE invitation_id = ?`;
  const gEvents = `SELECT id FROM geunnal_events WHERE page_id IN (${gPages})`;
  const stmts = [
    // 근날(geunnal): 자식(guest/submission) → event/venue/push/settings → page
    db.prepare(`DELETE FROM geunnal_event_guests WHERE event_id IN (${gEvents})`).bind(invitationId),
    db.prepare(`DELETE FROM geunnal_submissions WHERE event_id IN (${gEvents})`).bind(invitationId),
    db.prepare(`DELETE FROM geunnal_venues WHERE page_id IN (${gPages})`).bind(invitationId),
    db.prepare(`DELETE FROM geunnal_events WHERE page_id IN (${gPages})`).bind(invitationId),
    db.prepare(`DELETE FROM geunnal_push_subscriptions WHERE page_id IN (${gPages})`).bind(invitationId),
    db.prepare(`DELETE FROM geunnal_notification_settings WHERE page_id IN (${gPages})`).bind(invitationId),
    db.prepare(`DELETE FROM geunnal_pages WHERE invitation_id = ?`).bind(invitationId),
    // 하객 사진 공유 / 클라우드 매핑
    db.prepare(`DELETE FROM guest_upload_files WHERE invitation_id = ?`).bind(invitationId),
    db.prepare(`DELETE FROM guest_upload_sessions WHERE invitation_id = ?`).bind(invitationId),
    db.prepare(`DELETE FROM project_cloud_storage WHERE invitation_id = ?`).bind(invitationId),
    // 방명록 / RSVP / 게스트 / 조회수 / 템플릿 / 관리자매핑 / 별칭 / 서랍
    db.prepare(`DELETE FROM guestbook_messages WHERE invitation_id = ?`).bind(invitationId),
    db.prepare(`DELETE FROM rsvp_responses WHERE invitation_id = ?`).bind(invitationId),
    db.prepare(`DELETE FROM guests WHERE invitation_id = ?`).bind(invitationId),
    db.prepare(`DELETE FROM page_views WHERE invitation_id = ?`).bind(invitationId),
    db.prepare(`DELETE FROM greeting_templates WHERE invitation_id = ?`).bind(invitationId),
    db.prepare(`DELETE FROM invitation_admins WHERE invitation_id = ?`).bind(invitationId),
    db.prepare(`DELETE FROM slug_aliases WHERE invitation_id = ?`).bind(invitationId),
    db.prepare(`DELETE FROM post_drawers WHERE invitation_id = ?`).bind(invitationId),
    // 마지막: 청첩장 본체
    db.prepare(`DELETE FROM invitations WHERE id = ?`).bind(invitationId),
  ];
  const results = await db.batch(stmts);
  const last = results[results.length - 1];
  return (last?.meta?.changes ?? 0) > 0;
}

// 슬러그 중복 확인 (invitations 테이블 + slug_aliases 테이블 모두 체크)
export async function isSlugAvailable(slug: string, excludeId?: string): Promise<boolean> {
  const db = await getDB();

  // 1. invitations 테이블에서 확인
  let query = "SELECT id FROM invitations WHERE slug = ?";
  const params: unknown[] = [slug];

  if (excludeId) {
    query += " AND id != ?";
    params.push(excludeId);
  }

  const invitationResult = await db.prepare(query).bind(...params).first();
  if (invitationResult) {
    return false;
  }

  // 2. slug_aliases 테이블에서 확인
  const aliasResult = await db
    .prepare("SELECT id, invitation_id FROM slug_aliases WHERE alias_slug = ?")
    .bind(slug)
    .first<{ id: string; invitation_id: string }>();

  if (aliasResult) {
    // 자신의 이전 slug를 재사용하려는 경우는 허용
    if (excludeId && aliasResult.invitation_id === excludeId) {
      return true;
    }
    return false;
  }

  return true;
}

// 페이지 조회 기록
export async function recordPageView(
  invitationId: string,
  visitorIp?: string,
  userAgent?: string
): Promise<void> {
  const db = await getDB();
  await db
    .prepare(
      "INSERT INTO page_views (invitation_id, visitor_ip, user_agent) VALUES (?, ?, ?)"
    )
    .bind(invitationId, visitorIp || null, userAgent || null)
    .run();
}

// 페이지 조회수 통계
export async function getPageViewStats(invitationId: string): Promise<{
  total: number;
  today: number;
  thisWeek: number;
}> {
  const db = await getDB();

  const total = await db
    .prepare("SELECT COUNT(*) as count FROM page_views WHERE invitation_id = ?")
    .bind(invitationId)
    .first<{ count: number }>();

  const today = await db
    .prepare(
      "SELECT COUNT(*) as count FROM page_views WHERE invitation_id = ? AND date(viewed_at) = date('now')"
    )
    .bind(invitationId)
    .first<{ count: number }>();

  const thisWeek = await db
    .prepare(
      "SELECT COUNT(*) as count FROM page_views WHERE invitation_id = ? AND viewed_at >= datetime('now', '-7 days')"
    )
    .bind(invitationId)
    .first<{ count: number }>();

  return {
    total: total?.count || 0,
    today: today?.count || 0,
    thisWeek: thisWeek?.count || 0,
  };
}

// 방문자 수 (공유 창 표시용) — 같은 사람(IP + 브라우저)은 하루 한 번만 셈, '오늘'은 한국 시간 기준
export async function getVisitorStats(invitationId: string): Promise<{
  total: number;
  today: number;
}> {
  const db = await getDB();
  const who = "COALESCE(visitor_ip, '') || '|' || COALESCE(user_agent, '')";
  const row = await db
    .prepare(
      `SELECT
         COUNT(DISTINCT ${who} || '|' || date(viewed_at, '+9 hours')) as total,
         COUNT(DISTINCT CASE WHEN date(viewed_at, '+9 hours') = date('now', '+9 hours') THEN ${who} END) as today
       FROM page_views WHERE invitation_id = ?`
    )
    .bind(invitationId)
    .first<{ total: number; today: number }>();
  return { total: row?.total || 0, today: row?.today || 0 };
}

// RSVP 타입
export interface RSVPResponse {
  id: string;
  invitation_id: string;
  guest_name: string;
  guest_phone: string | null;
  attendance: "attending" | "not_attending" | "pending";
  guest_count: number;
  message: string | null;
  side: "groom" | "bride" | null;
  side_detail: "self" | "father" | "mother" | null;
  meal_attendance: "yes" | "no" | null;
  shuttle_bus: "yes" | "no" | null;
  after_party: "yes" | "no" | null;
  created_at: string;
}

export interface RSVPInput {
  invitation_id: string;
  guest_name: string;
  guest_phone?: string;
  attendance: "attending" | "not_attending" | "pending";
  guest_count: number;
  message?: string;
  side?: "groom" | "bride";
  side_detail?: "self" | "father" | "mother";
  meal_attendance?: "yes" | "no";
  shuttle_bus?: "yes" | "no";
  after_party?: "yes" | "no";
}

// RSVP 생성
export async function createRSVP(input: RSVPInput): Promise<RSVPResponse> {
  const db = await getDB();
  const id = generateId();
  const now = new Date().toISOString();

  const result = await db
    .prepare(
      `INSERT INTO rsvp_responses (
        id, invitation_id, guest_name, guest_phone, attendance, guest_count, message, side, side_detail, meal_attendance, shuttle_bus, after_party, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      RETURNING *`
    )
    .bind(
      id,
      input.invitation_id,
      input.guest_name,
      input.guest_phone || null,
      input.attendance,
      input.guest_count,
      input.message || null,
      input.side || null,
      input.side_detail || null,
      input.meal_attendance || null,
      input.shuttle_bus || null,
      input.after_party || null,
      now
    )
    .first<RSVPResponse>();

  if (!result) {
    throw new Error("Failed to create RSVP");
  }

  return result;
}

// RSVP 기존 응답 조회 (같은 청첩장 + 이름)
export async function findExistingRSVP(
  invitationId: string,
  guestName: string,
): Promise<RSVPResponse | null> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM rsvp_responses WHERE invitation_id = ? AND guest_name = ? ORDER BY created_at DESC LIMIT 1")
    .bind(invitationId, guestName)
    .first<RSVPResponse>();
  return result || null;
}

// RSVP 업데이트 (기존 응답 수정)
export async function updateRSVP(
  id: string,
  input: Omit<RSVPInput, "invitation_id" | "guest_name">
): Promise<RSVPResponse | null> {
  const db = await getDB();
  const result = await db
    .prepare(
      `UPDATE rsvp_responses SET attendance = ?, guest_count = ?, message = ?, side = ?, side_detail = ?, guest_phone = ?, meal_attendance = ?, shuttle_bus = ?, after_party = ?
       WHERE id = ? RETURNING *`
    )
    .bind(input.attendance, input.guest_count, input.message || null, input.side || null, input.side_detail || null, input.guest_phone || null, input.meal_attendance || null, input.shuttle_bus || null, input.after_party || null, id)
    .first<RSVPResponse>();
  return result || null;
}

// RSVP 관리자 수정 (이름 포함 전체 필드)
export async function updateRSVPAdmin(
  id: string,
  input: Omit<RSVPInput, "invitation_id">
): Promise<RSVPResponse | null> {
  const db = await getDB();
  const result = await db
    .prepare(
      `UPDATE rsvp_responses SET guest_name = ?, attendance = ?, guest_count = ?, message = ?, side = ?, side_detail = ?, guest_phone = ?, meal_attendance = ?, shuttle_bus = ?, after_party = ?, updated_at = datetime('now')
       WHERE id = ? RETURNING *`
    )
    .bind(input.guest_name, input.attendance, input.guest_count, input.message || null, input.side || null, input.side_detail || null, input.guest_phone || null, input.meal_attendance || null, input.shuttle_bus || null, input.after_party || null, id)
    .first<RSVPResponse>();
  return result || null;
}

// RSVP 목록 조회
export async function getRSVPsByInvitationId(invitationId: string): Promise<RSVPResponse[]> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM rsvp_responses WHERE invitation_id = ? ORDER BY created_at DESC")
    .bind(invitationId)
    .all<RSVPResponse>();

  return result.results || [];
}

// RSVP 요약 통계
export async function getRSVPSummary(invitationId: string): Promise<{
  total: number;
  attending: number;
  notAttending: number;
  pending: number;
  totalGuests: number;
  groomSide: number;
  brideSide: number;
  groomSideGuests: number;
  brideSideGuests: number;
  mealYes: number;
  mealNo: number;
  shuttleYes: number;
  shuttleNo: number;
  afterPartyYes: number;
  afterPartyNo: number;
}> {
  const responses = await getRSVPsByInvitationId(invitationId);
  const attending = responses.filter((r) => r.attendance === "attending");

  return {
    total: responses.length,
    attending: attending.length,
    notAttending: responses.filter((r) => r.attendance === "not_attending").length,
    pending: responses.filter((r) => r.attendance === "pending").length,
    totalGuests: attending.reduce((sum, r) => sum + (r.guest_count || 1), 0),
    groomSide: attending.filter((r) => r.side === "groom").length,
    brideSide: attending.filter((r) => r.side === "bride").length,
    groomSideGuests: attending
      .filter((r) => r.side === "groom")
      .reduce((sum, r) => sum + (r.guest_count || 1), 0),
    brideSideGuests: attending
      .filter((r) => r.side === "bride")
      .reduce((sum, r) => sum + (r.guest_count || 1), 0),
    mealYes: attending
      .filter((r) => r.meal_attendance === "yes")
      .reduce((sum, r) => sum + (r.guest_count || 1), 0),
    mealNo: attending
      .filter((r) => r.meal_attendance === "no")
      .reduce((sum, r) => sum + (r.guest_count || 1), 0),
    shuttleYes: attending
      .filter((r) => r.shuttle_bus === "yes")
      .reduce((sum, r) => sum + (r.guest_count || 1), 0),
    shuttleNo: attending
      .filter((r) => r.shuttle_bus === "no")
      .reduce((sum, r) => sum + (r.guest_count || 1), 0),
    afterPartyYes: attending
      .filter((r) => r.after_party === "yes")
      .reduce((sum, r) => sum + (r.guest_count || 1), 0),
    afterPartyNo: attending
      .filter((r) => r.after_party === "no")
      .reduce((sum, r) => sum + (r.guest_count || 1), 0),
  };
}

// RSVP 삭제
export async function deleteRSVP(id: string, invitationId: string): Promise<boolean> {
  const db = await getDB();
  const result = await db
    .prepare("DELETE FROM rsvp_responses WHERE id = ? AND invitation_id = ?")
    .bind(id, invitationId)
    .run();

  return result.meta.changes > 0;
}

// ==================== Slug Alias Functions ====================

export interface SlugAlias {
  id: string;
  invitation_id: string;
  alias_slug: string;
  created_at: string;
}

// Alias로 청첩장 조회
export async function getInvitationByAlias(alias: string): Promise<Invitation | null> {
  const db = await getDB();
  const aliasRecord = await db
    .prepare("SELECT invitation_id FROM slug_aliases WHERE alias_slug = ?")
    .bind(alias)
    .first<{ invitation_id: string }>();

  if (!aliasRecord) {
    return null;
  }

  return getInvitationById(aliasRecord.invitation_id);
}

// Slug alias 생성
export async function createSlugAlias(
  invitationId: string,
  aliasSlug: string
): Promise<SlugAlias> {
  const db = await getDB();
  const id = generateId();

  const result = await db
    .prepare(
      `INSERT INTO slug_aliases (id, invitation_id, alias_slug)
       VALUES (?, ?, ?)
       RETURNING *`
    )
    .bind(id, invitationId, aliasSlug)
    .first<SlugAlias>();

  if (!result) {
    throw new Error("Failed to create slug alias");
  }

  return result;
}

// 청첩장의 alias 목록 조회
export async function getAliasesByInvitationId(invitationId: string): Promise<SlugAlias[]> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM slug_aliases WHERE invitation_id = ? ORDER BY created_at DESC")
    .bind(invitationId)
    .all<SlugAlias>();

  return result.results || [];
}

// 청첩장의 alias 개수 확인
export async function countAliasesByInvitationId(invitationId: string): Promise<number> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT COUNT(*) as count FROM slug_aliases WHERE invitation_id = ?")
    .bind(invitationId)
    .first<{ count: number }>();

  return result?.count || 0;
}

// 특정 slug가 alias인지 확인
export async function getAliasBySlug(slug: string): Promise<SlugAlias | null> {
  const db = await getDB();
  return db
    .prepare("SELECT * FROM slug_aliases WHERE alias_slug = ?")
    .bind(slug)
    .first<SlugAlias>();
}

// Alias 삭제
export async function deleteSlugAlias(aliasId: string, invitationId: string): Promise<boolean> {
  const db = await getDB();
  const result = await db
    .prepare("DELETE FROM slug_aliases WHERE id = ? AND invitation_id = ?")
    .bind(aliasId, invitationId)
    .run();

  return result.meta.changes > 0;
}

// ==================== Guestbook Functions ====================

export interface GuestbookMessage {
  id: string;
  invitation_id: string;
  guest_name: string;
  message: string;
  question: string | null;
  created_at: string;
  // 0021: 출처(guestbook/photo_share)와 공개여부(NULL=공개 폴백)를 분리
  source?: string | null;
  is_public?: number | null;
  // 0032: 하객이 자기 글을 수정 · 삭제 — 해시는 서버에서만 씀 (응답에서 빼고 보냄)
  edit_key_hash?: string | null;
  password_hash?: string | null;
  edited_at?: string | null;
}

export interface GuestbookInput {
  invitation_id: string;
  guest_name: string;
  message: string;
  question?: string;
  edit_key_hash?: string | null;
  password_hash?: string | null;
}

// 방명록 메시지 생성
export async function createGuestbookMessage(input: GuestbookInput & { id?: string }): Promise<GuestbookMessage> {
  const db = await getDB();
  const id = input.id || generateId();
  const now = new Date().toISOString();

  const result = await db
    .prepare(
      `INSERT INTO guestbook_messages (id, invitation_id, guest_name, message, question, created_at, edit_key_hash, password_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       RETURNING *`
    )
    .bind(id, input.invitation_id, input.guest_name, input.message, input.question || null, now, input.edit_key_hash || null, input.password_hash || null)
    .first<GuestbookMessage>();

  if (!result) {
    throw new Error("Failed to create guestbook message");
  }

  return result;
}

// 방명록 최근 메시지 확인 (스팸 방지)
export async function getRecentGuestbookMessage(
  invitationId: string,
  guestName: string,
  secondsAgo: number = 30
): Promise<GuestbookMessage | null> {
  const db = await getDB();
  const cutoff = new Date(Date.now() - secondsAgo * 1000).toISOString();
  const result = await db
    .prepare(
      "SELECT * FROM guestbook_messages WHERE invitation_id = ? AND guest_name = ? AND created_at > ? LIMIT 1"
    )
    .bind(invitationId, guestName, cutoff)
    .first<GuestbookMessage>();
  return result || null;
}

// 방명록 메시지 목록 조회
// includePrivate=false(기본): 공개만 — 기존 행(is_public NULL)은 공개로 폴백, photo_share(is_public=0) 제외.
// includePrivate=true: 전체 — 오너 대시보드/CSV 전용.
export async function getGuestbookMessages(invitationId: string, includePrivate = false, includePhotoShare = true): Promise<GuestbookMessage[]> {
  const db = await getDB();
  const visFilter = includePrivate ? "" : " AND (is_public IS NULL OR is_public = 1)";
  // 하객 사진 공유(스냅) 메시지는 '받은 마음(서랍)' 전용 — 방명록/내보내기에는 노출하지 않는다.
  const psFilter = includePhotoShare ? "" : " AND (source IS NULL OR source != 'photo_share')";
  const result = await db
    .prepare(`SELECT * FROM guestbook_messages WHERE invitation_id = ?${visFilter}${psFilter} ORDER BY created_at DESC`)
    .bind(invitationId)
    .all<GuestbookMessage>();

  return result.results || [];
}

// 방명록 메시지 하나 (하객 수정 · 삭제 확인용)
export async function getGuestbookMessage(messageId: string, invitationId: string): Promise<GuestbookMessage | null> {
  const db = await getDB();
  return (await db
    .prepare("SELECT * FROM guestbook_messages WHERE id = ? AND invitation_id = ?")
    .bind(messageId, invitationId)
    .first<GuestbookMessage>()) || null;
}

// 방명록 메시지 내용 고치기 (하객)
export async function updateGuestbookMessageText(messageId: string, invitationId: string, message: string): Promise<GuestbookMessage | null> {
  const db = await getDB();
  return (await db
    .prepare("UPDATE guestbook_messages SET message = ?, edited_at = ? WHERE id = ? AND invitation_id = ? RETURNING *")
    .bind(message, new Date().toISOString(), messageId, invitationId)
    .first<GuestbookMessage>()) || null;
}

// 방명록 메시지 삭제
export async function deleteGuestbookMessage(messageId: string, invitationId: string): Promise<boolean> {
  const db = await getDB();
  const result = await db
    .prepare("DELETE FROM guestbook_messages WHERE id = ? AND invitation_id = ?")
    .bind(messageId, invitationId)
    .run();

  return result.meta.changes > 0;
}

// 방명록 메시지 개수
export async function getGuestbookCount(invitationId: string): Promise<number> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT COUNT(*) as count FROM guestbook_messages WHERE invitation_id = ?")
    .bind(invitationId)
    .first<{ count: number }>();

  return result?.count || 0;
}

// ==================== Guest Functions (혼주용 개인화 링크) ====================

export interface Guest {
  id: string;
  invitation_id: string;
  name: string;
  relation: string | null;
  honorific: string;
  intro_greeting: string | null;
  greeting_template_id: string | null;
  custom_message: string | null;
  opened_at: string | null;
  opened_count: number;
  last_opened_at: string | null;
  rsvp_response_id: string | null;
  /** 카톡으로 보낸 시각 (0031) */
  sent_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface GuestInput {
  invitation_id: string;
  name: string;
  relation?: string;
  honorific?: string;
  intro_greeting?: string;
  greeting_template_id?: string;
  custom_message?: string;
}

// 게스트 생성
export async function createGuest(input: GuestInput): Promise<Guest> {
  const db = await getDB();
  const id = generateId();
  const now = new Date().toISOString();

  const result = await db
    .prepare(
      `INSERT INTO guests (
        id, invitation_id, name, relation, honorific, intro_greeting, greeting_template_id, custom_message,
        opened_count, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
      RETURNING *`
    )
    .bind(
      id,
      input.invitation_id,
      input.name,
      input.relation || null,
      input.honorific || '님께',
      input.intro_greeting || null,
      input.greeting_template_id || null,
      input.custom_message || null,
      now,
      now
    )
    .first<Guest>();

  if (!result) {
    throw new Error("Failed to create guest");
  }

  return result;
}

// 게스트 조회 (ID)
export async function getGuestById(id: string): Promise<Guest | null> {
  const db = await getDB();
  return db
    .prepare("SELECT * FROM guests WHERE id = ?")
    .bind(id)
    .first<Guest>();
}

// 청첩장의 게스트 목록 조회
export async function getGuestsByInvitationId(invitationId: string): Promise<Guest[]> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM guests WHERE invitation_id = ? ORDER BY created_at ASC")
    .bind(invitationId)
    .all<Guest>();

  return result.results || [];
}

// 게스트 업데이트
export async function updateGuest(
  id: string,
  invitationId: string,
  input: Partial<GuestInput>
): Promise<Guest | null> {
  const db = await getDB();
  const now = new Date().toISOString();

  const updates: string[] = [];
  const values: unknown[] = [];

  if (input.name !== undefined) {
    updates.push("name = ?");
    values.push(input.name);
  }
  if (input.relation !== undefined) {
    updates.push("relation = ?");
    values.push(input.relation);
  }
  if (input.honorific !== undefined) {
    updates.push("honorific = ?");
    values.push(input.honorific);
  }
  if (input.intro_greeting !== undefined) {
    updates.push("intro_greeting = ?");
    values.push(input.intro_greeting);
  }
  if (input.greeting_template_id !== undefined) {
    updates.push("greeting_template_id = ?");
    values.push(input.greeting_template_id);
  }
  if (input.custom_message !== undefined) {
    updates.push("custom_message = ?");
    values.push(input.custom_message);
  }

  if (updates.length === 0) {
    return getGuestById(id);
  }

  updates.push("updated_at = ?");
  values.push(now);
  values.push(id);
  values.push(invitationId);

  const result = await db
    .prepare(
      `UPDATE guests SET ${updates.join(", ")} WHERE id = ? AND invitation_id = ? RETURNING *`
    )
    .bind(...values)
    .first<Guest>();

  return result;
}

// 게스트 삭제
export async function deleteGuest(id: string, invitationId: string): Promise<boolean> {
  const db = await getDB();
  const result = await db
    .prepare("DELETE FROM guests WHERE id = ? AND invitation_id = ?")
    .bind(id, invitationId)
    .run();

  return result.meta.changes > 0;
}

// 카톡으로 보낸 것으로 표시 — 처음 보낸 시각은 그대로 두고 기록 (여러 기기에서 같이 보이도록)
export async function markGuestSent(guestId: string, invitationId: string): Promise<boolean> {
  const db = await getDB();
  const result = await db
    .prepare("UPDATE guests SET sent_at = COALESCE(sent_at, ?) WHERE id = ? AND invitation_id = ?")
    .bind(new Date().toISOString(), guestId, invitationId)
    .run();
  return result.meta.changes > 0;
}

// 게스트 열람 기록
export async function recordGuestView(guestId: string): Promise<void> {
  const db = await getDB();
  const now = new Date().toISOString();

  await db
    .prepare(
      `UPDATE guests SET
        opened_at = COALESCE(opened_at, ?),
        opened_count = opened_count + 1,
        last_opened_at = ?
      WHERE id = ?`
    )
    .bind(now, now, guestId)
    .run();
}

// 게스트에 RSVP 연결
export async function linkGuestToRSVP(guestId: string, rsvpId: string): Promise<void> {
  const db = await getDB();
  const now = new Date().toISOString();

  await db
    .prepare("UPDATE guests SET rsvp_response_id = ?, updated_at = ? WHERE id = ?")
    .bind(rsvpId, now, guestId)
    .run();
}

// 게스트 통계
export async function getGuestStats(invitationId: string): Promise<{
  total: number;
  opened: number;
  notOpened: number;
  withRsvp: number;
}> {
  const guests = await getGuestsByInvitationId(invitationId);

  return {
    total: guests.length,
    opened: guests.filter((g) => g.opened_count > 0).length,
    notOpened: guests.filter((g) => g.opened_count === 0).length,
    withRsvp: guests.filter((g) => g.rsvp_response_id).length,
  };
}

// 다수 게스트 일괄 생성
export async function createGuestsBulk(
  invitationId: string,
  guestInputs: Omit<GuestInput, 'invitation_id'>[]
): Promise<Guest[]> {
  const results: Guest[] = [];

  for (const input of guestInputs) {
    const guest = await createGuest({
      ...input,
      invitation_id: invitationId,
    });
    results.push(guest);
  }

  return results;
}

// ==================== Invitation Admin Functions (혼주용 관리자) ====================

export interface InvitationAdmin {
  id: string;
  invitation_id: string;
  password_hash: string;
  last_login_at: string | null;
  login_count: number;
  created_at: string;
  updated_at: string;
}

export interface InvitationAdminInput {
  invitation_id: string;
  password_hash: string;
}

// 관리자 생성
export async function createInvitationAdmin(input: InvitationAdminInput): Promise<InvitationAdmin> {
  const db = await getDB();
  const id = generateId();
  const now = new Date().toISOString();

  const result = await db
    .prepare(
      `INSERT INTO invitation_admins (
        id, invitation_id, password_hash, login_count, created_at, updated_at
      ) VALUES (?, ?, ?, 0, ?, ?)
      RETURNING *`
    )
    .bind(id, input.invitation_id, input.password_hash, now, now)
    .first<InvitationAdmin>();

  if (!result) {
    throw new Error("Failed to create invitation admin");
  }

  return result;
}

// 관리자 조회 (청첩장 ID로)
export async function getInvitationAdminByInvitationId(invitationId: string): Promise<InvitationAdmin | null> {
  const db = await getDB();
  return db
    .prepare("SELECT * FROM invitation_admins WHERE invitation_id = ?")
    .bind(invitationId)
    .first<InvitationAdmin>();
}

// 관리자 비밀번호 업데이트
export async function updateInvitationAdminPassword(
  invitationId: string,
  passwordHash: string
): Promise<InvitationAdmin | null> {
  const db = await getDB();
  const now = new Date().toISOString();

  return db
    .prepare(
      `UPDATE invitation_admins SET password_hash = ?, updated_at = ?
       WHERE invitation_id = ? RETURNING *`
    )
    .bind(passwordHash, now, invitationId)
    .first<InvitationAdmin>();
}

// 관리자 로그인 기록 업데이트
export async function recordAdminLogin(invitationId: string): Promise<void> {
  const db = await getDB();
  const now = new Date().toISOString();

  await db
    .prepare(
      `UPDATE invitation_admins
       SET last_login_at = ?, login_count = login_count + 1, updated_at = ?
       WHERE invitation_id = ?`
    )
    .bind(now, now, invitationId)
    .run();
}

// 관리자 삭제 (비밀번호 리셋용)
export async function deleteInvitationAdmin(invitationId: string): Promise<boolean> {
  const db = await getDB();
  const result = await db
    .prepare("DELETE FROM invitation_admins WHERE invitation_id = ?")
    .bind(invitationId)
    .run();
  return result.meta.changes > 0;
}

// ==================== Greeting Template Functions (인사말 템플릿) ====================

export interface GreetingTemplate {
  id: string;
  invitation_id: string;
  name: string;
  content: string;
  is_default: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface GreetingTemplateInput {
  invitation_id: string;
  name: string;
  content: string;
  is_default?: boolean;
  sort_order?: number;
}

// 템플릿 생성
export async function createGreetingTemplate(input: GreetingTemplateInput): Promise<GreetingTemplate> {
  const db = await getDB();
  const id = generateId();
  const now = new Date().toISOString();

  const result = await db
    .prepare(
      `INSERT INTO greeting_templates (
        id, invitation_id, name, content, is_default, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      RETURNING *`
    )
    .bind(
      id,
      input.invitation_id,
      input.name,
      input.content,
      input.is_default ? 1 : 0,
      input.sort_order || 0,
      now,
      now
    )
    .first<GreetingTemplate>();

  if (!result) {
    throw new Error("Failed to create greeting template");
  }

  return result;
}

// 템플릿 조회 (ID로)
export async function getGreetingTemplateById(id: string): Promise<GreetingTemplate | null> {
  const db = await getDB();
  return db
    .prepare("SELECT * FROM greeting_templates WHERE id = ?")
    .bind(id)
    .first<GreetingTemplate>();
}

// 청첩장의 템플릿 목록 조회
export async function getGreetingTemplatesByInvitationId(invitationId: string): Promise<GreetingTemplate[]> {
  const db = await getDB();
  const result = await db
    .prepare("SELECT * FROM greeting_templates WHERE invitation_id = ? ORDER BY sort_order ASC, created_at ASC")
    .bind(invitationId)
    .all<GreetingTemplate>();

  return result.results || [];
}

// 템플릿 업데이트
export async function updateGreetingTemplate(
  id: string,
  input: Partial<Omit<GreetingTemplateInput, 'invitation_id'>>
): Promise<GreetingTemplate | null> {
  const db = await getDB();
  const now = new Date().toISOString();

  const updates: string[] = [];
  const values: unknown[] = [];

  if (input.name !== undefined) {
    updates.push("name = ?");
    values.push(input.name);
  }
  if (input.content !== undefined) {
    updates.push("content = ?");
    values.push(input.content);
  }
  if (input.is_default !== undefined) {
    updates.push("is_default = ?");
    values.push(input.is_default ? 1 : 0);
  }
  if (input.sort_order !== undefined) {
    updates.push("sort_order = ?");
    values.push(input.sort_order);
  }

  if (updates.length === 0) {
    return getGreetingTemplateById(id);
  }

  updates.push("updated_at = ?");
  values.push(now);
  values.push(id);

  const result = await db
    .prepare(`UPDATE greeting_templates SET ${updates.join(", ")} WHERE id = ? RETURNING *`)
    .bind(...values)
    .first<GreetingTemplate>();

  return result;
}

// 템플릿 삭제
export async function deleteGreetingTemplate(id: string): Promise<boolean> {
  const db = await getDB();
  const result = await db
    .prepare("DELETE FROM greeting_templates WHERE id = ?")
    .bind(id)
    .run();

  return result.success;
}

// 기본 템플릿 설정 (다른 템플릿의 is_default를 0으로)
export async function setDefaultGreetingTemplate(id: string, invitationId: string): Promise<void> {
  const db = await getDB();
  const now = new Date().toISOString();

  // 모든 템플릿의 기본 설정 해제
  await db
    .prepare("UPDATE greeting_templates SET is_default = 0, updated_at = ? WHERE invitation_id = ?")
    .bind(now, invitationId)
    .run();

  // 선택한 템플릿을 기본으로 설정
  await db
    .prepare("UPDATE greeting_templates SET is_default = 1, updated_at = ? WHERE id = ?")
    .bind(now, id)
    .run();
}

// 기본 인사말 템플릿 초기 생성 (청첩장 생성 시 호출)
export async function createDefaultGreetingTemplates(invitationId: string): Promise<GreetingTemplate[]> {
  const defaultTemplates = [
    {
      name: '기본형',
      content: '항상 저희 가족을 챙겨주셔서 감사합니다.\n저희 아이가 좋은 사람을 만나 결혼하게 되었습니다.\n꼭 오셔서 축복해 주세요.',
      is_default: true,
      sort_order: 0,
    },
    {
      name: '친척용',
      content: '늘 따뜻하게 보살펴 주셔서 감사합니다.\n저희 집안의 경사를 함께 나누고 싶어 이렇게 초대합니다.\n바쁘시더라도 꼭 참석해 주시면 감사하겠습니다.',
      is_default: false,
      sort_order: 1,
    },
    {
      name: '직장용',
      content: '항상 좋은 인연으로 함께해 주셔서 감사합니다.\n저희 자녀의 결혼식에 초대합니다.\n귀한 시간 내어 자리를 빛내 주시면 감사하겠습니다.',
      is_default: false,
      sort_order: 2,
    },
  ];

  const results: GreetingTemplate[] = [];

  for (const template of defaultTemplates) {
    const created = await createGreetingTemplate({
      invitation_id: invitationId,
      ...template,
    });
    results.push(created);
  }

  return results;
}

// ==================== Public Stats (소셜 프루프용) ====================

export async function getPublicStats() {
  const db = await getDB();
  const BASE_COUNT = 47;

  const countResult = await db
    .prepare("SELECT COUNT(*) as count FROM invitations")
    .first<{ count: number }>();

  const weeklyResult = await db
    .prepare("SELECT COUNT(*) as count FROM invitations WHERE created_at >= datetime('now', '-7 days')")
    .first<{ count: number }>();

  return {
    totalCount: BASE_COUNT + (countResult?.count || 0),
    weeklyCount: weeklyResult?.count || 0,
  };
}

// ==================== Admin Functions (운영자 관리) ====================

export interface InvitationWithDeletionInfo extends Invitation {
  user_email?: string;
  deletion_date: string;
  deletion_reason: 'incomplete' | 'post_wedding';
  days_until_deletion: number;
}

// 모든 청첩장 조회 (삭제 예정일 포함)
export async function getAllInvitationsForAdmin(): Promise<InvitationWithDeletionInfo[]> {
  const db = await getDB();

  const result = await db
    .prepare(`
      SELECT * FROM invitations ORDER BY created_at DESC
    `)
    .all<Invitation>();

  const invitations = result.results || [];
  const now = new Date();

  return invitations.map((inv) => {
    let deletionDate: Date;
    let deletionReason: 'incomplete' | 'post_wedding';

    if (!inv.is_published) {
      // 미완성: 생성 후 7일
      deletionDate = new Date(inv.created_at);
      deletionDate.setDate(deletionDate.getDate() + 7);
      deletionReason = 'incomplete';
    } else if (inv.wedding_date) {
      // 완성된 청첩장: 결혼식 +30일 기준일.
      //  - 미결제(!is_paid): 이 날 자동 삭제 대상.
      //  - 결제완료(is_paid): 삭제하지 않음. 이 날은 /i/[slug] '공개 종료 → POST DRAWER 보관' 전환 기준일일 뿐.
      //    (실제 자동 삭제 대상은 getInvitationsScheduledForDeletion의 !is_paid 참고)
      deletionDate = parseDateOnly(inv.wedding_date);
      deletionDate.setDate(deletionDate.getDate() + 30);
      deletionReason = 'post_wedding';
    } else {
      // 결혼일 없는 완성 청첩장: 생성 후 90일
      deletionDate = new Date(inv.created_at);
      deletionDate.setDate(deletionDate.getDate() + 90);
      deletionReason = 'post_wedding';
    }

    const daysUntilDeletion = Math.ceil((deletionDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    return {
      ...inv,
      deletion_date: deletionDate.toISOString(),
      deletion_reason: deletionReason,
      days_until_deletion: daysUntilDeletion,
    };
  });
}

// 자동 삭제 대상 청첩장 조회.
// ⚠️ P1 정책(확정): 결제완료(is_paid) 청첩장은 예식 후에도 절대 자동 삭제하지 않는다.
//   예식 +30일에는 /i/[slug] 공개만 종료되고, RSVP·방명록·photo_share·Guest Share·POST DRAWER 데이터는 계속 보관.
//   => 자동 삭제 대상은 '미결제(!is_paid)'만. 아래 `!inv.is_paid` 가드를 절대 제거하지 말 것.
//      (결제완료 삭제 로직을 추가하는 것도 금지 — 예식 후 데이터는 POST DRAWER로 보관된다.)
export async function getInvitationsScheduledForDeletion(): Promise<InvitationWithDeletionInfo[]> {
  const all = await getAllInvitationsForAdmin();
  // 결제완료 제외(정책) — 미결제만 days_until_deletion<=0 시 삭제.
  return all.filter((inv) => inv.days_until_deletion <= 0 && !inv.is_paid);
}

// 청첩장 강제 삭제 (관련 데이터 포함)
export async function forceDeleteInvitation(invitationId: string): Promise<boolean> {
  const db = await getDB();

  try {
    // 관련 데이터 삭제
    await db.prepare("DELETE FROM guests WHERE invitation_id = ?").bind(invitationId).run();
    await db.prepare("DELETE FROM greeting_templates WHERE invitation_id = ?").bind(invitationId).run();
    await db.prepare("DELETE FROM invitation_admins WHERE invitation_id = ?").bind(invitationId).run();
    await db.prepare("DELETE FROM page_views WHERE invitation_id = ?").bind(invitationId).run();
    await db.prepare("DELETE FROM slug_aliases WHERE invitation_id = ?").bind(invitationId).run();
    await db.prepare("DELETE FROM rsvp_responses WHERE invitation_id = ?").bind(invitationId).run();
    await db.prepare("DELETE FROM guestbook_messages WHERE invitation_id = ?").bind(invitationId).run();

    // 청첩장 삭제
    const result = await db.prepare("DELETE FROM invitations WHERE id = ?").bind(invitationId).run();

    return result.success;
  } catch (error) {
    console.error("Force delete invitation error:", error);
    return false;
  }
}

// 만료된 청첩장 일괄 삭제
export async function deleteExpiredInvitations(): Promise<{ deleted: number; errors: string[] }> {
  const expiredInvitations = await getInvitationsScheduledForDeletion();
  let deleted = 0;
  const errors: string[] = [];

  for (const inv of expiredInvitations) {
    const success = await forceDeleteInvitation(inv.id);
    if (success) {
      deleted++;
    } else {
      errors.push(`Failed to delete invitation ${inv.id}`);
    }
  }

  return { deleted, errors };
}

// 관리자 통계
// ==================== User Functions (카카오 로그인 사용자) ====================

export interface RecordUserLoginInput {
  id: string;            // kakao_{id}
  kakaoId: string | number;
  nickname: string;
  email?: string | null;
  profileImage?: string | null;
}

// 로그인 시 사용자 upsert (최초=가입 기록, 재로그인=last_login/login_count 갱신)
// failsafe: users 테이블이 아직 없거나 오류가 나도 로그인 흐름을 절대 막지 않음
export async function recordUserLogin(input: RecordUserLoginInput): Promise<void> {
  try {
    const db = await getDB();
    const now = new Date().toISOString();
    await db
      .prepare(
        `INSERT INTO users (id, kakao_id, nickname, email, profile_image, login_count, created_at, last_login_at)
         VALUES (?, ?, ?, ?, ?, 1, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           nickname = excluded.nickname,
           email = excluded.email,
           profile_image = excluded.profile_image,
           login_count = login_count + 1,
           last_login_at = excluded.last_login_at`
      )
      .bind(
        input.id,
        String(input.kakaoId),
        input.nickname,
        input.email ?? null,
        input.profileImage ?? null,
        now,
        now
      )
      .run();
  } catch (e) {
    // users 테이블 미적용 등 어떤 이유로든 로그인은 계속 진행
    console.error("recordUserLogin failed (non-fatal):", e);
  }
}

export interface RecentUser {
  id: string;
  nickname: string | null;
  email: string | null;
  login_count: number;
  created_at: string;
  last_login_at: string;
}

// 최근 가입자 목록 (created_at 내림차순). failsafe: 테이블 없으면 빈 배열
export async function getRecentUsers(limit = 30): Promise<RecentUser[]> {
  try {
    const db = await getDB();
    const result = await db
      .prepare(
        `SELECT id, nickname, email, login_count, created_at, last_login_at
         FROM users ORDER BY created_at DESC LIMIT ?`
      )
      .bind(limit)
      .all<RecentUser>();
    return result.results ?? [];
  } catch {
    return [];
  }
}

export interface AdminStats {
  total_invitations: number;
  published_invitations: number;
  unpublished_invitations: number;
  paid_invitations: number;
  expiring_soon: number;
  total_users: number;
  new_users_7d: number;
  new_users_30d: number;
}

export async function getAdminStats(): Promise<AdminStats> {
  const db = await getDB();

  const [totalResult, publishedResult, paidResult] = await Promise.all([
    db.prepare("SELECT COUNT(*) as count FROM invitations").first<{ count: number }>(),
    db.prepare("SELECT COUNT(*) as count FROM invitations WHERE is_published = 1").first<{ count: number }>(),
    db.prepare("SELECT COUNT(*) as count FROM invitations WHERE is_paid = 1").first<{ count: number }>(),
  ]);

  // users 테이블이 없을 수 있으므로 별도 처리
  let usersCount = 0;
  let newUsers7d = 0;
  let newUsers30d = 0;
  try {
    const now = Date.now();
    const cutoff7d = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();
    const cutoff30d = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString();
    const [usersResult, new7dResult, new30dResult] = await Promise.all([
      db.prepare("SELECT COUNT(*) as count FROM users").first<{ count: number }>(),
      db.prepare("SELECT COUNT(*) as count FROM users WHERE created_at >= ?").bind(cutoff7d).first<{ count: number }>(),
      db.prepare("SELECT COUNT(*) as count FROM users WHERE created_at >= ?").bind(cutoff30d).first<{ count: number }>(),
    ]);
    usersCount = usersResult?.count || 0;
    newUsers7d = new7dResult?.count || 0;
    newUsers30d = new30dResult?.count || 0;
  } catch {
    // users 테이블이 없는 경우 무시
  }

  const allInvitations = await getAllInvitationsForAdmin();
  // 결제완료 청첩장은 삭제 임박 카운트에서 제외
  const expiringSoon = allInvitations.filter((inv) => inv.days_until_deletion <= 7 && inv.days_until_deletion > 0 && !inv.is_paid).length;

  return {
    total_invitations: totalResult?.count || 0,
    published_invitations: publishedResult?.count || 0,
    unpublished_invitations: (totalResult?.count || 0) - (publishedResult?.count || 0),
    paid_invitations: paidResult?.count || 0,
    expiring_soon: expiringSoon,
    total_users: usersCount,
    new_users_7d: newUsers7d,
    new_users_30d: newUsers30d,
  };
}
