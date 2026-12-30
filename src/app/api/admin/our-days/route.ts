import { NextRequest, NextResponse } from 'next/server'
import { verifySiteAdmin } from '@/lib/siteAdmin'
import { listOurDaysManual, createOurDayManual, setOurDayManualHidden, deleteOurDayManual } from '@/lib/ourDays'

/**
 * [관리자 전용] OUR DAYS 날짜 직접 추가 · 숨김 · 삭제 (결제 청첩장이 없는 고객의 예식일).
 * 공개 화면(/post-drawer)에는 날짜만 나가고, 이름은 관리자 확인용.
 * 인증: x-admin-password 헤더 + (등록돼 있으면) 관리자 계정 로그인 — 서랍 관리와 같음
 */
export const dynamic = 'force-dynamic'

const DAY = /^\d{4}-\d{2}-\d{2}$/

export async function GET(request: NextRequest) {
  if (!(await verifySiteAdmin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    return NextResponse.json({ items: await listOurDaysManual() })
  } catch (e) {
    console.error('our-days GET error:', e)
    return NextResponse.json({ error: '조회 실패' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  if (!(await verifySiteAdmin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const body = (await request.json()) as { weddingDate?: string; coupleName?: string }
    const d = (body.weddingDate || '').trim()
    if (!DAY.test(d)) return NextResponse.json({ error: '예식일(YYYY-MM-DD)을 입력해 주세요.' }, { status: 400 })
    const item = await createOurDayManual({ weddingDate: d, coupleName: body.coupleName })
    return NextResponse.json({ item })
  } catch (e) {
    console.error('our-days POST error:', e)
    return NextResponse.json({ error: '추가 실패' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  if (!(await verifySiteAdmin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const body = (await request.json()) as { id?: string; hidden?: boolean }
    if (!body.id || typeof body.hidden !== 'boolean') return NextResponse.json({ error: 'id · hidden이 필요합니다.' }, { status: 400 })
    if (!(await setOurDayManualHidden(body.id, body.hidden))) return NextResponse.json({ error: '없는 날짜입니다.' }, { status: 404 })
    return NextResponse.json({ success: true })
  } catch (e) {
    console.error('our-days PATCH error:', e)
    return NextResponse.json({ error: '저장 실패' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await verifySiteAdmin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const id = new URL(request.url).searchParams.get('id')
    if (!id) return NextResponse.json({ error: 'id가 필요합니다.' }, { status: 400 })
    await deleteOurDayManual(id)
    return NextResponse.json({ success: true })
  } catch (e) {
    console.error('our-days DELETE error:', e)
    return NextResponse.json({ error: '삭제 실패' }, { status: 500 })
  }
}
