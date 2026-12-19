'use client'

import { useEffect, useRef, useState } from 'react'
import { animate, type AnimationPlaybackControls } from 'framer-motion'

/**
 * 휴대폰 에디터 분할 뷰(위 미리보기 + 아래 편집 칸) 손잡이 — 모든 템플릿 에디터 공용
 *
 * apple = true (기본): 누르는 순간 반응 · 손가락 1:1 · 끝에서 고무줄 저항 ·
 *   놓을 때 속도를 이어받는 스프링 · 관성 · 움직이는 중에 다시 잡기
 * apple = false (?look=classic): 이전 동작 — 끌면 20~100% 안에서 높이 조절, 탭하면 CSS 전환으로 접기/펴기
 *
 * 손잡이 탭 — 편집 칸을 완전히 내렸다(미리보기 꽉 차게) 다시 탭하면 원래 높이로. 끌면 그대로 높이 조절
 * 끝 가까이(85% 넘게) 내리면 편집 칸이 완전히 내려감 — 손잡이는 맨 아래에 남아 다시 끌어 올림
 */
export function useSplitDrag(apple: boolean, initial = 45) {
  // 상단 미리보기 비율 %
  const [splitRatio, setSplitRatio] = useState(initial)
  const splitDragging = useRef(false)
  const splitStartY = useRef(0)
  const splitStartRatio = useRef(initial)
  const splitMoved = useRef(false)
  const splitBefore = useRef(initial)
  const [splitAnim, setSplitAnim] = useState(false)
  const appleRef = useRef(apple)
  useEffect(() => { appleRef.current = apple }, [apple])
  const [splitPressed, setSplitPressed] = useState(false)  // 손잡이를 누르는 순간 바로 반응
  const splitRatioRef = useRef(initial)  // 지금 화면 높이 — 바꿀 때마다 같이 적어 둠 (스프링 · 끌기가 여기서 출발)
  useEffect(() => { splitRatioRef.current = splitRatio }, [splitRatio])
  const splitAnimRef = useRef<AnimationPlaybackControls | null>(null)
  const splitHistory = useRef<{ y: number; t: number }[]>([])
  const splitCaught = useRef(false)  // 움직이던 중에 잡았는지 — 그냥 놓으면 그 자리에 둠 (접기/펴기 아님)
  // 미리보기 영역이 다 펼쳐졌을 때의 높이(px) — 애플 디자인에선 미리보기를 늘 이 크기로 두고 편집 칸이 그 위를 덮음
  // (영역 높이에 맞춰 줄이면 청첩장 아래 메뉴가 편집 칸 바로 위로 따라 올라와 '덮는' 느낌이 깨짐)
  const [canvasEl, setCanvasEl] = useState<HTMLDivElement | null>(null)
  const [fullH, setFullH] = useState<number | null>(null)
  const [above, setAbove] = useState(0)  // 미리보기 위에 있는 줄(인트로/본문 버튼 등) 높이
  useEffect(() => {
    const parent = canvasEl?.parentElement
    if (!canvasEl || !parent) return
    const measure = () => {
      setFullH(parent.clientHeight)
      const kid = [...canvasEl.children].find(e => e.matches('.ed-preview') || e.querySelector('.ed-preview')) as HTMLElement | undefined
      setAbove(kid ? kid.offsetTop : 0)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(parent)
    return () => ro.disconnect()
  }, [canvasEl])

  useEffect(() => {
    /** 스프링으로 목표 높이까지 — 지금 화면 값에서 출발, 손가락 속도(%/s)를 이어받음, 도중에 다시 잡을 수 있음 */
    const springTo = (target: number, velocity = 0, bounce = 0) => {
      splitAnimRef.current?.stop()
      splitAnimRef.current = animate(splitRatioRef.current, target, {
        type: 'spring', bounce, duration: 0.35, velocity,
        onUpdate: (v) => { splitRatioRef.current = v; setSplitRatio(v) },
      })
    }
    // 끝(20% 위 · 100% 아래)을 넘으면 딱 멈추지 않고 점점 무겁게 따라옴 (고무줄)
    const rubber = (over: number) => (over * 100 * 0.55) / (100 + 0.55 * Math.abs(over))
    const onMove = (clientY: number) => {
      if (!splitDragging.current) return
      if (Math.abs(clientY - splitStartY.current) > 6) splitMoved.current = true
      if (!splitMoved.current) return
      if (!appleRef.current) {
        const delta = ((clientY - splitStartY.current) / window.innerHeight) * 100
        setSplitRatio(Math.min(100, Math.max(20, splitStartRatio.current + delta)))
        return
      }
      const now = performance.now()
      splitHistory.current.push({ y: clientY, t: now })
      while (splitHistory.current.length > 2 && now - splitHistory.current[0].t > 100) splitHistory.current.shift()
      const raw = splitStartRatio.current + ((clientY - splitStartY.current) / window.innerHeight) * 100
      const v = raw < 20 ? 20 - rubber(20 - raw) : raw > 100 ? 100 + rubber(raw - 100) : raw
      splitRatioRef.current = v
      setSplitRatio(v)
    }
    const onEnd = () => {
      if (!splitDragging.current) return
      splitDragging.current = false
      setSplitPressed(false)
      if (!appleRef.current) {
        // 이전 동작 — 탭: 내리기 ↔ 올리기 (CSS 전환) / 끝 가까이(85% 넘게) 내리면 완전히 내려감
        if (!splitMoved.current) {
          setSplitAnim(true)
          setTimeout(() => setSplitAnim(false), 320)
          setSplitRatio(r => { if (r >= 100) return splitBefore.current; splitBefore.current = r; return 100 })
          return
        }
        setSplitRatio(r => { if (r > 85) { splitBefore.current = splitStartRatio.current >= 100 ? initial : splitStartRatio.current; return 100 } return r })
        return
      }
      if (!splitMoved.current) {
        if (splitCaught.current) return
        // 탭 — 내리기 ↔ 올리기 (튀지 않는 스프링)
        const r = splitRatioRef.current
        if (r >= 99) springTo(splitBefore.current)
        else { splitBefore.current = r; springTo(100) }
        return
      }
      // 놓는 순간의 속도(%/s) → 멈출 곳을 미리 내다보고(관성) 가까운 자리로
      const h = splitHistory.current
      const a = h[0], b = h[h.length - 1]
      // 멈췄다가 놓으면(마지막 움직임이 80ms 넘게 전) 속도 0 — 그 자리에 그대로
      const vel = a && b && b.t > a.t && performance.now() - b.t < 80 ? (((b.y - a.y) / (b.t - a.t)) * 1000 / window.innerHeight) * 100 : 0
      const cur = splitRatioRef.current
      const projected = cur + (vel / 1000) * 0.995 / (1 - 0.995)
      // 놓은 뒤에도 던진 만큼 조금 더 미끄러져 멈춤 · 끝 가까이(85% 넘게) 가면 편집 칸이 완전히 내려감
      let target = Math.min(85, Math.max(20, projected))
      if (projected > 85) { splitBefore.current = splitStartRatio.current >= 100 ? initial : splitStartRatio.current; target = 100 }
      // 휙 던졌을 때만 살짝 튕김
      springTo(target, vel, Math.abs(vel) > 60 ? 0.15 : 0)
    }
    const tm = (e: TouchEvent) => { if (!splitDragging.current) return; e.preventDefault(); onMove(e.touches[0].clientY) }
    const mm = (e: MouseEvent) => onMove(e.clientY)
    document.addEventListener('touchmove', tm, { passive: false })
    document.addEventListener('touchend', onEnd)
    document.addEventListener('touchcancel', onEnd)
    document.addEventListener('mousemove', mm)
    document.addEventListener('mouseup', onEnd)
    return () => {
      document.removeEventListener('touchmove', tm)
      document.removeEventListener('touchend', onEnd)
      document.removeEventListener('touchcancel', onEnd)
      document.removeEventListener('mousemove', mm)
      document.removeEventListener('mouseup', onEnd)
      splitAnimRef.current?.stop()
    }
  }, [initial])

  // 휴대폰에서 탭하면 터치 뒤에 마우스 신호가 한 번 더 옴 — 그걸로 다시 접히지 않게 터치 직후의 마우스는 무시
  const splitLastTouch = useRef(0)
  const startSplitDrag = (clientY: number, touch = false) => {
    if (touch) splitLastTouch.current = Date.now()
    else if (Date.now() - splitLastTouch.current < 800) return
    // 움직이는 중에 다시 잡으면 그 자리에서 멈추고 손가락을 따라옴
    splitCaught.current = !!splitAnimRef.current && splitAnimRef.current.state === 'running'
    splitAnimRef.current?.stop()
    splitDragging.current = true
    splitMoved.current = false
    splitStartY.current = clientY
    splitStartRatio.current = splitRatioRef.current
    splitHistory.current = [{ y: clientY, t: performance.now() }]
    if (appleRef.current) setSplitPressed(true)
  }

  /** 미리보기 영역 높이 — 손잡이 높이(handleH)만큼 빼서 손잡이가 화면 안에 남음 */
  const splitAreaStyle = (handleH = 20): React.CSSProperties => {
    if (apple) {
      const r = Math.min(splitRatio, 100)
      return { height: `calc(${r}% - ${(r / 100) * handleH}px)`, ...(fullH ? { ['--ed-full-h' as string]: `${fullH - handleH - above}px` } : null) }
    }
    return {
      height: splitRatio >= 100 ? `calc(100% - ${handleH}px)` : `${splitRatio}%`,
      transition: splitAnim ? 'height 0.3s cubic-bezier(0.32, 0.72, 0, 1)' : undefined,
    }
  }

  /** 미리보기 영역(ed-canvas)에 ref 로 붙임 — 다 펼친 높이를 재는 데 씀 */
  const canvasRef = setCanvasEl
  return { splitRatio, setSplitRatio, splitAnim, splitPressed, startSplitDrag, splitAreaStyle, canvasRef }
}
