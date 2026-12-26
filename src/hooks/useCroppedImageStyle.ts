'use client'

import { useState, useEffect, useCallback, useRef } from 'react'

interface CropData {
  cropX?: number
  cropY?: number
  cropWidth?: number
  cropHeight?: number
  scale?: number
  positionX?: number
  positionY?: number
}

interface CroppedImageStyle {
  backgroundImage: string
  backgroundSize: string
  backgroundPosition: string
  backgroundRepeat: 'no-repeat'
}

// 이미지 자연 크기 캐시 (동일 이미지 반복 로드 방지)
const imageSizeCache = new Map<string, { w: number; h: number }>()
// 같은 사진의 작은 판(_thumb) · 원본(_web · _hqweb)은 비율이 같음 — 계산은 비율만 쓰므로 한 칸으로 묶음
const sizeKey = (s: string) => s.replace(/_(thumb|hqweb|web)\.webp/, '.webp')
/** underSrc(작은 판)를 아래에 깔고 원본을 위에 — 원본이 도착하면 그 위로 선명하게 덮임 (흐린 판에 멈추지 않게 · 2026-12-27) */
const layered = (src: string, under?: string) => (under && under !== src ? `url(${src}), url(${under})` : `url(${src})`)

/**
 * 이미지 크롭 데이터 + 컨테이너 크기를 기반으로 정확한 CSS 스타일 계산
 * - 이미지 원본 비율 100% 유지
 * - 크롭 영역을 컨테이너에 정확히 맞춤
 */
export function useCroppedImageStyle(
  src: string | undefined,
  crop: CropData | undefined,
  containerRef: React.RefObject<HTMLDivElement | null>,
  underSrc?: string
): CroppedImageStyle | null {
  const [style, setStyle] = useState<CroppedImageStyle | null>(null)
  const prevKey = useRef('')

  const compute = useCallback(() => {
    if (!src || !containerRef.current) return

    const cw = crop?.cropWidth ?? 1
    const ch = crop?.cropHeight ?? 1
    const cx = crop?.cropX ?? 0
    const cy = crop?.cropY ?? 0
    const hasCrop = cw < 1 || ch < 1

    if (!hasCrop) {
      // 크롭 없으면 기존 scale/position 방식
      // cover 모드에서도 position 적용 — 세로가 긴 사진의 위치 조정 가능
      const s = crop?.scale || 1
      const px = crop?.positionX || 0
      const py = crop?.positionY || 0
      setStyle({
        backgroundImage: layered(src, underSrc),
        backgroundSize: s > 1 ? `${s * 100}%` : 'cover',
        backgroundPosition: `${50 - px}% ${50 - py}%`,
        backgroundRepeat: 'no-repeat',
      })
      return
    }

    const container = containerRef.current
    const containerW = container.offsetWidth
    const containerH = container.offsetHeight

    if (containerW === 0 || containerH === 0) return

    const applyStyle = (imgW: number, imgH: number) => {
      // 크롭 영역의 실제 픽셀 크기
      const cropPixelW = cw * imgW
      const cropPixelH = ch * imgH

      // 크롭 영역을 컨테이너에 맞추기 위한 스케일 (cover 방식)
      const scaleX = containerW / cropPixelW
      const scaleY = containerH / cropPixelH
      const scale = Math.max(scaleX, scaleY)

      // 렌더링된 전체 이미지 크기
      const renderedW = imgW * scale
      const renderedH = imgH * scale

      // 크롭 시작점의 렌더링 좌표
      const offsetX = cx * renderedW
      const offsetY = cy * renderedH

      // 크롭 영역이 컨테이너보다 클 때 중앙 정렬 보정
      const cropRenderedW = cw * renderedW
      const cropRenderedH = ch * renderedH
      const adjustX = (cropRenderedW - containerW) / 2
      const adjustY = (cropRenderedH - containerH) / 2

      setStyle({
        backgroundImage: layered(src, underSrc),
        backgroundSize: `${renderedW}px ${renderedH}px`,
        backgroundPosition: `-${offsetX + adjustX}px -${offsetY + adjustY}px`,
        backgroundRepeat: 'no-repeat',
      })
    }

    // 캐시 확인
    const cached = imageSizeCache.get(sizeKey(src))
    if (cached) {
      applyStyle(cached.w, cached.h)
      return
    }

    // 이미지 로드하여 자연 크기 측정 — 작은 판이 있으면 같이 받아 먼저 온 쪽 비율로 (원본을 다 받을 때까지 기다리지 않게)
    let done = false
    for (const u of underSrc && underSrc !== src ? [src, underSrc] : [src]) {
      const img = new Image()
      img.onload = () => {
        if (done || !img.naturalWidth) return
        done = true
        imageSizeCache.set(sizeKey(src), { w: img.naturalWidth, h: img.naturalHeight })
        applyStyle(img.naturalWidth, img.naturalHeight)
      }
      img.src = u
    }
  }, [src, underSrc, crop?.cropX, crop?.cropY, crop?.cropWidth, crop?.cropHeight, crop?.scale, crop?.positionX, crop?.positionY, containerRef])

  useEffect(() => {
    // 키 생성하여 불필요한 재계산 방지
    const key = `${src}-${underSrc}-${crop?.cropX}-${crop?.cropY}-${crop?.cropWidth}-${crop?.cropHeight}-${crop?.positionX}-${crop?.positionY}-${crop?.scale}`
    if (key === prevKey.current) return
    prevKey.current = key

    compute()
  }, [compute])

  // 컨테이너 리사이즈 대응
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const observer = new ResizeObserver(() => compute())
    observer.observe(container)
    return () => observer.disconnect()
  }, [compute, containerRef])

  return style
}

/**
 * SSR-safe한 순수 함수 버전 (서버 컴포넌트/초기 렌더링용)
 * backgroundSize 단일 퍼센트(비율 유지) + 중심점 기반 위치 계산
 */
export function getImageCropStyleFallback(
  img: string,
  s: CropData
): React.CSSProperties {
  const hasCrop = s.cropWidth !== undefined && s.cropHeight !== undefined && (s.cropWidth! < 1 || s.cropHeight! < 1)

  if (hasCrop) {
    const cw = s.cropWidth || 1
    const ch = s.cropHeight || 1
    const cx = s.cropX || 0
    const cy = s.cropY || 0

    // 줌: 크롭 영역의 좁은 쪽 기준 확대 (단일 값 → 비율 유지)
    const zoom = Math.max(100 / cw, 100 / ch)
    // 위치: 크롭 영역 중심점 기반 (cover 호환)
    const centerX = (cx + cw / 2) * 100
    const centerY = (cy + ch / 2) * 100

    return {
      backgroundImage: `url(${img})`,
      backgroundSize: `${zoom}%`,
      backgroundPosition: `${centerX}% ${centerY}%`,
      backgroundRepeat: 'no-repeat',
    }
  }

  const sc = s.scale || 1
  const px = s.positionX || 0
  const py = s.positionY || 0
  return {
    backgroundImage: `url(${img})`,
    backgroundSize: sc > 1 ? `${sc * 100}%` : 'cover',
    backgroundPosition: `${50 - px}% ${50 - py}%`,
  }
}
