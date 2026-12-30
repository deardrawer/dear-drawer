// 카카오톡 공유 썸네일 — 저장 · 확인 (서버 전용). 실서비스는 R2, 로컬 개발은 public/uploads
import { existsSync } from 'fs'
import { mkdir, writeFile } from 'fs/promises'
import path from 'path'
import type { GeunnalEvent, GeunnalPage } from '@/types/geunnal'
import { shareThumbHash, shareThumbKey } from './geunnalShareThumb'

const isCloudflare = process.env.CF_PAGES === '1' || process.env.CLOUDFLARE === '1'
const SITE = 'https://invite.deardrawer.com'
const LOCAL_DIR = path.join(process.cwd(), 'public', 'uploads')

async function r2(): Promise<R2Bucket> {
  const { getCloudflareContext } = await import('@opennextjs/cloudflare')
  const { env } = (await getCloudflareContext()) as unknown as { env: { R2: R2Bucket } }
  return env.R2
}

export function shareThumbKeyFor(page: Pick<GeunnalPage, 'id' | 'groom_name' | 'bride_name'>, event: Pick<GeunnalEvent, 'id' | 'card_color' | 'side' | 'date'>): string {
  return shareThumbKey(page.id, event.id, shareThumbHash(page.groom_name, page.bride_name, event.card_color, event.side, event.date))
}

/** 화면에서 쓰는 주소 (실서비스: /api/r2/…, 로컬: /uploads/…) */
export function shareThumbPath(key: string): string {
  return isCloudflare ? `/api/r2/${key}` : `/uploads/${key}`
}

export async function shareThumbExists(key: string): Promise<boolean> {
  try {
    if (isCloudflare) return !!(await (await r2()).head(key))
    return existsSync(path.join(LOCAL_DIR, key))
  } catch {
    return false
  }
}

export async function putShareThumb(key: string, data: ArrayBuffer): Promise<void> {
  if (isCloudflare) {
    await (await r2()).put(key, data, { httpMetadata: { contentType: 'image/png', cacheControl: 'public, max-age=31536000, immutable' } })
    return
  }
  const file = path.join(LOCAL_DIR, key)
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, Buffer.from(data))
}

/** 링크 미리보기(og:image)용 절대 주소 — 아직 안 그려졌으면 null */
export async function getShareThumbUrl(page: GeunnalPage, event: GeunnalEvent): Promise<string | null> {
  const key = shareThumbKeyFor(page, event)
  if (!(await shareThumbExists(key))) return null
  return isCloudflare ? `${SITE}${shareThumbPath(key)}` : `${process.env.NEXTAUTH_URL || 'http://localhost:3000'}${shareThumbPath(key)}`
}
