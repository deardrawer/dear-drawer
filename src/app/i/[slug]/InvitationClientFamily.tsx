'use client'
import GuestbookOwnActions, { GuestbookPasswordField } from '@/components/invitation/GuestbookOwnActions'
import { saveKeyFromResponse } from '@/lib/guestbookKeys'

import { preloadOpeningImage, usePrefetchAfter, useVisible } from '@/lib/imageLoading'
import { FIXED_TEXT_WIDTH_CSS, useFrameWidthVar } from '@/lib/fixedTextWidth'
import { useState, useEffect, useLayoutEffect, useRef, useCallback, createContext, useContext } from 'react'
import { createPortal } from 'react-dom'
import GuestFloatingButton from '@/components/invitation/GuestFloatingButton'
import { YouTubeLite } from '@/components/invitation/YouTubeLite'
import ProfileImageSlider from '@/components/editor/ProfileImageSlider'
import { WatermarkOverlay } from '@/components/ui/WatermarkOverlay'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import type { Invitation } from '@/types/invitation'
import type { InvitationContent } from '@/store/editorStore'
import IntroAnimation from '@/components/invitation/IntroAnimation'
import InteractiveIntro, { hasInteractiveRenderer } from '@/components/invitation/intros/InteractiveIntro'
import { buildIntroData } from '@/components/invitation/intros/shared'
import { IntroSettings, getDefaultIntroSettings, isInteractiveIntro } from '@/lib/introPresets'
import { parseHighlight } from '@/lib/textUtils'
import CroppedImageDiv from '@/components/ui/CroppedImageDiv'
import ZoomableImage from '@/components/invitation/ZoomableImage'
import DdayPopupOverlay from '@/components/dday/DdayPopupOverlay'
import { resolveKoreanFontFamily } from '@/app/editor/the-simple/fontOptions'
import { normalizeDdayPopup } from '@/lib/ddayPopupNormalize'
import { readableOn, isDarkColor } from '@/lib/colorUtils'
import { textureLayers, texBg, type BgTextureLayers } from '@/lib/bgTexture'
import WaveLayers from '@/components/invitation/WaveLayers'
import '@/components/dday/dday-popup.css'
import { parseDateOnly } from '@/lib/dateOnly'

// Music Toggle Component
function MusicToggle({
  audioRef,
  isVisible,
  shouldAutoPlay,
  showNotification,
  notificationText,
}: {
  audioRef: React.RefObject<HTMLAudioElement | null>
  isVisible: boolean
  shouldAutoPlay: boolean
  showNotification?: boolean
  notificationText?: string
}) {
  const [isPlaying, setIsPlaying] = useState(false)
  const hasAutoPlayed = useRef(false)
  const [notifVisible, setNotifVisible] = useState(false)
  const notifDismissed = useRef(false)

  useEffect(() => {
    if (showNotification && isVisible && !isPlaying && !notifDismissed.current) {
      const t = setTimeout(() => setNotifVisible(true), 1000)
      return () => clearTimeout(t)
    }
  }, [showNotification, isVisible, isPlaying])

  useEffect(() => {
    if (notifVisible) {
      const t = setTimeout(() => { setNotifVisible(false); notifDismissed.current = true }, 4000)
      return () => clearTimeout(t)
    }
  }, [notifVisible])

  useEffect(() => {
    if (isPlaying && notifVisible) { setNotifVisible(false); notifDismissed.current = true }
  }, [isPlaying, notifVisible])

  useEffect(() => {
    if (shouldAutoPlay && !hasAutoPlayed.current && audioRef.current) {
      hasAutoPlayed.current = true
      const savedPreference = localStorage.getItem('musicEnabled')
      if (savedPreference === 'false') return
      setTimeout(() => {
        audioRef.current?.play()
          .then(() => setIsPlaying(true))
          .catch((e) => console.log('Auto-play failed:', e))
      }, 100)
    }
  }, [shouldAutoPlay, audioRef])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const handlePlay = () => setIsPlaying(true)
    const handlePause = () => setIsPlaying(false)
    audio.addEventListener('play', handlePlay)
    audio.addEventListener('pause', handlePause)
    return () => {
      audio.removeEventListener('play', handlePlay)
      audio.removeEventListener('pause', handlePause)
    }
  }, [audioRef])

  const toggleMusic = () => {
    if (!audioRef.current) return
    if (audioRef.current.paused) {
      audioRef.current.play()
        .then(() => { setIsPlaying(true); localStorage.setItem('musicEnabled', 'true') })
        .catch(console.error)
    } else {
      audioRef.current.pause()
      setIsPlaying(false)
      localStorage.setItem('musicEnabled', 'false')
    }
  }

  if (!isVisible) return null

  return (
    <div className="absolute top-4 right-4 z-50">
      {notifVisible && !isPlaying && (
        <div className="absolute right-12 top-1 whitespace-nowrap rounded-full shadow-lg"
          style={{ animation: 'fadeInUp 0.3s ease-out', background: 'rgba(255,255,255,0.97)', padding: '8px 16px', backdropFilter: 'blur(8px)', border: '1px solid rgba(0,0,0,0.08)' }}>
          <span style={{ fontSize: '12px', color: '#555', letterSpacing: '0.02em' }}>🎵 {notificationText || '배경음악이 준비되어 있어요'}</span>
        </div>
      )}
      {showNotification && !isPlaying && !notifDismissed.current && (
        <span className="absolute inset-0 rounded-full animate-ping" style={{ background: 'rgba(0,0,0,0.1)' }} />
      )}
      <button
        onClick={toggleMusic}
        className="relative w-10 h-10 rounded-full flex items-center justify-center transition-all hover:scale-110 active:scale-95"
        style={{ background: 'rgba(255,255,255,0.9)', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}
        aria-label={isPlaying ? '음악 끄기' : '음악 켜기'}
      >
        {isPlaying ? (
          <svg className="w-5 h-5 text-gray-700" viewBox="0 0 24 24" fill="currentColor">
            <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
          </svg>
        ) : (
          <svg className="w-5 h-5 text-gray-400" viewBox="0 0 24 24" fill="currentColor">
            <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/>
          </svg>
        )}
      </button>
    </div>
  )
}

// 국화 아이콘 (고인 표시 - 꽃 스타일)
const ChrysanthemumIcon = () => (
  <img
    src="/icons/chrysanthemum.svg"
    alt="고인"
    className="inline w-3 h-3 mr-0.5 opacity-70 align-middle"
    style={{ verticalAlign: 'middle', marginTop: '-2px' }}
  />
);

// 한자 故 표시 (고인 표시 - 한자 스타일)
const HanjaDeceasedIcon = () => (
  <span className="inline-block mr-0.5 opacity-70" style={{ fontSize: 'inherit' }}>故</span>
);

// 부모님 이름 표시 (고인 시 선택된 스타일로 표시)
const ParentName = ({ name, deceased, displayStyle = 'flower' }: { name: string; deceased?: boolean; displayStyle?: 'hanja' | 'flower' }) => (
  <span>
    {deceased && (displayStyle === 'hanja' ? <HanjaDeceasedIcon /> : <ChrysanthemumIcon />)}
    {name}
  </span>
);

// Global CSS Animations - matching original template
const globalStyles = `
  /* Typography System - 3 Tiers */
  .typo-title {
    font-size: 18px;
    letter-spacing: 0.5px;
    line-height: 1.4;
    font-weight: 300;
  }

  .typo-body {
    font-size: 13px;
    letter-spacing: -0.3px;
    line-height: 1.6;
    font-weight: 300;
  }

  .typo-caption {
    font-size: 10px;
    letter-spacing: 1px;
    line-height: 1.5;
    font-weight: 300;
  }

  @keyframes fadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }
  @keyframes fadeInUp {
    from { opacity: 0; transform: translateY(30px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes scrollDown {
    0%, 100% { transform: translateY(0); opacity: 1; }
    50% { transform: translateY(6px); opacity: 0.5; }
  }

  @keyframes scrollDotMove {
    0%, 100% {
      opacity: 0;
      transform: translateY(-28px);
    }
    20% {
      opacity: 1;
    }
    50% {
      opacity: 1;
      transform: translateY(0);
    }
    70% {
      opacity: 1;
      transform: translateY(-14px);
    }
    90% {
      opacity: 0;
      transform: translateY(0);
    }
  }

  /* Divider Line Expand Animation */
  @keyframes expandFromRight {
    from { transform: scaleX(0); }
    to { transform: scaleX(1); }
  }

  @keyframes expandFromLeft {
    from { transform: scaleX(0); }
    to { transform: scaleX(1); }
  }

  .divider-bar-left {
    transform-origin: right center;
    animation: expandFromRight 1.8s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards;
  }

  .divider-bar-right {
    transform-origin: left center;
    animation: expandFromLeft 1.8s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards;
    animation-delay: 0.1s;
    transform: scaleX(0);
  }

  /* Cinematic Intro Animations */
  .cinematic-bg {
    opacity: 0;
    transform: scale(1.1);
    transition: opacity 2.5s cubic-bezier(0.25, 0.46, 0.45, 0.94),
                transform 5s cubic-bezier(0.25, 0.46, 0.45, 0.94);
  }
  .cinematic-bg.active {
    opacity: 1;
    transform: scale(1);
  }

  .cinematic-content {
    opacity: 0;
    transform: translateY(10px);
    transition: opacity 1.5s cubic-bezier(0.25, 0.46, 0.45, 0.94),
                transform 1.5s cubic-bezier(0.25, 0.46, 0.45, 0.94);
  }
  .cinematic-content.show {
    opacity: 1;
    transform: translateY(0);
  }

  .cinematic-line {
    width: 0;
    height: 1px;
    background: rgba(255, 255, 255, 0.5);
    transition: width 1.2s cubic-bezier(0.25, 0.46, 0.45, 0.94);
  }
  .cinematic-content.show .cinematic-line {
    width: 50px;
  }

  .cinematic-text {
    opacity: 0;
    letter-spacing: 6px;
    transition: opacity 1.2s cubic-bezier(0.25, 0.46, 0.45, 0.94) 0.15s,
                letter-spacing 2s cubic-bezier(0.25, 0.46, 0.45, 0.94) 0.15s;
  }
  .cinematic-content.show .cinematic-text {
    opacity: 1;
    letter-spacing: 3px;
  }

  .cinematic-subtext {
    opacity: 0;
    transition: opacity 1.2s cubic-bezier(0.25, 0.46, 0.45, 0.94) 0.4s;
  }
  .cinematic-content.show .cinematic-subtext {
    opacity: 1;
  }

  /* Divider Section - matching original template */
  .divider-section {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    text-align: center;
    padding: 80px 28px;
  }

  .divider-section.chapter-break {
    min-height: 50vh;
    padding: 48px 28px;
  }

  .divider-line {
    width: 1px;
    height: 40px;
    margin: 24px 0;
    transform: scaleY(0);
    transition: transform 1.5s cubic-bezier(0.25, 0.46, 0.45, 0.94);
  }

  .divider-line.top {
    transform-origin: bottom center;
  }

  .divider-line.bottom {
    transform-origin: top center;
    transition-delay: 1.5s;
  }

  .divider-section.in-view .divider-line {
    transform: scaleY(1);
  }

  /* Divider Text Animation - Center Expand */
  .divider-text-mask {
    position: relative;
    display: block;
    text-align: center;
    padding: 10px 0;
  }

  .divider-text-mask .text-line {
    display: block;
    opacity: 0;
    letter-spacing: -2px;
    transform: scaleX(0.8);
    transition: opacity 2s cubic-bezier(0.25, 0.46, 0.45, 0.94),
                letter-spacing 2.5s cubic-bezier(0.25, 0.46, 0.45, 0.94),
                transform 2s cubic-bezier(0.25, 0.46, 0.45, 0.94);
  }

  .divider-text-mask .text-line:nth-child(2) {
    transition-delay: 0.5s;
  }

  .divider-section.in-view .divider-text-mask .text-line {
    opacity: 1;
    letter-spacing: 3px;
    transform: scaleX(1);
  }

  .divider-section.in-view .divider-text-mask .text-line:nth-child(2) {
    transition-delay: 0.6s;
  }

  /* Story Section Animations */
  .story-section {
    opacity: 0;
    transform: translateY(40px);
    transition: opacity 1.2s ease, transform 1.2s ease;
  }

  .story-section.in-view {
    opacity: 1;
    transform: translateY(0);
  }

  .story-date {
    opacity: 0;
    transform: translateY(20px);
    transition: opacity 1.2s ease 0.3s, transform 1.2s ease 0.3s;
  }

  .story-section.in-view .story-date {
    opacity: 1;
    transform: translateY(0);
  }

  .story-title {
    opacity: 0;
    transform: translateY(20px);
    transition: opacity 1.2s ease 0.6s, transform 1.2s ease 0.6s;
  }

  .story-section.in-view .story-title {
    opacity: 1;
    transform: translateY(0);
  }

  .story-desc {
    opacity: 0;
    transform: translateY(20px);
    transition: opacity 1.2s ease 0.9s, transform 1.2s ease 0.9s;
  }

  .story-section.in-view .story-desc {
    opacity: 1;
    transform: translateY(0);
  }

  .story-photos {
    opacity: 0;
    transform: translateY(20px);
    transition: opacity 1.2s ease 1.2s, transform 1.2s ease 1.2s;
  }

  .story-section.in-view .story-photos {
    opacity: 1;
    transform: translateY(0);
  }

  /* Invitation Section Animations - matching original template */
  .invitation-section {
    opacity: 0;
  }

  .invitation-section.in-view {
    opacity: 1;
  }

  .invitation-title {
    opacity: 0;
    transform: translateY(20px);
  }

  .invitation-section.in-view .invitation-title {
    animation: fadeInUp 1s ease forwards;
  }

  .quote-section {
    opacity: 0;
    transform: translateY(20px);
  }

  .invitation-section.in-view .quote-section {
    animation: fadeInUp 1s ease forwards;
    animation-delay: 0.4s;
  }

  .greeting-section {
    opacity: 0;
    transform: translateY(20px);
  }

  .invitation-section.in-view .greeting-section {
    animation: fadeInUp 1s ease forwards;
    animation-delay: 0.8s;
  }

  .parents-section {
    opacity: 0;
    transform: translateY(20px);
  }

  .invitation-section.in-view .parents-section {
    animation: fadeInUp 1s ease forwards;
    animation-delay: 1.2s;
  }

  .wedding-info-card {
    opacity: 0;
    transform: translateY(20px);
  }

  .invitation-section.in-view .wedding-info-card {
    animation: fadeInUp 1s ease forwards;
    animation-delay: 1.6s;
  }

  .next-story-section {
    opacity: 0;
    transform: translateY(20px);
  }

  .invitation-section.in-view .next-story-section {
    animation: fadeInUp 1s ease forwards;
    animation-delay: 2s;
  }

  /* Wave Animation */
  @keyframes waveBack {
    0%, 100% { transform: translateX(0); }
    50% { transform: translateX(-3%); }
  }

  @keyframes waveMid {
    0%, 100% { transform: translateX(0); }
    50% { transform: translateX(2%); }
  }

  @keyframes waveFront {
    0%, 100% { transform: translateX(0); }
    50% { transform: translateX(-2%); }
  }

  /* Profile Label Underline Animation */
  .profile-label-animated {
    position: relative;
    display: inline-block;
  }

  .profile-label-animated::after {
    content: '';
    position: absolute;
    bottom: -4px;
    left: 50%;
    width: 0;
    height: 1px;
    background: currentColor;
    opacity: 0.4;
    transition: width 4s ease-out, left 4s ease-out;
  }

  .profile-label-animated.revealed::after {
    width: 100%;
    left: 0;
  }

  /* Gallery Lightbox */
  .gallery-lightbox {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.95);
    z-index: 9999;
    opacity: 0;
    visibility: hidden;
    transition: opacity 0.3s ease, visibility 0.3s ease;
  }

  .gallery-lightbox.active {
    opacity: 1;
    visibility: visible;
  }

  .gallery-lightbox-container {
    position: relative;
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }

  .gallery-lightbox-slides {
    display: flex;
    width: 100%;
    transition: transform 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94);
  }

  .gallery-lightbox-slide {
    min-width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
  }

  .gallery-lightbox-slide .zoomable-box {
    width: 100%;
    height: 80vh;
    border-radius: 8px;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
  }

  .gallery-lightbox-slide img {
    max-width: 100%;
    max-height: 80vh;
    object-fit: contain;
    border-radius: 8px;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
    pointer-events: none;
    -webkit-touch-callout: none;
    user-select: none;
    -webkit-user-select: none;
  }

  .gallery-lightbox-close {
    position: absolute;
    top: 20px;
    right: 20px;
    width: 44px;
    height: 44px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: transparent;
    border: none;
    color: rgba(255, 255, 255, 0.7);
    cursor: pointer;
    z-index: 10;
    transition: color 0.2s ease;
  }

  .gallery-lightbox-close:hover {
    color: #fff;
  }

  .gallery-lightbox-nav {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    width: 44px;
    height: 44px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: transparent;
    border: none;
    color: rgba(255, 255, 255, 0.7);
    cursor: pointer;
    z-index: 10;
    transition: color 0.2s ease;
  }

  .gallery-lightbox-nav:hover {
    color: #fff;
  }

  .gallery-lightbox-nav.prev {
    left: 16px;
  }

  .gallery-lightbox-nav.next {
    right: 16px;
  }

  .gallery-lightbox-counter {
    position: absolute;
    bottom: 24px;
    left: 50%;
    transform: translateX(-50%);
    color: rgba(255, 255, 255, 0.85);
    font-size: 14px;
    letter-spacing: 2px;
  }

  body.lightbox-open {
    overflow: hidden;
  }

  /* Anniversary Counter Sequential Animation */
  .anniversary-counter {
    opacity: 1;
  }

  .anniversary-counter .counter-item {
    opacity: 0;
    transform: translateY(20px);
    transition: opacity 0.8s ease, transform 0.8s ease;
  }

  .anniversary-counter.in-view .counter-item:nth-child(1) {
    opacity: 1;
    transform: translateY(0);
    transition-delay: 0s;
  }

  .anniversary-counter.in-view .counter-item:nth-child(2) {
    opacity: 1;
    transform: translateY(0);
    transition-delay: 0.3s;
  }

  .anniversary-counter.in-view .counter-item:nth-child(3) {
    opacity: 1;
    transform: translateY(0);
    transition-delay: 0.6s;
  }

  .anniversary-counter .counter-divider {
    transform: scaleY(0);
    transform-origin: top center;
    transition: transform 0.8s cubic-bezier(0.25, 0.46, 0.45, 0.94);
    transition-delay: 0s;
  }

  .anniversary-counter.in-view .counter-divider {
    transform: scaleY(1);
    transition-delay: 1.1s;
  }

  .anniversary-counter .counter-text {
    opacity: 0;
    transform: translateY(15px);
    transition: opacity 1s ease, transform 1s ease;
    transition-delay: 0s;
  }

  .anniversary-counter.in-view .counter-text {
    opacity: 1;
    transform: translateY(0);
    transition-delay: 1.6s;
  }

  /* Guestbook Modal */
  .guestbook-modal {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(250, 250, 250, 0.55);
    backdrop-filter: blur(2px);
    -webkit-backdrop-filter: blur(2px);
    z-index: 9999;
    display: flex;
    align-items: center;
    justify-content: center;
    opacity: 0;
    visibility: hidden;
    transition: opacity 0.3s ease, visibility 0.3s ease;
  }

  .guestbook-modal.active {
    opacity: 1;
    visibility: visible;
  }

  .guestbook-modal-close {
    position: absolute;
    top: 20px;
    right: 20px;
    width: 40px;
    height: 40px;
    background: #fff;
    border: none;
    border-radius: 50%;
    box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 18px;
    color: #999;
    transition: transform 0.2s;
    z-index: 10;
  }

  .guestbook-modal-close:hover {
    transform: scale(1.1);
  }

  .guestbook-stack {
    position: relative;
    width: 280px;
    height: 360px;
    perspective: 1000px;
  }

  .guestbook-stack-card {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    min-height: 200px;
    padding: 32px 28px;
    background: #fff;
    border-radius: 20px;
    box-shadow: 0 8px 32px rgba(0,0,0,0.12);
    text-align: center;
    transition: transform 0.4s ease, opacity 0.4s ease;
    touch-action: manipulation;
    cursor: grab;
    -webkit-user-select: none;
    user-select: none;
  }

  .guestbook-stack-card:active {
    cursor: grabbing;
  }

  .guestbook-stack-card:nth-child(2) {
    transform: translateY(20px) scale(0.95);
    opacity: 0.7;
    z-index: -1;
  }

  .guestbook-stack-card:nth-child(3) {
    transform: translateY(40px) scale(0.9);
    opacity: 0.4;
    z-index: -2;
  }

  .guestbook-stack-card:nth-child(n+4) {
    transform: translateY(50px) scale(0.85);
    opacity: 0;
    z-index: -3;
  }

  .guestbook-stack-card.swiping {
    transition: none;
  }

  .guestbook-stack-card.swipe-up {
    transform: translateY(-150%) rotate(-5deg);
    opacity: 0;
    transition: transform 0.3s ease, opacity 0.3s ease;
  }

  .guestbook-stack-card.swipe-down {
    transform: translateY(150%) rotate(5deg);
    opacity: 0;
    transition: transform 0.3s ease, opacity 0.3s ease;
  }

  .guestbook-swipe-hint {
    position: absolute;
    bottom: -50px;
    left: 50%;
    transform: translateX(-50%);
    font-size: 11px;
    color: #aaa;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }

  .guestbook-swipe-hint::before {
    content: '↑';
    font-size: 16px;
    animation: swipeHintBounce 1.5s ease-in-out infinite;
  }

  @keyframes swipeHintBounce {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-5px); }
  }

  @keyframes family-highlightDraw {
    from { background-size: 0% 40%; }
    to { background-size: 100% 40%; }
  }

  body.guestbook-modal-open {
    overflow: hidden;
  }

  body.guestbook-modal-open .mobile-frame-fixed-ui {
    visibility: hidden;
    pointer-events: none;
  }

  /* Desktop Mobile Frame Wrapper - No phone frame, clean display */
  @media (min-width: 768px) {
    .desktop-frame-wrapper {
      min-height: 100vh;
      background: #f5f5f5;
      display: flex;
      justify-content: center;
      align-items: flex-start;
      padding: 0;
    }

    .mobile-frame {
      position: relative;
      width: 430px;
      min-height: 100vh;
      background: #fff;
      box-shadow: 0 0 40px rgba(0,0,0,0.1);
    }

    .mobile-frame-screen {
      width: 100%;
      height: 100%;
      background: #fff;
      overflow: hidden;
      position: relative;
    }

    .mobile-frame-content {
      width: 100%;
      min-height: 100vh;
      overflow-y: auto;
      overflow-x: hidden;
      -webkit-overflow-scrolling: touch;
      position: relative;
      transform: translateZ(0);
      word-break: keep-all;
      overflow-wrap: anywhere;
    }

    .mobile-frame-content::-webkit-scrollbar {
      display: none;
    }

    .mobile-frame-content {
      -ms-overflow-style: none;
      scrollbar-width: none;
    }

    /* Fixed UI container - positioned relative to mobile-frame-screen */
    .mobile-frame-fixed-ui {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      pointer-events: none;
      z-index: 40;
    }

    .mobile-frame-fixed-ui > * {
      pointer-events: auto;
    }

    /* Override fixed positioning for elements inside fixed-ui container */
    .mobile-frame-fixed-ui .fixed {
      position: absolute !important;
    }

    /* Ensure inset-0 works correctly for overlays */
    .mobile-frame-fixed-ui .inset-0 {
      top: 0 !important;
      right: 0 !important;
      bottom: 0 !important;
      left: 0 !important;
    }

    /* Fix bottom sheet positioning */
    .mobile-frame-fixed-ui .bottom-0 {
      bottom: 0 !important;
    }

    .mobile-frame-fixed-ui .left-0 {
      left: 0 !important;
    }

    .mobile-frame-fixed-ui .right-0 {
      right: 0 !important;
    }

    /* Fix modal centering */
    .mobile-frame-fixed-ui .inset-x-4 {
      left: 1rem !important;
      right: 1rem !important;
    }

    .mobile-frame-fixed-ui .top-1\/2 {
      top: 50% !important;
    }

    .mobile-frame-fixed-ui .-translate-y-1\/2 {
      transform: translateY(-50%) !important;
    }
  }

  @media (max-width: 767px) {
    .desktop-frame-wrapper {
      display: contents;
    }

    .mobile-frame {
      display: contents;
    }

    .mobile-frame-screen {
      display: contents;
    }

    .mobile-frame-content {
      display: contents;
    }

    .mobile-frame-fixed-ui {
      display: contents;
    }
  }

  /* 하단 네비바 클리어런스 스페이서: 데스크톱은 프레임 스크롤러에 JS 패딩이 걸리므로 0,
     모바일(≤767px)은 body가 스크롤되고 .mobile-frame-content가 display:contents라 여기서 여백 확보 */
  .bottom-nav-spacer { height: 0; }
  @media (max-width: 767px) {
    .bottom-nav-spacer { height: calc(28px + env(safe-area-inset-bottom)); }
  }

  /* Okticon Font for Romantic Style */
  @font-face {
    font-family: 'Okticon';
    src: url('https://cdn.jsdelivr.net/gh/projectnoonnu/2408@1.0/Ownglyph_okticon-Bd.woff2') format('woff2');
    font-weight: 700;
    font-display: swap;
  }

  /* 로맨틱 폰트 크기 보정 */
  .font-romantic .text-\[11px\] { font-size: 12px !important; }
  .font-romantic .text-\[13px\] { font-size: 14px !important; }
  .font-romantic .text-xs { font-size: 13px !important; }
  .font-romantic .text-sm { font-size: 15px !important; }

  /* Full Height Divider Section (FAMILY Template) */
  @font-face {
    font-family: 'StrongComfort';
    src: url('https://cdn.jsdelivr.net/gh/projectnoonnu/naverfont_07@1.0/Kanginhan.woff') format('woff');
    font-weight: normal;
    font-display: swap;
  }

  .full-height-divider {
    position: relative;
    min-height: 100vh;
    width: 100%;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    text-align: center;
    overflow: hidden;
  }

  .full-height-divider-bg {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    z-index: 0;
    /* 이미지 크롭은 CroppedImageDiv 컴포넌트로 제어 */
  }

  .full-height-divider-overlay {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: linear-gradient(
      to bottom,
      rgba(0, 0, 0, 0.3) 0%,
      rgba(0, 0, 0, 0.5) 50%,
      rgba(0, 0, 0, 0.4) 100%
    );
    z-index: 1;
  }

  .full-height-divider-content {
    position: relative;
    z-index: 2;
    padding: 60px 28px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 24px;
  }

  .full-height-divider-english {
    font-family: 'Cormorant Garamond', 'Times New Roman', serif;
    font-size: 14px;
    font-weight: 300;
    color: rgba(255, 255, 255, 0.75);
    letter-spacing: 2px;
    text-align: center;
    width: 100%;
    word-break: keep-all;
    overflow-wrap: break-word;
  }

  .full-height-divider-korean {
    font-family: 'StrongComfort', cursive;
    font-size: 26px;
    font-weight: normal;
    color: #ffffff;
    line-height: 1.7;
    letter-spacing: -0.5px;
    text-shadow: 0 2px 20px rgba(0, 0, 0, 0.5);
  }

  .full-height-divider-quote {
    position: relative;
  }

  /* Line Expand Divider */
  .line-expand-divider {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 50px 24px;
    background: #ffffff;
  }

  .line-expand-wrapper {
    position: relative;
    width: 100%;
    max-width: 200px;
    height: 1px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .line-expand-center {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: rgba(212, 165, 165, 0.6);
  }

  .line-expand-left,
  .line-expand-right {
    position: absolute;
    top: 50%;
    height: 1px;
    background: rgba(212, 165, 165, 0.4);
    transform: translateY(-50%);
  }

  .line-expand-left {
    --direction: left;
    right: 50%;
    margin-right: 6px;
  }

  .line-expand-right {
    --direction: right;
    left: 50%;
    margin-left: 6px;
  }

  /* Signature Animation */
  .signature-text {
    display: inline-block;
    background: linear-gradient(90deg, currentColor 50%, transparent 50%);
    background-size: 200% 100%;
    background-position: 100% 0;
    -webkit-background-clip: text;
    background-clip: text;
    -webkit-text-fill-color: transparent;
  }

  .signature-text.revealed {
    animation: signatureReveal 1.5s ease-out 2.8s forwards;
  }

  @keyframes signatureReveal {
    0% {
      background-position: 100% 0;
    }
    100% {
      background-position: 0% 0;
    }
  }

  /* 핀치 줌 비활성화 - 스크롤은 허용 */
  html, body {
    touch-action: pan-y;
    -webkit-touch-callout: none;
  }

  * {
    -webkit-tap-highlight-color: transparent;
  }

`

// Scroll Animation Hook
function useScrollAnimation() {
  const ref = useRef<HTMLDivElement>(null)
  const [isVisible, setIsVisible] = useState(false)
  const [isMounted, setIsMounted] = useState(false)

  useEffect(() => {
    // 마운트 후 약간의 지연을 두어 초기 스타일이 적용된 후 애니메이션 시작
    const mountTimer = setTimeout(() => setIsMounted(true), 50)
    return () => clearTimeout(mountTimer)
  }, [])

  useEffect(() => {
    if (!isMounted) return

    let done = false
    const REVEAL_RATIO = 0.50
    const isInView = () => {
      const el = ref.current
      if (!el) return false
      const rect = el.getBoundingClientRect()
      const viewH = window.innerHeight || document.documentElement.clientHeight
      if (rect.bottom <= 40) return false
      const enough = rect.top < viewH * REVEAL_RATIO
      const fullyIn = rect.bottom <= viewH && rect.top < viewH
      return enough || fullyIn
    }
    const reveal = () => {
      if (done) return
      done = true
      setIsVisible(true)
      observer.disconnect()
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onScroll)
    }
    const onScroll = () => { if (isInView()) reveal() }

    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) reveal() },
      { threshold: 0.1, rootMargin: '0px 0px -50% 0px' }
    )

    if (ref.current) {
      observer.observe(ref.current)
      // Fallback: 스크롤 컨테이너 안에서 IntersectionObserver�� viewport root로
      // 제대로 감지하지 못하는 경우를 대비한 수동 체크
      window.addEventListener('scroll', onScroll, true)
      window.addEventListener('resize', onScroll)
      // 마운트 시 이미 충분히 보이는 섹션은 즉시 표시
      if (isInView()) reveal()
    }
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onScroll)
    }
  }, [isMounted])

  return { ref, isVisible }
}

// Section Highlight Context - for dimming inactive sections
const SectionHighlightContext = createContext<{
  activeSection: string
  registerSection: (id: string, ratio: number) => void
}>({
  activeSection: '',
  registerSection: () => {},
})

function useSectionHighlight(sectionId: string) {
  const ref = useRef<HTMLDivElement>(null)
  const { activeSection, registerSection } = useContext(SectionHighlightContext)
  const [hasAppeared, setHasAppeared] = useState(false)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasAppeared) {
          setHasAppeared(true)
        }
        registerSection(sectionId, entry.intersectionRatio)
      },
      {
        threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
        rootMargin: '-10% 0px -10% 0px'
      }
    )

    if (ref.current) observer.observe(ref.current)
    return () => observer.disconnect()
  }, [sectionId, registerSection, hasAppeared])

  const isActive = activeSection === sectionId

  return { ref, isActive, hasAppeared }
}

// Animated Section Component
function AnimatedSection({ children, className, style, delay = 0 }: {
  children: React.ReactNode
  className?: string
  style?: React.CSSProperties
  delay?: number
}) {
  const { ref, isVisible } = useScrollAnimation()
  return (
    <div
      ref={ref}
      className={className}
      style={{
        ...style,
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translateY(0)' : 'translateY(30px)',
        filter: isVisible ? 'blur(0px)' : 'blur(6px)',
        transition: `opacity 0.9s cubic-bezier(0.22, 1, 0.36, 1) ${delay}s, transform 0.9s cubic-bezier(0.22, 1, 0.36, 1) ${delay}s, filter 0.9s cubic-bezier(0.22, 1, 0.36, 1) ${delay}s`,
      }}
    >
      {children}
    </div>
  )
}

// Slide Gallery Section - full-width 4:5 slideshow with auto-fade transition (TheSimple V2 adapted)
function SlideGallerySection({ invitation, themeColors, onOpenLightbox }: {
  invitation: any
  themeColors: ColorConfig
  onOpenLightbox?: (index: number) => void
}) {
  const { ref, isVisible } = useScrollAnimation()
  const images: string[] = invitation.gallery?.images || []
  const total = images.length
  const [activeIdx, setActiveIdx] = useState(0)
  const intervalRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined)
  // 화면에 보이는 동안만 자동 전환 — 갤러리에 도착하면 첫 사진부터
  const autoVisible = useVisible(ref, total > 1, 0.25)

  const resetTimer = useCallback(() => {
    clearInterval(intervalRef.current)
    if (total > 1) {
      intervalRef.current = setInterval(() => {
        setActiveIdx(p => (p + 1) % total)
      }, 3500)
    }
  }, [total])

  useEffect(() => {
    if (autoVisible) resetTimer()
    else clearInterval(intervalRef.current)
    return () => clearInterval(intervalRef.current)
  }, [resetTimer, autoVisible])

  useEffect(() => {
    if (total > 0 && activeIdx >= total) setActiveIdx(0)
  }, [total, activeIdx])

  if (total === 0) return null

  const goPrev = () => { setActiveIdx(p => (p - 1 + total) % total); resetTimer() }
  const goNext = () => { setActiveIdx(p => (p + 1) % total); resetTimer() }

  return (
    <div
      ref={ref}
      className="px-5 py-10"
      style={{
        ...texBg(themeColors.texture, themeColors.cardBg),
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
        transition: 'opacity 0.9s cubic-bezier(0.22, 1, 0.36, 1), transform 0.9s cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      <div style={{ position: 'relative' }}>
        <div
          className="rounded overflow-hidden cursor-pointer"
          style={{ position: 'relative', aspectRatio: '4 / 5', background: '#eee' }}
          onClick={() => onOpenLightbox?.(activeIdx)}
        >
          {images.map((img, i) => {
            const imgSettings = invitation.gallery?.imageSettings?.[i] || { scale: 1, positionX: 0, positionY: 0 }
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  inset: 0,
                  opacity: i === activeIdx ? 1 : 0,
                  transition: 'opacity 0.8s ease',
                }}
              >
                <CroppedImageDiv src={img} crop={imgSettings} className="w-full h-full" />
              </div>
            )
          })}
        </div>
        {total > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="이전 사진"
              style={{
                // 동그라미 배경 없이 화살표만 — 흰 화살표 + 옅은 그림자로 밝은·어두운 사진 모두에서 보이게
                position: 'absolute', left: 6, top: '50%', transform: 'translateY(-50%)',
                width: 32, height: 44,
                background: 'transparent', border: 'none',
                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 30, lineHeight: 1, color: '#fff', textShadow: '0 1px 4px rgba(0,0,0,.45)', zIndex: 2,
              }}
            >
              ‹
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="다음 사진"
              style={{
                // 동그라미 배경 없이 화살표만 — 흰 화살표 + 옅은 그림자로 밝은·어두운 사진 모두에서 보이게
                position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)',
                width: 32, height: 44,
                background: 'transparent', border: 'none',
                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 30, lineHeight: 1, color: '#fff', textShadow: '0 1px 4px rgba(0,0,0,.45)', zIndex: 2,
              }}
            >
              ›
            </button>
          </>
        )}
      </div>
      {total > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 12 }}>
          {images.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => { setActiveIdx(i); resetTimer() }}
              aria-label={`${i + 1}번째 사진 보기`}
              style={{
                width: 6, height: 6, borderRadius: '50%', padding: 0, border: 'none',
                background: i === activeIdx ? themeColors.text : '#d4d4d4',
                transition: 'background 0.3s', cursor: 'pointer',
              }}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// Feature Gallery Section - main feature photo with auto-fade + thumbnail row (TheSimple V1 adapted)
function FeatureGallerySection({ invitation, themeColors, onOpenLightbox }: {
  invitation: any
  themeColors: ColorConfig
  onOpenLightbox?: (index: number) => void
}) {
  const { ref, isVisible } = useScrollAnimation()
  const images: string[] = invitation.gallery?.images || []
  const total = images.length
  const [activeIdx, setActiveIdx] = useState(0)
  const intervalRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined)
  // 화면에 보이는 동안만 자동 전환 — 갤러리에 도착하면 첫 사진부터
  const autoVisible = useVisible(ref, total > 1, 0.25)

  const resetTimer = useCallback(() => {
    clearInterval(intervalRef.current)
    if (total > 1) {
      intervalRef.current = setInterval(() => {
        setActiveIdx(p => (p + 1) % total)
      }, 3500)
    }
  }, [total])

  useEffect(() => {
    if (autoVisible) resetTimer()
    else clearInterval(intervalRef.current)
    return () => clearInterval(intervalRef.current)
  }, [resetTimer, autoVisible])

  useEffect(() => {
    if (total > 0 && activeIdx >= total) setActiveIdx(0)
  }, [total, activeIdx])

  if (total === 0) return null

  // Thumbnail row: next images after current, wrapping around
  const thumbIndices: number[] = []
  for (let t = 1; t <= Math.min(total - 1, 4); t++) {
    thumbIndices.push((activeIdx + t) % total)
  }

  return (
    <div
      ref={ref}
      className="px-5 py-10"
      style={{
        ...texBg(themeColors.texture, themeColors.cardBg),
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
        transition: 'opacity 0.9s cubic-bezier(0.22, 1, 0.36, 1), transform 0.9s cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      <div
        className="rounded overflow-hidden cursor-pointer"
        style={{ position: 'relative', aspectRatio: '4 / 5', background: '#eee', marginBottom: 6 }}
        onClick={() => onOpenLightbox?.(activeIdx)}
      >
        {images.map((img, i) => {
          const imgSettings = invitation.gallery?.imageSettings?.[i] || { scale: 1, positionX: 0, positionY: 0 }
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                inset: 0,
                opacity: i === activeIdx ? 1 : 0,
                transition: 'opacity 0.8s ease',
              }}
            >
              <CroppedImageDiv src={img} crop={imgSettings} className="w-full h-full" />
            </div>
          )
        })}
        {total > 1 && (
          <div
            style={{
              position: 'absolute', bottom: 8, right: 10, zIndex: 2,
              background: 'rgba(0,0,0,0.45)', borderRadius: 10,
              padding: '2px 8px', fontSize: 11, color: '#fff', letterSpacing: '0.05em',
            }}
          >
            {activeIdx + 1} / {total}
          </div>
        )}
      </div>
      {thumbIndices.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${thumbIndices.length}, 1fr)`, gap: 6 }}>
          {thumbIndices.map((imgIdx) => {
            const imgSettings = invitation.gallery?.imageSettings?.[imgIdx] || { scale: 1, positionX: 0, positionY: 0 }
            return (
              <div
                key={imgIdx}
                className="aspect-square rounded overflow-hidden cursor-pointer"
                onClick={() => onOpenLightbox?.(imgIdx)}
              >
                <CroppedImageDiv src={images[imgIdx]} crop={imgSettings} className="w-full h-full" />
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// Custom Layout Gallery Section - row pattern layout with optional fold/expand (TheSimple V3/V4/V5 adapted)
function CustomLayoutGallerySection({ invitation, themeColors, onOpenLightbox }: {
  invitation: any
  themeColors: ColorConfig
  onOpenLightbox?: (index: number) => void
}) {
  const { ref, isVisible } = useScrollAnimation()
  const images: string[] = invitation.gallery?.images || []
  const rowPattern: number[] = (invitation.galleryRowPattern && invitation.galleryRowPattern.length > 0)
    ? invitation.galleryRowPattern
    : [1, 2, 1]
  const aspectMode: 'landscape' | 'portrait' | 'mixed' = invitation.galleryCustomAspect || 'mixed'
  const showMoreRow: number = invitation.galleryShowMoreRow || 0
  const gap = 4

  const [expanded, setExpanded] = useState(false)
  const expandRef = useRef<HTMLDivElement>(null)

  const aspectForCount = (n: number): string => {
    if (aspectMode === 'landscape') return '16 / 9'
    if (aspectMode === 'portrait') return '3 / 4'
    // mixed: 1장=16:9, 2장=4:5, 3+장=1:1
    if (n === 1) return '16 / 9'
    if (n === 2) return '4 / 5'
    return '1 / 1'
  }

  // Distribute images into rows based on the pattern (cycle pattern if more images than pattern slots)
  const rows: string[][] = []
  {
    let imgIdx = 0
    let patternIdx = 0
    while (imgIdx < images.length) {
      const count = rowPattern[patternIdx % rowPattern.length] || 1
      const rowItems: string[] = []
      for (let c = 0; c < count && imgIdx < images.length; c++) {
        rowItems.push(images[imgIdx])
        imgIdx++
      }
      rows.push(rowItems)
      patternIdx++
    }
  }

  const hasFold = showMoreRow > 0 && rows.length > showMoreRow
  const initialRows = hasFold ? rows.slice(0, showMoreRow) : rows
  const hiddenRows = hasFold ? rows.slice(showMoreRow) : []
  const hiddenCount = hiddenRows.reduce((sum, r) => sum + r.length, 0)

  useEffect(() => {
    const el = expandRef.current
    if (!el) return
    if (expanded) {
      el.style.height = el.scrollHeight + 'px'
      const onEnd = () => { el.style.height = 'auto' }
      el.addEventListener('transitionend', onEnd, { once: true })
    } else {
      if (el.style.height === 'auto') {
        el.style.height = el.scrollHeight + 'px'
        // force reflow so the transition to 0 actually animates
        void el.offsetHeight
      }
      el.style.height = '0px'
    }
  }, [expanded])

  if (images.length === 0) return null

  // Running index into the flattened `images` array, matches imageSettings indices
  let globalIdx = 0

  return (
    <div
      ref={ref}
      className="px-5 py-10"
      style={{
        ...texBg(themeColors.texture, themeColors.cardBg),
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
        transition: 'opacity 0.9s cubic-bezier(0.22, 1, 0.36, 1), transform 0.9s cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap }}>
        {initialRows.map((row, rowIdx) => (
          <div key={rowIdx} style={{ display: 'grid', gridTemplateColumns: `repeat(${row.length}, 1fr)`, gap }}>
            {row.map((img) => {
              const currentIdx = globalIdx
              globalIdx++
              const imgSettings = invitation.gallery?.imageSettings?.[currentIdx] || { scale: 1, positionX: 0, positionY: 0 }
              return (
                <div
                  key={currentIdx}
                  className="overflow-hidden cursor-pointer"
                  style={{ aspectRatio: aspectForCount(row.length) }}
                  onClick={() => onOpenLightbox?.(currentIdx)}
                >
                  <CroppedImageDiv src={img} crop={imgSettings} className="w-full h-full" />
                </div>
              )
            })}
          </div>
        ))}
      </div>
      {hasFold && (
        <>
          <div
            ref={expandRef}
            style={{ height: 0, overflow: 'hidden', transition: 'height 0.7s cubic-bezier(0.4, 0, 0.2, 1)' }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap, paddingTop: gap }}>
              {hiddenRows.map((row, rowIdx) => (
                <div
                  key={rowIdx}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${row.length}, 1fr)`,
                    gap,
                    opacity: expanded ? 1 : 0,
                    transform: expanded ? 'translateY(0)' : 'translateY(12px)',
                    transition: `opacity 0.5s ease ${rowIdx * 0.1}s, transform 0.6s ease ${rowIdx * 0.1}s`,
                  }}
                >
                  {row.map((img) => {
                    const currentIdx = globalIdx
                    globalIdx++
                    const imgSettings = invitation.gallery?.imageSettings?.[currentIdx] || { scale: 1, positionX: 0, positionY: 0 }
                    return (
                      <div
                        key={currentIdx}
                        className="overflow-hidden cursor-pointer"
                        style={{ aspectRatio: aspectForCount(row.length) }}
                        onClick={() => onOpenLightbox?.(currentIdx)}
                      >
                        <CroppedImageDiv src={img} crop={imgSettings} className="w-full h-full" />
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            className="w-full mt-3 py-3 flex items-center justify-center gap-1.5 rounded transition-opacity hover:opacity-100"
            style={{
              border: `1px solid ${themeColors.divider}`,
              background: 'transparent',
              color: themeColors.text,
              fontSize: 13,
              letterSpacing: '0.02em',
              cursor: 'pointer',
              opacity: 0.75,
            }}
          >
            {expanded ? '접기' : `사진 더보기 (+${hiddenCount})`}
            <span
              style={{
                display: 'inline-block',
                transition: 'transform 0.3s',
                transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
                fontSize: 10,
              }}
            >
              ▼
            </span>
          </button>
        </>
      )}
    </div>
  )
}

// Staggered Gallery Section (Family) - each photo fades in sequentially
function StaggeredGallerySectionFamily({ invitation, themeColors: themeColorsRaw, showAllGallery, onShowAllGallery, onOpenLightbox }: {
  invitation: any
  themeColors: ColorConfig
  showAllGallery: boolean
  onShowAllGallery: () => void
  onOpenLightbox?: (index: number) => void
}) {
  const { ref, isVisible } = useScrollAnimation()
  const themeColors = readableOn(themeColorsRaw, themeColorsRaw.sectionBg) // 어두운 섹션 배경이면 글자 밝게
  const [expandedVisible, setExpandedVisible] = useState(false)
  const allImages = invitation.gallery?.images || []
  const hasMore = allImages.length > 6 && !showAllGallery
  const visibleImages = hasMore ? allImages.slice(0, 6) : allImages

  useEffect(() => {
    if (showAllGallery) {
      setExpandedVisible(false)
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setExpandedVisible(true))
      })
    }
  }, [showAllGallery])

  return (
    <div ref={ref} className="px-5 py-10" style={{ ...texBg(themeColors.texture, themeColors.sectionBg) }}>
      {allImages.length > 0 ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            {visibleImages.map((img: string, i: number) => {
              const imgSettings = invitation.gallery?.imageSettings?.[i] || { scale: 1, positionX: 0, positionY: 0 }
              const isExpanded = i >= 6
              const show = isExpanded ? expandedVisible : isVisible
              const delay = isExpanded ? (i - 6) * 0.18 : i * 0.18
              // 사진 개수가 홀수면 마지막 사진을 전체 폭(가로형)으로 크게
              const isLastOdd = i === visibleImages.length - 1 && visibleImages.length % 2 === 1
              return (
                <div
                  key={i}
                  className={`relative overflow-hidden cursor-pointer hover:scale-[1.02] transition-transform ${isLastOdd ? 'col-span-2 aspect-square' : 'aspect-square'}`}
                  style={{
                    opacity: show ? 1 : 0,
                    transform: show ? 'translateY(0)' : 'translateY(24px) scale(0.96)',
                    filter: show ? 'blur(0px)' : 'blur(5px)',
                    transition: `opacity 1.2s cubic-bezier(0.22, 1, 0.36, 1) ${delay}s, transform 1.2s cubic-bezier(0.22, 1, 0.36, 1) ${delay}s, filter 1.2s cubic-bezier(0.22, 1, 0.36, 1) ${delay}s`,
                  }}
                  onClick={() => onOpenLightbox?.(i)}
                >
                  {img ? (
                    <CroppedImageDiv src={img} crop={imgSettings} className="w-full h-full" />
                  ) : (
                    <div className="w-full h-full bg-gray-100" />
                  )}
                  {hasMore && i === 5 && (
                    <div
                      className="absolute inset-0 bg-black/40 flex items-center justify-center cursor-pointer"
                      onClick={(e) => { e.stopPropagation(); onShowAllGallery() }}
                    >
                      <span className="text-white text-lg font-light">+{allImages.length - 6}</span>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          {hasMore && (
            <button
              onClick={onShowAllGallery}
              className="w-full mt-3 py-3 text-center transition-colors hover:opacity-80"
              style={{ border: `1px solid ${themeColors.divider}`, ...texBg(themeColors.texture, themeColors.sectionBg) }}
            >
              <span style={{ fontSize: '13px', color: themeColors.text }}>
                +{allImages.length - 6}장 더 보기
              </span>
            </button>
          )}
        </>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="aspect-square bg-gray-100 flex items-center justify-center">
              <svg className="w-6 h-6 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// Gallery Lightbox Component - Infinite Loop
function GalleryLightbox({
  images,
  isOpen,
  initialIndex,
  onClose,
  zoomEnabled = true,
}: {
  images: string[]
  isOpen: boolean
  initialIndex: number
  onClose: () => void
  zoomEnabled?: boolean
}) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex + 1) // +1 for clone
  const [isTransitioning, setIsTransitioning] = useState(false)
  const [isActive, setIsActive] = useState(false) // CSS 페이드인 트리거용
  const slidesRef = useRef<HTMLDivElement>(null)
  const [zoomed, setZoomed] = useState(false) // 줌 중엔 좌우 스와이프 비활성화
  const touchStartX = useRef(0)

  // useLayoutEffect: paint 전에 올바른 슬라이드로 이동 → 깜빡임 방지
  useLayoutEffect(() => {
    if (isOpen) {
      // 슬라이드 트랜지션 제거 후 올바른 위치로 즉시 점프
      if (slidesRef.current) {
        slidesRef.current.style.transition = 'none'
      }
      setCurrentIndex(initialIndex + 1)
      // 한 프레임 뒤에 active 클래스 추가 → CSS opacity 트랜지션 활성화
      requestAnimationFrame(() => {
        setIsActive(true)
        requestAnimationFrame(() => {
          if (slidesRef.current) {
            slidesRef.current.style.transition = ''
          }
        })
      })
      document.body.classList.add('lightbox-open')
    } else {
      setIsActive(false)
      document.body.classList.remove('lightbox-open')
    }
  }, [isOpen, initialIndex])

  // Handle infinite loop transition end
  useEffect(() => {
    const slides = slidesRef.current
    if (!slides) return

    const handleTransitionEnd = () => {
      setIsTransitioning(false)
      if (currentIndex === 0) {
        setCurrentIndex(images.length)
        slides.style.transition = 'none'
        slides.style.transform = `translateX(-${images.length * 100}%)`
      } else if (currentIndex === images.length + 1) {
        setCurrentIndex(1)
        slides.style.transition = 'none'
        slides.style.transform = `translateX(-100%)`
      }
    }

    slides.addEventListener('transitionend', handleTransitionEnd)
    return () => slides.removeEventListener('transitionend', handleTransitionEnd)
  }, [currentIndex, images.length])

  const goToPrev = useCallback(() => {
    if (isTransitioning) return
    setIsTransitioning(true)
    if (slidesRef.current) {
      slidesRef.current.style.transition = 'transform 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94)'
    }
    setCurrentIndex(prev => prev - 1)
  }, [isTransitioning])

  const goToNext = useCallback(() => {
    if (isTransitioning) return
    setIsTransitioning(true)
    if (slidesRef.current) {
      slidesRef.current.style.transition = 'transform 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94)'
    }
    setCurrentIndex(prev => prev + 1)
  }, [isTransitioning])

  // Keyboard navigation + 핀치줌 방지
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') goToPrev()
      if (e.key === 'ArrowRight') goToNext()
    }
    const onGesture = (e: Event) => e.preventDefault()
    const onTouchMove = (e: TouchEvent) => { if (e.touches.length > 1) e.preventDefault() }
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('gesturestart', onGesture, { passive: false } as AddEventListenerOptions)
    document.addEventListener('gesturechange', onGesture, { passive: false } as AddEventListenerOptions)
    document.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('gesturestart', onGesture)
      document.removeEventListener('gesturechange', onGesture)
      document.removeEventListener('touchmove', onTouchMove)
    }
  }, [isOpen, onClose, goToPrev, goToNext])

  // Touch swipe (줌 중엔 비활성화) — 줌 허용 시엔 ZoomableImage의 onSwipe가 처리(핀치 후 오작동 방지)
  const handleTouchStart = (e: React.TouchEvent) => {
    if (zoomEnabled || zoomed) return
    touchStartX.current = e.touches[0].clientX
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (zoomEnabled || zoomed) return
    const diff = touchStartX.current - e.changedTouches[0].clientX
    if (Math.abs(diff) > 50) {
      if (diff > 0) goToNext()
      else goToPrev()
    }
  }

  const swipeTo = (dir: 1 | -1) => { if (dir > 0) goToNext(); else goToPrev() }

  // Calculate display index (1-based)
  let displayIndex = currentIndex
  if (currentIndex === 0) displayIndex = images.length
  else if (currentIndex === images.length + 1) displayIndex = 1

  if (!isOpen || images.length === 0) return null

  return (
    <div className={`gallery-lightbox ${isActive ? 'active' : ''}`}>
      <div className="gallery-lightbox-container" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
        {/* Close Button */}
        <button className="gallery-lightbox-close" onClick={onClose}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>

        {/* Prev Button */}
        <button className="gallery-lightbox-nav prev" onClick={goToPrev}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>

        {/* Slides */}
        <div
          ref={slidesRef}
          className="gallery-lightbox-slides"
          style={{ transform: `translateX(-${currentIndex * 100}%)` }}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {/* Last clone */}
          <div className="gallery-lightbox-slide">
            {zoomEnabled ? <ZoomableImage hdZoom src={images[images.length - 1]} alt="갤러리 이미지" className="zoomable-box" onZoomChange={setZoomed} resetKey={currentIndex} onSwipe={swipeTo} /> : <img src={images[images.length - 1]} alt="갤러리 이미지" />}
          </div>
          {/* Actual slides */}
          {images.map((img, i) => (
            <div key={i} className="gallery-lightbox-slide">
              {zoomEnabled ? <ZoomableImage hdZoom src={img} alt={`갤러리 이미지 ${i + 1}`} className="zoomable-box" onZoomChange={setZoomed} resetKey={currentIndex} onSwipe={swipeTo} /> : <img src={img} alt={`갤러리 이미지 ${i + 1}`} />}
            </div>
          ))}
          {/* First clone */}
          <div className="gallery-lightbox-slide">
            {zoomEnabled ? <ZoomableImage hdZoom src={images[0]} alt="갤러리 이미지" className="zoomable-box" onZoomChange={setZoomed} resetKey={currentIndex} onSwipe={swipeTo} /> : <img src={images[0]} alt="갤러리 이미지" />}
          </div>
        </div>

        {/* Next Button */}
        <button className="gallery-lightbox-nav next" onClick={goToNext}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>

        {/* Counter */}
        <div className="gallery-lightbox-counter">
          {displayIndex} / {images.length}
        </div>
      </div>
    </div>
  )
}

// Gallery Lightbox Variant - 7 alternate viewer styles (1=Editorial, 2=Glass, 4=Lookbook, 5=Cinema, 6=Minimal, 7=Magazine, 9=Film)
// Adapted from TheSimple template's lightbox variants; all classes prefixed `our-lb-` to avoid collisions.
function GalleryLightboxVariant({ images, isOpen, initialIndex, onClose, variant, zoomEnabled = false }: {
  images: string[]
  isOpen: boolean
  initialIndex: number
  onClose: () => void
  variant: number
  zoomEnabled?: boolean
}) {
  const [idx, setIdx] = useState(initialIndex)
  const [animClass, setAnimClass] = useState('')
  const [transitioning, setTransitioning] = useState(false)
  const [v9Next, setV9Next] = useState<number | null>(null)
  // 룩북(v4): 하단 아래 화살표 — 마지막 사진까지 내려오면 숨김
  const v4ScrollRef = useRef<HTMLDivElement>(null)
  const [v4AtEnd, setV4AtEnd] = useState(false)
  const [closing, setClosing] = useState(false)
  const [visible, setVisible] = useState(false)
  // 확대 허용 시: 각 타입의 디자인·전환 애니메이션은 그대로 두고 보이는 사진을 제자리에서 확대(ZoomableImage children 모드)
  // 확대 중엔 스와이프·탭으로 사진이 넘어가지 않음
  const [zoomed, setZoomed] = useState(false)
  const touchStartX = useRef(0)
  // 확대 중에 시작했거나 두 손가락(핀치)으로 시작한 제스처는 손가락을 모두 뗄 때까지 스와이프로 처리하지 않음
  const noSwipeRef = useRef(false)
  const overlayRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isOpen) {
      setVisible(true)
      setClosing(false)
      setIdx(initialIndex)
      setAnimClass('')
      setTransitioning(false)
      document.body.classList.add('lightbox-open')
    } else if (visible) {
      setClosing(true)
      const timer = setTimeout(() => {
        setClosing(false)
        setVisible(false)
        document.body.classList.remove('lightbox-open')
      }, 350)
      return () => clearTimeout(timer)
    }
    return () => {
      document.body.classList.remove('lightbox-open')
    }
  }, [initialIndex, isOpen, variant])

  const goTo = useCallback((nextIdx: number, dir: 'next' | 'prev') => {
    if (transitioning || nextIdx === idx) return
    setTransitioning(true)
    // V5 (Cinema) - fade transition
    if (variant === 5) {
      setAnimClass('our-lb-img--fade-out')
      setTimeout(() => {
        setIdx(nextIdx)
        setAnimClass('our-lb-img--fade-in')
        setTimeout(() => { setAnimClass(''); setTransitioning(false) }, 500)
      }, 500)
      return
    }
    // V9 (Film) - new photo overlay fade-in over current
    if (variant === 9) {
      setV9Next(nextIdx)
      setTimeout(() => {
        setIdx(nextIdx)
        setV9Next(null)
        setTransitioning(false)
      }, 500)
      return
    }
    // Default: slide transition
    setAnimClass(`our-lb-img--exit-${dir}`)
    setTimeout(() => {
      setIdx(nextIdx)
      setAnimClass(`our-lb-img--enter-${dir}`)
      setTimeout(() => { setAnimClass(''); setTransitioning(false) }, 350)
    }, 350)
  }, [transitioning, idx, variant])

  const goNext = useCallback(() => {
    goTo((idx + 1) % images.length, 'next')
  }, [goTo, idx, images.length])

  const goPrev = useCallback(() => {
    goTo((idx - 1 + images.length) % images.length, 'prev')
  }, [goTo, idx, images.length])

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (variant !== 4) {
        if (e.key === 'ArrowRight') goNext()
        if (e.key === 'ArrowLeft') goPrev()
      }
    }
    const onGesture = (e: Event) => e.preventDefault()
    const onTouchMove = (e: TouchEvent) => { if (e.touches.length > 1) e.preventDefault() }
    document.addEventListener('keydown', onKey)
    document.addEventListener('gesturestart', onGesture, { passive: false } as AddEventListenerOptions)
    document.addEventListener('gesturechange', onGesture, { passive: false } as AddEventListenerOptions)
    document.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('gesturestart', onGesture)
      document.removeEventListener('gesturechange', onGesture)
      document.removeEventListener('touchmove', onTouchMove)
    }
  }, [isOpen, onClose, goNext, goPrev, variant])

  if ((!isOpen && !visible) || images.length === 0) return null

  const pad = (n: number) => String(n).padStart(2, '0')
  const v = variant

  // Prevent long-press / right-click image save
  const preventContext = (e: React.MouseEvent | React.TouchEvent) => e.preventDefault()

  // Shared touch swipe handlers
  const touchProps = {
    onTouchStart: (e: React.TouchEvent) => {
      if (zoomEnabled && (zoomed || e.touches.length > 1)) { noSwipeRef.current = true; return }
      touchStartX.current = e.touches[0].clientX
    },
    onTouchEnd: (e: React.TouchEvent) => {
      if (noSwipeRef.current) { if (e.touches.length === 0) noSwipeRef.current = false; return }
      const diff = e.changedTouches[0].clientX - touchStartX.current
      if (Math.abs(diff) > 50) { diff < 0 ? goNext() : goPrev() }
    },
  }

  let content: React.ReactNode

  // 확대 허용 시 현재 사진(<img> 그대로)을 제자리 확대 영역으로 감싼다 — 1배에선 확대 미허용 때와 똑같이 보임.
  // onTap: 사진을 한 번 탭하면 넘어가는 타입(1·2·5)은 더블탭(확대)과 구분하려고 300ms 뒤에 넘김
  const zoomFrame = (img: React.ReactNode, onTap?: () => void) => zoomEnabled ? (
    <ZoomableImage hdZoom className="our-lb-zoomframe" idleTouchAction="none" onZoomChange={setZoomed} resetKey={idx} onTap={onTap}>{img}</ZoomableImage>
  ) : img
  // 탭 이동 타입: 확대 영역 안의 탭은 ZoomableImage의 onTap이 처리, 확대 중엔 넘기지 않음
  const tapNext = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (zoomed || (zoomEnabled && (e.target as HTMLElement).closest?.('.our-lb-zoomframe'))) return
    goNext()
  }

  // === V4: Lookbook - full vertical scroll of every image ===
  if (v === 4) {
    content = (
      <div ref={overlayRef} className={`our-lightbox our-lb--v4${closing ? ' our-lightbox--closing' : ''}`} onContextMenu={preventContext} onClick={onClose}>
        <button className="our-lb-v4-close" onClick={onClose} aria-label="닫기">&times;</button>
        <div
          ref={v4ScrollRef}
          className="our-lb-v4-scroll"
          onClick={e => e.stopPropagation()}
          onScroll={e => { const el = e.currentTarget; setV4AtEnd(el.scrollTop + el.clientHeight >= el.scrollHeight - 8) }}
        >
          {images.map((src, i) => {
            const img = <img key={i} src={src} alt="" className="our-lb-v4-img" draggable={false} />
            // 확대 허용 시 사진마다 제자리 확대 (1배에선 세로 스크롤 유지)
            return zoomEnabled ? <ZoomableImage hdZoom key={i} idleTouchAction="pan-y">{img}</ZoomableImage> : img
          })}
        </div>
        {images.length > 1 && !v4AtEnd && (
          <button
            type="button"
            className="our-lb-v4-down"
            aria-label="다음 사진"
            onClick={e => {
              e.stopPropagation()
              // 화면 맨 위보다 아래에서 시작하는 첫 사진으로 부드럽게 이동
              const el = v4ScrollRef.current
              if (!el) return
              const next = Array.from(el.children).find(c => (c as HTMLElement).offsetTop > el.scrollTop + 4) as HTMLElement | undefined
              el.scrollTo({ top: next ? next.offsetTop : el.scrollHeight, behavior: 'smooth' })
            }}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 9l6 6 6-6" /></svg>
          </button>
        )}
      </div>
    )
  // === V9: Film - 3-image carousel with clickable side previews ===
  } else if (v === 9) {
    const prevIdx = (idx - 1 + images.length) % images.length
    const nextIdx = (idx + 1) % images.length
    content = (
      <div ref={overlayRef} className={`our-lightbox our-lb--v9${closing ? ' our-lightbox--closing' : ''}`} onContextMenu={preventContext} onClick={onClose}>
        <button className="our-lb-topbar-close our-lb-v9-close" onClick={onClose} aria-label="닫기">&times;</button>
        <div className="our-lb-v9-carousel" onClick={e => e.stopPropagation()} {...touchProps}>
          <div className="our-lb-v9-side our-lb-v9-side--prev" onClick={goPrev}>
            <img src={images[prevIdx]} alt="" draggable={false} />
          </div>
          {(() => {
            const imgs = (
              <>
                <img src={images[idx]} alt="" draggable={false} />
                {v9Next !== null && (
                  <img src={images[v9Next]} alt="" draggable={false} className="our-lb-v9-overlay" />
                )}
              </>
            )
            // 확대 허용 시 가운데 사진 칸 자체가 확대 영역 (확대한 사진은 이 칸 안에서만 보임)
            return zoomEnabled
              ? <ZoomableImage hdZoom className="our-lb-v9-current" idleTouchAction="none" onZoomChange={setZoomed} resetKey={idx}>{imgs}</ZoomableImage>
              : <div className="our-lb-v9-current">{imgs}</div>
          })()}
          <div className="our-lb-v9-side our-lb-v9-side--next" onClick={goNext}>
            <img src={images[nextIdx]} alt="" draggable={false} />
          </div>
        </div>
        <div className="our-lb-counter">{pad(idx + 1)} / {pad(images.length)}</div>
      </div>
    )
  // === V1: Editorial - top bar + counter + progress bar ===
  } else if (v === 1) {
    content = (
      <div ref={overlayRef} className={`our-lightbox our-lb--v1${closing ? ' our-lightbox--closing' : ''}`} onContextMenu={preventContext} onClick={onClose}>
        <div className="our-lb-topbar">
          <span className="our-lb-topbar-title">Gallery</span>
          <button className="our-lb-topbar-close" onClick={onClose} aria-label="닫기">&times;</button>
        </div>
        <div className="our-lb-image-wrap" onClick={tapNext} {...touchProps}>
          {images[idx] && zoomFrame(<img src={images[idx]} alt="" className={`our-lb-img ${animClass}`} draggable={false} />, goNext)}
        </div>
        <div className="our-lb-counter">{pad(idx + 1)} / {pad(images.length)}</div>
        <div className="our-lb-progress">
          <div className="our-lb-progress-fill" style={{ width: `${((idx + 1) / images.length) * 100}%` }} />
        </div>
      </div>
    )
  // === V2: Glass - white glassmorphism + dot indicators ===
  } else if (v === 2) {
    content = (
      <div ref={overlayRef} className={`our-lightbox our-lb--v2${closing ? ' our-lightbox--closing' : ''}`} onContextMenu={preventContext} onClick={onClose}>
        <button className="our-lb-topbar-close our-lb-v2-close" onClick={onClose} aria-label="닫기">&times;</button>
        <div className="our-lb-image-wrap our-lb-v2-wrap" onClick={tapNext} {...touchProps}>
          {images[idx] && zoomFrame(<img src={images[idx]} alt="" className={`our-lb-img our-lb-v2-img ${animClass}`} draggable={false} />, goNext)}
        </div>
        <div className="our-lb-v2-dots">
          {images.map((_, i) => (
            <span key={i} className={`our-lb-v2-dot ${i === idx ? 'our-lb-v2-dot--active' : ''}`} onClick={e => { e.stopPropagation(); if (i !== idx) goTo(i, i > idx ? 'next' : 'prev') }} />
          ))}
        </div>
      </div>
    )
  // === V5: Cinema - black bg, fade-in/out transition ===
  } else if (v === 5) {
    content = (
      <div ref={overlayRef} className={`our-lightbox our-lb--v5${closing ? ' our-lightbox--closing' : ''}`} onContextMenu={preventContext} onClick={onClose}>
        <div className="our-lb-image-wrap our-lb-v5-wrap" onClick={tapNext} {...touchProps}>
          {images[idx] && zoomFrame(<img src={images[idx]} alt="" className={`our-lb-img our-lb-v5-img ${animClass}`} draggable={false} />, goNext)}
        </div>
      </div>
    )
  // === V6: Minimal - white bg + arrow buttons + counter ===
  } else if (v === 6) {
    content = (
      <div ref={overlayRef} className={`our-lightbox our-lb--v6${closing ? ' our-lightbox--closing' : ''}`} onContextMenu={preventContext} onClick={onClose}>
        <button className="our-lb-topbar-close our-lb-v6-close" onClick={onClose} aria-label="닫기">&times;</button>
        <div className="our-lb-image-wrap our-lb-v6-wrap" onClick={e => e.stopPropagation()} {...touchProps}>
          <button className="our-lb-v6-arrow our-lb-v6-arrow--prev" onClick={e => { e.stopPropagation(); goPrev() }} aria-label="이전">&#8249;</button>
          {images[idx] && zoomFrame(<img src={images[idx]} alt="" className={`our-lb-img ${animClass}`} draggable={false} />)}
          <button className="our-lb-v6-arrow our-lb-v6-arrow--next" onClick={e => { e.stopPropagation(); goNext() }} aria-label="다음">&#8250;</button>
        </div>
        <div className="our-lb-v6-counter">{idx + 1} / {images.length}</div>
      </div>
    )
  // === V7: Magazine - dark bg + arrows + thumbnail strip ===
  } else if (v === 7) {
    content = (
      <div ref={overlayRef} className={`our-lightbox our-lb--v7${closing ? ' our-lightbox--closing' : ''}`} onContextMenu={preventContext} onClick={onClose}>
        <button className="our-lb-topbar-close our-lb-v7-close" onClick={onClose} aria-label="닫기">&times;</button>
        <div className="our-lb-image-wrap our-lb-v7-wrap" onClick={e => e.stopPropagation()} {...touchProps}>
          <button className="our-lb-v7-arrow our-lb-v7-arrow--prev" onClick={e => { e.stopPropagation(); goPrev() }} aria-label="이전">&#8249;</button>
          {images[idx] && zoomFrame(<img src={images[idx]} alt="" className={`our-lb-img ${animClass}`} draggable={false} />)}
          <button className="our-lb-v7-arrow our-lb-v7-arrow--next" onClick={e => { e.stopPropagation(); goNext() }} aria-label="다음">&#8250;</button>
        </div>
        <div className="our-lb-v7-thumbs" onClick={e => e.stopPropagation()}>
          {(() => {
            const total = images.length
            const visible: number[] = []
            for (let offset = -2; offset <= 2; offset++) {
              visible.push(((idx + offset) % total + total) % total)
            }
            return visible.map((i) => (
              <div key={i} className={`our-lb-v7-thumb ${i === idx ? 'our-lb-v7-thumb--active' : ''}`} onClick={() => { if (i !== idx) goTo(i, i > idx ? 'next' : 'prev') }}>
                <img src={images[i]} alt="" draggable={false} />
              </div>
            ))
          })()}
        </div>
      </div>
    )
  // Fallback -> V1 style
  } else {
    content = (
      <div ref={overlayRef} className={`our-lightbox our-lb--v1${closing ? ' our-lightbox--closing' : ''}`} onContextMenu={preventContext} onClick={onClose}>
        <div className="our-lb-topbar">
          <span className="our-lb-topbar-title">Gallery</span>
          <button className="our-lb-topbar-close" onClick={onClose} aria-label="닫기">&times;</button>
        </div>
        <div className="our-lb-image-wrap" onClick={tapNext} {...touchProps}>
          {images[idx] && zoomFrame(<img src={images[idx]} alt="" className={`our-lb-img ${animClass}`} draggable={false} />, goNext)}
        </div>
        <div className="our-lb-counter">{pad(idx + 1)} / {pad(images.length)}</div>
        <div className="our-lb-progress">
          <div className="our-lb-progress-fill" style={{ width: `${((idx + 1) / images.length) * 100}%` }} />
        </div>
      </div>
    )
  }

  return (
    <>
      {content}
      <style jsx global>{`
        /* 확대 허용 시 사진을 감싸는 제자리 확대 영역 — 이미지 칸을 그대로 채워 <img> 크기·위치가 확대 미허용 때와 같게 */
        .our-lb-zoomframe { width: 100%; height: 100%; }
        .our-lightbox {
          position: fixed;
          inset: 0;
          z-index: 9999;
          background: #0a0a0a;
          background-image: radial-gradient(ellipse at 50% 40%, rgba(255,255,255,0.03) 0%, transparent 70%);
          touch-action: pan-x pan-y;
          -webkit-user-select: none;
          user-select: none;
          -webkit-touch-callout: none;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          opacity: 0;
          transform: scale(0.97);
          animation: our-lb-open 0.5s cubic-bezier(0.2, 0.8, 0.3, 1) forwards;
        }

        @keyframes our-lb-open {
          to {
            opacity: 1;
            transform: scale(1);
          }
        }

        /* --- Top bar --- */
        .our-lb-topbar {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 20px 24px;
          z-index: 2;
        }

        .our-lb-topbar-title {
          font-family: var(--font-display, 'Cormorant Garamond', serif);
          font-size: 10px;
          letter-spacing: 0.3em;
          text-transform: uppercase;
          color: rgba(255, 255, 255, 0.4);
          font-weight: 400;
        }

        .our-lb-topbar-close {
          background: none;
          border: none;
          color: rgba(255, 255, 255, 0.5);
          font-size: 18px;
          cursor: pointer;
          padding: 4px 8px;
          line-height: 1;
          transition: color 0.2s ease;
        }

        .our-lb-topbar-close:hover {
          color: rgba(255, 255, 255, 0.8);
        }

        /* --- Image area --- */
        .our-lb-image-wrap {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          padding: 60px 0 80px;
          overflow: hidden;
          touch-action: pan-x pan-y;
          cursor: pointer;
        }

        .our-lb-img {
          max-width: 100%;
          max-height: 100%;
          object-fit: contain;
          -webkit-user-select: none;
          -webkit-touch-callout: none;
          touch-action: pan-x pan-y;
          user-select: none;
          pointer-events: none;
          transition: opacity 0.35s cubic-bezier(0.2, 0.8, 0.3, 1),
                      transform 0.35s cubic-bezier(0.2, 0.8, 0.3, 1);
        }

        .our-lb-img--exit-next {
          opacity: 0;
          transform: translateX(-30px);
        }
        .our-lb-img--exit-prev {
          opacity: 0;
          transform: translateX(30px);
        }

        .our-lb-img--enter-next {
          opacity: 0;
          transform: translateX(30px);
          animation: our-lb-img-enter-next 0.35s cubic-bezier(0.2, 0.8, 0.3, 1) forwards;
        }
        .our-lb-img--enter-prev {
          opacity: 0;
          transform: translateX(-30px);
          animation: our-lb-img-enter-prev 0.35s cubic-bezier(0.2, 0.8, 0.3, 1) forwards;
        }

        @keyframes our-lb-img-enter-next {
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes our-lb-img-enter-prev {
          to { opacity: 1; transform: translateX(0); }
        }

        /* --- Counter --- */
        .our-lb-counter {
          position: absolute;
          bottom: 40px;
          left: 0;
          right: 0;
          text-align: center;
          font-family: var(--font-body, sans-serif);
          font-size: 11px;
          letter-spacing: 0.25em;
          color: rgba(255, 255, 255, 0.35);
          font-weight: 400;
          pointer-events: none;
        }

        /* --- Progress bar --- */
        .our-lb-progress {
          position: absolute;
          bottom: 20px;
          left: 40px;
          right: 40px;
          height: 1px;
          background: rgba(255, 255, 255, 0.08);
          overflow: hidden;
        }

        .our-lb-progress-fill {
          height: 2px;
          margin-top: -0.5px;
          background: rgba(255, 255, 255, 0.5);
          transition: width 0.4s cubic-bezier(0.2, 0.8, 0.3, 1);
        }

        /* ===== V2: Glass ===== */
        .our-lb--v2 {
          background: rgba(255, 255, 255, 0.75);
          backdrop-filter: blur(32px) saturate(1.2);
          -webkit-backdrop-filter: blur(32px) saturate(1.2);
        }
        .our-lb-v2-close {
          position: absolute; top: 16px; right: 16px; z-index: 3;
          color: rgba(0,0,0,0.4); font-size: 22px;
        }
        .our-lb-v2-wrap {
          padding: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          height: 100%;
        }
        .our-lb-v2-img {
          width: 100%;
          max-height: 80vh;
          object-fit: contain;
          box-shadow: 0 8px 32px rgba(0,0,0,0.08);
        }
        .our-lb-v2-dots {
          position: absolute; bottom: 32px; left: 0; right: 0;
          display: flex; justify-content: center; gap: 8px;
          z-index: 2;
        }
        .our-lb-v2-dot {
          width: 8px; height: 8px; border-radius: 50%;
          background: rgba(0,0,0,0.15);
          cursor: pointer;
          transition: background 0.3s, transform 0.3s;
        }
        .our-lb-v2-dot--active {
          background: rgba(0,0,0,0.5);
          transform: scale(1.3);
        }

        /* ===== V4: Lookbook ===== */
        .our-lb--v4 {
          background: #fff;
          background-image: none;
          align-items: stretch;
          justify-content: flex-start;
        }
        .our-lb-v4-close {
          position: fixed; top: 16px; right: 16px; z-index: 10;
          background: rgba(0,0,0,0.5); color: #fff;
          border: none; width: 36px; height: 36px; border-radius: 50%;
          font-size: 20px; cursor: pointer; line-height: 1;
          display: flex; align-items: center; justify-content: center;
          backdrop-filter: blur(8px);
        }
        .our-lb-v4-scroll {
          width: 100%; height: 100%;
          overflow-y: auto; -webkit-overflow-scrolling: touch;
          padding: 0;
        }
        .our-lb-v4-down {
          position: fixed; left: 50%; bottom: calc(env(safe-area-inset-bottom, 0px) + 22px); z-index: 10;
          width: 44px; height: 44px; margin-left: -22px; padding: 0; border: none;
          background: none; color: #fff; cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          filter: drop-shadow(0 1px 3px rgba(0,0,0,0.55));
          animation: ourLbV4Nudge 1.8s ease-in-out infinite;
        }
        @keyframes ourLbV4Nudge { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(5px); } }
        .our-lb-v4-img {
          width: 100%; display: block;
          -webkit-touch-callout: none;
          -webkit-user-select: none;
          user-select: none;
          pointer-events: none;
        }

        /* ===== V5: Cinema ===== */
        .our-lb--v5 {
          background: #000;
          background-image: none;
        }
        .our-lb-v5-wrap { padding: 0; }
        .our-lb-v5-img {
          transition: opacity 0.5s ease, transform 0.5s ease;
        }
        .our-lb-img--fade-out {
          opacity: 0; transform: scale(0.96);
        }
        .our-lb-img--fade-in {
          opacity: 0; transform: scale(1.04);
          animation: our-lb-fade-in 0.5s ease forwards;
        }
        @keyframes our-lb-fade-in {
          to { opacity: 1; transform: scale(1); }
        }

        /* ===== V6: Minimal ===== */
        .our-lb--v6 {
          background: #fff;
          background-image: none;
        }
        .our-lb-v6-close {
          position: absolute; top: 16px; right: 16px; z-index: 3;
          color: rgba(0,0,0,0.35); font-size: 22px;
        }
        .our-lb-v6-wrap {
          padding: 60px 48px 60px;
          position: relative;
        }
        .our-lb-v6-arrow {
          position: absolute; top: 50%; transform: translateY(-50%);
          background: none; border: none;
          font-size: 32px; color: rgba(0,0,0,0.2);
          cursor: pointer; padding: 8px;
          transition: color 0.2s;
          z-index: 2;
        }
        .our-lb-v6-arrow:hover { color: rgba(0,0,0,0.5); }
        .our-lb-v6-arrow--prev { left: 8px; }
        .our-lb-v6-arrow--next { right: 8px; }
        .our-lb-v6-counter {
          position: absolute; bottom: 24px; left: 0; right: 0;
          text-align: center;
          font-family: var(--font-body, sans-serif);
          font-size: 11px; letter-spacing: 0.2em;
          color: rgba(0,0,0,0.25); font-weight: 400;
          pointer-events: none;
        }
        .our-lb--v6 .our-lb-img {
          max-width: 100%; max-height: 100%; object-fit: contain;
        }

        /* ===== V7: Magazine ===== */
        .our-lb--v7 {
          background: #000;
          background-image: none;
        }
        .our-lb-v7-close {
          position: absolute; top: 16px; right: 16px; z-index: 3;
          color: rgba(255,255,255,0.5); font-size: 22px;
        }
        .our-lb-v7-wrap {
          flex: 1; padding: 0; position: relative;
          display: flex; align-items: center; justify-content: center;
        }
        .our-lb-v7-arrow {
          position: absolute; top: 50%; transform: translateY(-50%);
          background: none; border: none;
          font-size: 36px; color: rgba(255,255,255,0.3);
          cursor: pointer; padding: 8px;
          transition: color 0.2s; z-index: 2;
        }
        .our-lb-v7-arrow:hover { color: rgba(255,255,255,0.7); }
        .our-lb-v7-arrow--prev { left: 4px; }
        .our-lb-v7-arrow--next { right: 4px; }
        .our-lb-v7-thumbs {
          display: flex; gap: 3px;
          padding: 8px 0 16px;
          justify-content: center;
          align-items: center;
        }
        .our-lb-v7-thumb {
          flex: 1; height: 64px;
          overflow: hidden;
          cursor: pointer; opacity: 0.4;
          border: 2px solid transparent;
          transition: opacity 0.2s, border-color 0.2s;
        }
        .our-lb-v7-thumb img {
          width: 100%; height: 100%; object-fit: cover;
          -webkit-touch-callout: none;
          pointer-events: none;
        }
        .our-lb-v7-thumb--active {
          opacity: 1; border-color: rgba(255,255,255,0.8);
        }

        /* ===== V9: Film ===== */
        .our-lb--v9 {
          background: #fff;
          background-image: none;
        }
        .our-lb-v9-close {
          position: absolute; top: 16px; right: 16px; z-index: 3;
          color: rgba(0,0,0,0.35); font-size: 22px;
        }
        .our-lb-v9-carousel {
          flex: 1;
          display: flex;
          align-items: center;
          width: 100%;
          overflow: hidden;
          gap: 6px;
          padding: 0;
          touch-action: pan-x;
        }
        .our-lb-v9-side {
          flex-shrink: 0;
          width: 80%;
          overflow: hidden;
          opacity: 0.3;
          cursor: pointer;
          transition: opacity 0.2s;
        }
        .our-lb-v9-side:hover { opacity: 0.5; }
        .our-lb-v9-side img {
          width: 100%; display: block;
          -webkit-touch-callout: none;
          pointer-events: none;
          transition: opacity 0.35s ease;
        }
        .our-lb-v9-side--prev { margin-left: -72%; }
        .our-lb-v9-side--next { margin-right: -72%; }
        .our-lb-v9-current {
          flex-shrink: 0;
          width: 80%;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          position: relative;
          transition: opacity 0.35s cubic-bezier(0.2, 0.8, 0.3, 1),
                      transform 0.35s cubic-bezier(0.2, 0.8, 0.3, 1);
        }
        .our-lb-v9-current img {
          width: 100%; display: block;
          border-radius: 4px;
          -webkit-touch-callout: none;
          pointer-events: none;
        }
        .our-lb-v9-overlay {
          position: absolute;
          inset: 0;
          width: 100%; height: 100%;
          object-fit: contain;
          border-radius: 4px;
          animation: our-lb-v9-fade-in 0.45s cubic-bezier(0.4, 0, 0.2, 1) forwards;
        }
        @keyframes our-lb-v9-fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .our-lb--v9 .our-lb-counter {
          bottom: 32px;
          color: rgba(0,0,0,0.3);
          pointer-events: none;
        }
      `}</style>
    </>
  )
}

// Divider Section Component - matching original template exactly
function DividerSection({
  lines,
  dividerColor,
  fontFamily,
  textColor,
  bgColor,
  isChapterBreak = false
}: {
  lines: string[]
  dividerColor: string
  fontFamily: string
  textColor: string
  bgColor: string
  isChapterBreak?: boolean
}) {
  const { ref, isVisible } = useScrollAnimation()

  return (
    <div
      ref={ref}
      className={`divider-section ${isChapterBreak ? 'chapter-break' : ''} ${isVisible ? 'in-view' : ''}`}
      style={{ background: bgColor }}
    >
      {/* Top Divider Line */}
      <div
        className="divider-line top"
        style={{ background: dividerColor }}
      />

      {/* Text with Center Expand Animation */}
      <div className="divider-text-mask">
        {lines.map((line, index) => (
          <span
            key={index}
            className="text-line"
            style={{
              fontFamily,
              fontSize: '14px',
              color: textColor,
              lineHeight: 1.6
            }}
          >
            {line}
          </span>
        ))}
      </div>

      {/* Bottom Divider Line */}
      <div
        className="divider-line bottom"
        style={{ background: dividerColor }}
      />
    </div>
  )
}

// Staggered Text Component - 글자별 순차 등장 효과
function StaggeredText({
  text,
  isVisible,
  delay = 0,
  charDelay = 0.05,
  className,
}: {
  text: string
  isVisible: boolean
  delay?: number
  charDelay?: number
  className?: string
}) {
  const lines = text.split('\n')

  return (
    <span className={className}>
      {lines.map((line, lineIndex) => {
        // 이전 줄들의 총 글자 수 계산 (딜레이용)
        const previousCharsCount = lines
          .slice(0, lineIndex)
          .reduce((sum, l) => sum + l.length, 0)

        return (
          <span key={lineIndex}>
            {line.split('').map((char, charIndex) => {
              const totalIndex = previousCharsCount + charIndex
              const charDelayTime = delay + totalIndex * charDelay

              return (
                <span
                  key={charIndex}
                  className="staggered-char"
                  style={{
                    opacity: isVisible ? 1 : 0,
                    filter: isVisible ? 'blur(0)' : 'blur(8px)',
                    transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
                    transition: `opacity 0.6s ease ${charDelayTime}s, filter 0.6s ease ${charDelayTime}s, transform 0.6s ease ${charDelayTime}s`,
                    display: 'inline-block',
                  }}
                >
                  {char === ' ' ? '\u00A0' : char}
                </span>
              )
            })}
            {lineIndex < lines.length - 1 && <br />}
          </span>
        )
      })}
    </span>
  )
}

// Full Height Divider Section Component (FAMILY Template)
function FullHeightDividerSection({
  englishTitle,
  koreanText,
  image,
  imageSettings,
}: {
  englishTitle: string
  koreanText: string
  image?: string
  imageSettings?: {
    scale?: number
    positionX?: number
    positionY?: number
    cropX?: number
    cropY?: number
    cropWidth?: number
    cropHeight?: number
    grayscale?: number
    opacity?: number
  }
}) {
  const { ref, isVisible } = useScrollAnimation()

  const settings = imageSettings || {
    grayscale: 100,
    opacity: 100,
  }

  return (
    <div
      ref={ref}
      className={`full-height-divider ${isVisible ? 'in-view' : ''}`}
    >
      {/* Background Image */}
      {image && (
        <CroppedImageDiv
          src={image}
          crop={settings}
          className="full-height-divider-bg"
          style={{
            filter: `grayscale(${settings.grayscale ?? 100}%)`,
            opacity: (settings.opacity ?? 100) / 100,
          }}
        />
      )}

      {/* Overlay */}
      <div className="full-height-divider-overlay" />

      {/* Content */}
      <div className="full-height-divider-content">
        {/* English Title - Staggered Effect */}
        <p className="full-height-divider-english sc-tt14">
          {/* 시작 대기는 줄이고(한글 1.5→0.9초, 영문 없으면 0.4초) 글자 나오는 속도는 원래에 가깝게(0.06→0.05초) */}
          <StaggeredText text={englishTitle} isVisible={isVisible} delay={0.3} charDelay={0.04} />
        </p>

        {/* Korean Text - Staggered Effect */}
        <div className="full-height-divider-quote">
          <p className="full-height-divider-korean sc-tt26">
            {/* 영문 제목이 비어 있으면(공백만 포함) 영문을 기다리지 않고 0.4초부터 */}
            <StaggeredText text={koreanText} isVisible={isVisible} delay={englishTitle.trim() ? 0.9 : 0.4} charDelay={0.05} />
          </p>
        </div>
      </div>
    </div>
  )
}

// Line Expand Divider Section Component - 선 확장 애니메이션
function LineExpandDividerSection() {
  const { ref, isVisible } = useScrollAnimation()

  return (
    <div ref={ref} className="line-expand-divider">
      <div className="line-expand-wrapper">
        <div
          className="line-expand-left"
          style={{
            width: isVisible ? '50%' : '0%',
            opacity: isVisible ? 1 : 0,
            transition: 'all 1.1s cubic-bezier(0.22, 1, 0.36, 1)-out 0.3s',
          }}
        />
        <div
          className="line-expand-center"
          style={{
            opacity: isVisible ? 1 : 0,
            transform: isVisible ? 'scale(1)' : 'scale(0)',
            transition: 'all 0.8s ease-out',
          }}
        />
        <div
          className="line-expand-right"
          style={{
            width: isVisible ? '50%' : '0%',
            opacity: isVisible ? 1 : 0,
            transition: 'all 1.1s cubic-bezier(0.22, 1, 0.36, 1)-out 0.3s',
          }}
        />
      </div>
    </div>
  )
}

// Parent Intro Section Component - 부모님 소개 섹션
function ParentIntroSection({
  parentNames,
  childOrder,
  childName,
  images,
  imageSettings,
  message,
  side,
  fonts,
  themeColors,
  textStyle,
}: {
  parentNames: string // "전아빠, 김엄마의"
  childOrder: string // "첫째"
  childName: string // "해온"
  images: string[]
  imageSettings?: { scale?: number; positionX?: number; positionY?: number; cropX?: number; cropY?: number; cropWidth?: number; cropHeight?: number }[]
  message: string
  side: 'groom' | 'bride'
  fonts: FontConfig
  themeColors: ColorConfig
  textStyle?: { lineHeight?: number; textAlign?: 'left' | 'center' | 'right' }
}) {
  const { ref, isVisible } = useScrollAnimation()
  const [currentSlide, setCurrentSlide] = useState(0)
  const autoVisible = useVisible(ref, images.length > 1, 0.25)

  // 2장 이상일 때 자동 슬라이드 — 화면에 보이는 동안만 (도착하면 첫 사진부터)
  useEffect(() => {
    if (images.length <= 1 || !autoVisible) return

    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % images.length)
    }, 4000) // 4초마다 전환

    return () => clearInterval(interval)
  }, [images.length, autoVisible])

  const sideLabel = side === 'groom' ? '아들' : '딸'

  return (
    <div
      ref={ref}
      className="py-16"
      style={{ background: '#ffffff' }}
    >
      {/* Title */}
      <div className="mb-8 px-6" style={{ textAlign: textStyle?.textAlign || (side === 'groom' ? 'left' : 'right') }}>
        <p
          className="typo-caption sc-if10 mb-2"
          style={{ color: themeColors.gray, fontFamily: fonts.body }}
        >
          <StaggeredText text={parentNames} isVisible={isVisible} delay={0.2} charDelay={0.04} />
        </p>
        <p
          className="typo-title sc-tt18 font-light"
          style={{ color: themeColors.text, fontFamily: fonts.body }}
        >
          <StaggeredText text={`${childOrder === '표기안함' ? '' : childOrder + ' '}${sideLabel}, `} isVisible={isVisible} delay={0.8} charDelay={0.05} />
          <span style={{ color: themeColors.accent }}>
            <StaggeredText text={childName?.slice(1) || ''} isVisible={isVisible} delay={1.2} charDelay={0.08} />
          </span>
          <StaggeredText text=" 결혼합니다." isVisible={isVisible} delay={1.5} charDelay={0.05} />
        </p>
      </div>

      {/* Image Slider - 4:3 비율, 전체너비 */}
      <div
        className="relative w-full mb-10 overflow-hidden"
        style={{
          aspectRatio: '4/3',
          opacity: isVisible ? 1 : 0,
          transform: isVisible ? 'translateY(0)' : 'translateY(30px)',
          transition: 'opacity 1.5s ease 0.3s, transform 1.5s ease 0.3s',
        }}
      >
        {images.map((img, index) => {
          const s = imageSettings?.[index]
          const hasCrop = s?.cropWidth !== undefined && s?.cropHeight !== undefined && ((s?.cropWidth || 1) < 1 || (s?.cropHeight || 1) < 1)
          return (
            <div
              key={index}
              className="absolute inset-0 transition-opacity duration-1000"
              style={{
                opacity: currentSlide === index ? 1 : 0,
              }}
            >
              {hasCrop ? (
                <div
                  className="w-full h-full"
                  style={{
                    backgroundImage: `url(${img})`,
                    backgroundSize: `${100 / (s?.cropWidth || 1)}% ${100 / (s?.cropHeight || 1)}%`,
                    backgroundPosition: `${(s?.cropWidth || 1) >= 1 ? 0 : ((s?.cropX || 0) / (1 - (s?.cropWidth || 1))) * 100}% ${(s?.cropHeight || 1) >= 1 ? 0 : ((s?.cropY || 0) / (1 - (s?.cropHeight || 1))) * 100}%`,
                    backgroundRepeat: 'no-repeat',
                  }}
                />
              ) : (
                <img
                  src={img}
                  alt={`가족사진 ${index + 1}`}
                  className="w-full h-full object-cover"
                  style={s ? { transform: `scale(${s.scale || 1}) translate(${s.positionX || 0}%, ${s.positionY || 0}%)` } : undefined}
                />
              )}
            </div>
          )
        })}

        {/* 슬라이드 인디케이터 */}
        {images.length > 1 && (
          <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex gap-2">
            {images.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentSlide(index)}
                className="w-2 h-2 rounded-full transition-all duration-300"
                style={{
                  background: currentSlide === index ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.4)',
                  transform: currentSlide === index ? 'scale(1.2)' : 'scale(1)',
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Message */}
      <div
        className="px-6"
        style={{
          opacity: isVisible ? 1 : 0,
          transform: isVisible ? 'translateY(0)' : 'translateY(30px)',
          transition: 'opacity 1.5s ease 0.6s, transform 1.5s ease 0.6s',
        }}
      >
        <p
          className="dd-fixw typo-body sc-bd13"
          style={{
            color: themeColors.text,
            fontFamily: fonts.body,
            lineHeight: textStyle?.lineHeight || 2.0,
            textAlign: textStyle?.textAlign || (side === 'groom' ? 'left' : 'right'),
          }}
          dangerouslySetInnerHTML={{ __html: parseHighlight(message) }}
        />
      </div>
    </div>
  )
}

// Why We Chose Section Title Component
function WhyWeChoseTitleSection({
  title,
  subtitle,
  fonts,
  themeColors,
}: {
  title: string
  subtitle: string
  fonts: FontConfig
  themeColors: ColorConfig
}) {
  const { ref, isVisible } = useScrollAnimation()

  return (
    <div
      ref={ref}
      className="pb-8 px-7"
      style={{ background: '#ffffff', paddingTop: '64px' }}
    >
      <h2
        className="typo-title sc-tt18 font-light mb-2"
        style={{
          color: themeColors.text,
          fontFamily: fonts.displayKr,
        }}
      >
        <StaggeredText text={title} isVisible={isVisible} delay={0.2} charDelay={0.05} />
      </h2>
      <p
        className="typo-body sc-tt13"
        style={{
          color: themeColors.gray,
          fontFamily: fonts.body,
          opacity: isVisible ? 1 : 0,
          transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
          transition: 'opacity 1.2s cubic-bezier(0.4, 0, 0.2, 1) 1s, transform 1.2s cubic-bezier(0.4, 0, 0.2, 1) 1s',
        }}
      >
        {subtitle}
      </p>
    </div>
  )
}

// Why We Chose Section Component - 서로를 선택한 이유
function WhyWeChoseSection({
  images,
  imageSettings,
  description,
  quote,
  name,
  side,
  fonts,
  themeColors,
  textStyle,
}: {
  images: string[]
  imageSettings?: { scale: number; positionX: number; positionY: number }[]
  description: string
  quote: string
  name: string
  side: 'groom' | 'bride'
  fonts: FontConfig
  themeColors: ColorConfig
  textStyle?: { lineHeight?: number; textAlign?: 'left' | 'center' | 'right' }
}) {
  const { ref, isVisible } = useScrollAnimation()
  const sideLabel = side === 'groom' ? '신랑' : '신부'

  // 강조 텍스트 처리 (==노란하이라이트==, ~~흰색하이라이트~~, **강조색**)
  const renderDescriptionHtml = (text: string) => {
    return parseHighlight(text)
  }

  return (
    <div
      ref={ref}
      className="pb-20 px-7"
      style={{ background: '#ffffff' }}
    >
      {/* Image Slider */}
      <div
        style={{
          opacity: isVisible ? 1 : 0,
          transform: isVisible ? 'translateY(0) scale(1)' : 'translateY(40px) scale(0.98)',
          filter: isVisible ? 'blur(0px)' : 'blur(6px)',
          transition: 'opacity 1.2s cubic-bezier(0.22, 1, 0.36, 1), transform 1.2s cubic-bezier(0.22, 1, 0.36, 1), filter 1.2s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <ProfileImageSlider
          images={images}
          imageSettings={imageSettings}
          className="mb-12"
        />
      </div>

      {/* Description Card with Grid Pattern */}
      <div
        className="relative overflow-hidden"
        style={{
          opacity: isVisible ? 1 : 0,
          transform: isVisible ? 'translateY(0)' : 'translateY(35px)',
          transition: 'opacity 1.6s cubic-bezier(0.4, 0, 0.2, 1) 0.3s, transform 1.6s cubic-bezier(0.4, 0, 0.2, 1) 0.3s',
        }}
      >
        {/* Grid Pattern Background */}
        <div
          className="absolute inset-0"
          style={{
            background: themeColors.cardBg,
            backgroundImage: `
              linear-gradient(to right, ${themeColors.text}08 1px, transparent 1px),
              linear-gradient(to bottom, ${themeColors.text}08 1px, transparent 1px)
            `,
            backgroundSize: '24px 24px',
            border: `1px solid ${themeColors.text}20`,
          }}
        />

        {/* Content */}
        <div className="relative py-10 px-6">
          <p
            className="dd-fixw typo-body sc-bd13"
            style={{
              color: themeColors.text,
              fontFamily: fonts.body,
              lineHeight: textStyle?.lineHeight || 2.2,
              textAlign: textStyle?.textAlign || 'center',
            }}
            dangerouslySetInnerHTML={{ __html: renderDescriptionHtml(description) }}
          />
        </div>
      </div>

      {/* Quote Section */}
      <div
        className={`mt-20 ${side === 'groom' ? 'text-right' : 'text-left'}`}
      >
        {/* Quote Text - Word by Word */}
        <p
          className="typo-title sc-bd18 mb-4"
          style={{
            color: themeColors.text,
            fontFamily: fonts.displayKr,
          }}
        >
          <span
            style={{
              opacity: isVisible ? 0.4 : 0,
              transition: 'opacity 0.8s ease-out',
            }}
          >
            &ldquo;
          </span>
          {quote.split(' ').map((word, index) => (
            <span
              key={index}
              style={{
                display: 'inline-block',
                opacity: isVisible ? 1 : 0,
                transform: isVisible ? 'translateY(0)' : 'translateY(15px)',
                transition: `opacity 1.2s ease-out ${0.5 + index * 0.7}s, transform 1.2s ease-out ${0.5 + index * 0.7}s`,
                marginRight: '0.3em',
              }}
            >
              {word}
            </span>
          ))}
          <span
            style={{
              opacity: isVisible ? 0.4 : 0,
              transition: `opacity 0.8s ease-out ${0.3 + quote.split(' ').length * 0.4}s`,
            }}
          >
            &rdquo;
          </span>
        </p>

        {/* Attribution - Signature Style */}
        <p
          className="typo-caption sc-if10"
          style={{ fontFamily: fonts.displayKr }}
        >
          <span
            className={`signature-text ${isVisible ? 'revealed' : ''}`}
            style={{ color: themeColors.gray }}
          >
            {sideLabel} {name}
          </span>
        </p>
      </div>
    </div>
  )
}

// Profile Section Component - with animated underline label
function ProfileSection({
  profile,
  fonts,
  themeColors: themeColorsRaw,
  bgColor,
  textStyle,
}: {
  profile: { images: string[]; imageSettings?: { scale: number; positionX: number; positionY: number }[]; aboutLabel: string; subtitle: string; intro: string; tag?: string }
  fonts: FontConfig
  themeColors: ColorConfig
  bgColor: string
  textStyle?: { lineHeight?: number; textAlign?: 'left' | 'center' | 'right' }
}) {
  const { ref, isVisible } = useScrollAnimation()
  // 섹션 배경이 어두우면 본문 글자를 밝게 (밝은 배경은 그대로)
  const onDark = isDarkColor(bgColor)
  const themeColors = readableOn(themeColorsRaw, bgColor)
  const [labelRevealed, setLabelRevealed] = useState(false)

  useEffect(() => {
    if (isVisible) {
      // Delay underline animation slightly after section becomes visible
      const timer = setTimeout(() => setLabelRevealed(true), 300)
      return () => clearTimeout(timer)
    }
  }, [isVisible])

  return (
    <div
      ref={ref}
      className="px-7 py-10"
      style={{ ...texBg(themeColors.texture, bgColor) }}
    >
      <div
        style={{
          opacity: isVisible ? 1 : 0,
          transform: isVisible ? 'translateY(0)' : 'translateY(30px)',
          transition: 'opacity 1.1s cubic-bezier(0.22, 1, 0.36, 1), transform 1.1s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <ProfileImageSlider
          images={profile.images}
          imageSettings={profile.imageSettings}
          className="mb-10"
        />
      </div>
      <div className="text-center mb-8">
        <p
          className={`profile-label-animated typo-caption mb-1.5 ${labelRevealed ? 'revealed' : ''}`}
          style={{
            fontFamily: fonts.display,
            color: themeColors.gray,
            opacity: isVisible ? 1 : 0,
            transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
            transition: 'opacity 1.1s cubic-bezier(0.22, 1, 0.36, 1) 0.5s, transform 1.1s cubic-bezier(0.22, 1, 0.36, 1) 0.5s',
          }}
        >
          {profile.aboutLabel}
        </p>
        <p
          className="typo-caption"
          style={{
            color: onDark ? themeColors.gray : '#999',
            opacity: isVisible ? 1 : 0,
            transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
            transition: 'opacity 1.1s cubic-bezier(0.22, 1, 0.36, 1) 1s, transform 1.1s cubic-bezier(0.22, 1, 0.36, 1) 1s',
          }}
        >
          {profile.subtitle}
        </p>
      </div>
      <div
        className="dd-fixw typo-body"
        style={{
          fontFamily: fonts.displayKr,
          color: themeColors.text,
          lineHeight: textStyle?.lineHeight || 2.2,
          textAlign: textStyle?.textAlign || 'left',
          opacity: isVisible ? 1 : 0,
          transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
          transition: 'opacity 1.1s cubic-bezier(0.22, 1, 0.36, 1) 1.5s, transform 1.1s cubic-bezier(0.22, 1, 0.36, 1) 1.5s',
        }}
        dangerouslySetInnerHTML={{ __html: parseHighlight(profile.intro) }}
      />
      {profile.tag && (
        <div style={{ textAlign: textStyle?.textAlign || 'left' }}>
        <div
          className="inline-flex items-center gap-1.5 mt-5 px-3.5 py-2 rounded-md typo-caption"
          style={{
            background: onDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.03)',
            color: onDark ? themeColors.gray : '#777',
            opacity: isVisible ? 1 : 0,
            transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
            transition: 'opacity 1.1s cubic-bezier(0.22, 1, 0.36, 1) 2s, transform 1.1s cubic-bezier(0.22, 1, 0.36, 1) 2s',
          }}
        >
          &#9829; {profile.tag}
        </div>
        </div>
      )}
    </div>
  )
}

// Info Block Component - with animated underline
function InfoBlock({
  title,
  content,
  buttonText,
  buttonUrl,
  fonts,
  themeColors,
  textAlign = 'left',
}: {
  title: string
  content: string
  buttonText?: string
  buttonUrl?: string
  fonts: FontConfig
  themeColors: ColorConfig
  textAlign?: 'left' | 'center' | 'right'
}) {
  const { ref, isVisible } = useScrollAnimation()
  const [titleRevealed, setTitleRevealed] = useState(false)

  useEffect(() => {
    if (isVisible) {
      const timer = setTimeout(() => setTitleRevealed(true), 300)
      return () => clearTimeout(timer)
    }
  }, [isVisible])

  return (
    <div
      ref={ref}
      className="px-6 py-6 mb-4"
      style={{
        background: '#ffffff',
        boxShadow: '0 2px 8px rgba(0,0,0,0.04), 0 8px 24px rgba(0,0,0,0.06), 0 16px 32px rgba(0,0,0,0.04)',
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
        transition: 'opacity 0.6s ease, transform 0.6s ease',
      }}
    >
      {/* Title with divider */}
      <div className="mb-4" style={{ textAlign }}>
        <h4
          className="typo-body sc-tt13"
          style={{ fontFamily: fonts.displayKr, color: themeColors.text, fontWeight: 600 }}
        >
          {title}
        </h4>
        <div
          className="mt-2"
          style={{
            width: '100%',
            height: 1,
            background: themeColors.accent,
            opacity: 0.4,
          }}
        />
      </div>

      {/* Content */}
      <p
        className="dd-fixw typo-body sc-bd13 leading-[1.8]"
        style={{ color: '#666', textAlign }}
        dangerouslySetInnerHTML={{ __html: parseHighlight(content) }}
      />

      {/* Optional Button */}
      {buttonText && buttonUrl && (
        <div>
          <button
            onClick={() => window.open(buttonUrl, '_blank')}
            className="mt-4 w-full px-5 py-3 typo-caption transition-all hover:opacity-80"
            style={{
              background: themeColors.primary,
              color: '#fff',
            }}
          >
            {buttonText}
          </button>
        </div>
      )}
    </div>
  )
}

// Interview Section Component - with animated underline
function InterviewSection({
  interview,
  fonts,
  themeColors: themeColorsRaw,
  bgColor,
  textStyle,
}: {
  interview: { question?: string; answer?: string; images?: string[] }
  fonts: FontConfig
  themeColors: ColorConfig
  bgColor: string
  textStyle?: { lineHeight?: number; textAlign?: 'left' | 'center' | 'right' }
}) {
  const { ref, isVisible } = useScrollAnimation()
  // 섹션 배경이 어두우면 본문 글자를 밝게 (밝은 배경은 그대로)
  const themeColors = readableOn(themeColorsRaw, bgColor)
  const [titleRevealed, setTitleRevealed] = useState(false)

  useEffect(() => {
    if (isVisible) {
      const timer = setTimeout(() => setTitleRevealed(true), 300)
      return () => clearTimeout(timer)
    }
  }, [isVisible])

  return (
    <div
      ref={ref}
      className="px-7 py-10"
      style={{ ...texBg(themeColors.texture, bgColor) }}
    >
      {/* Images - Auto Slide for 2+ images */}
      <div
        style={{
          opacity: isVisible ? 1 : 0,
          transform: isVisible ? 'translateY(0)' : 'translateY(30px)',
          transition: 'opacity 1.1s cubic-bezier(0.22, 1, 0.36, 1), transform 1.1s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {interview.images && interview.images.length > 0 ? (
          <ProfileImageSlider
            images={interview.images.slice(0, 2)}
            imageSettings={(interview as any).imageSettings?.slice(0, 2) || []}
            className="mb-8"
          />
        ) : (
          <div className="w-full aspect-[4/5] rounded-xl mb-8 bg-gray-100 flex items-center justify-center">
            <span className="text-gray-400 text-sm">Interview Image</span>
          </div>
        )}
      </div>

      {/* Question with animated underline */}
      {interview.question && (
        <div
          className="text-center mb-5"
          style={{
            opacity: isVisible ? 1 : 0,
            transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
            transition: 'opacity 1.1s cubic-bezier(0.22, 1, 0.36, 1) 0.5s, transform 1.1s cubic-bezier(0.22, 1, 0.36, 1) 0.5s',
          }}
        >
          <p
            className={`profile-label-animated typo-body sc-tt13 font-light inline-block whitespace-pre-line ${titleRevealed ? 'revealed' : ''}`}
            style={{ fontFamily: fonts.displayKr, color: themeColors.text }}
          >
            {interview.question}
          </p>
        </div>
      )}

      {/* Answer */}
      {interview.answer && (
        <p
          className="dd-fixw typo-body sc-bd13"
          style={{
            fontFamily: fonts.displayKr,
            color: themeColors.text,
            lineHeight: textStyle?.lineHeight || 2.0,
            textAlign: textStyle?.textAlign || 'left',
            opacity: isVisible ? 1 : 0,
            transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
            transition: 'opacity 1.1s cubic-bezier(0.22, 1, 0.36, 1) 1.5s, transform 1.1s cubic-bezier(0.22, 1, 0.36, 1) 1.5s',
          }}
          dangerouslySetInnerHTML={{ __html: parseHighlight(interview.answer) }}
        />
      )}
    </div>
  )
}

// Story Section Component - matching original template
function StorySection({
  story,
  fonts,
  themeColors: themeColorsRaw,
}: {
  story: { date?: string; title?: string; desc?: string; images?: string[] }
  fonts: FontConfig
  themeColors: ColorConfig
}) {
  const { ref, isVisible } = useScrollAnimation()
  // 섹션 배경이 어두우면 본문 글자를 밝게 (밝은 배경은 그대로)
  const onDark = isDarkColor(themeColorsRaw.sectionBg)
  const themeColors = readableOn(themeColorsRaw, themeColorsRaw.sectionBg)

  return (
    <div
      ref={ref}
      className={`story-section ${isVisible ? 'in-view' : ''}`}
      style={{
        padding: '40px 28px',
        ...texBg(themeColors.texture, themeColors.sectionBg),
        textAlign: 'center'
      }}
    >
      {story.date && (
        <p
          className="story-date"
          style={{
            fontFamily: fonts.display,
            fontSize: '10px',
            fontWeight: 300,
            letterSpacing: '2px',
            color: themeColors.gray,
            marginBottom: '12px'
          }}
        >
          {story.date}
        </p>
      )}

      {story.title && (
        <p
          className="story-title font-light"
          style={{
            fontFamily: fonts.displayKr,
            fontSize: '15px',
            color: themeColors.text,
            marginBottom: '12px'
          }}
        >
          {story.title}
        </p>
      )}

      {story.desc && (
        <p
          className="dd-fixw story-desc"
          style={{
            fontSize: '13px',
            fontWeight: 300,
            color: onDark ? themeColors.gray : '#777',
            lineHeight: 1.6,
            marginBottom: '28px'
          }}
          dangerouslySetInnerHTML={{ __html: parseHighlight(story.desc) }}
        />
      )}

      {story.images && story.images.length > 0 && (
        <div
          className="story-photos"
          style={{
            display: 'grid',
            gridTemplateColumns: story.images.length === 1 ? '1fr' : '1fr 1fr',
            gap: '12px'
          }}
        >
          {story.images.slice(0, 2).map((img, i) => {
            const imgSettings = (story as any).imageSettings?.[i] || { scale: 1, positionX: 0, positionY: 0 }
            return (
              <div
                key={i}
                style={{
                  aspectRatio: '1',
                  backgroundColor: '#f5f5f5',
                  borderRadius: '8px',
                  overflow: 'hidden'
                }}
              >
                {img ? (
                  <div className="w-full h-full" style={{ transform: isVisible ? 'scale(1)' : 'scale(1.06)', transition: 'transform 3.5s cubic-bezier(0.22, 1, 0.36, 1)' }}>
                    <CroppedImageDiv
                      src={img}
                      crop={imgSettings}
                      className="w-full h-full"
                    />
                  </div>
                ) : (
                  <div className="w-full h-full" />
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ===== YouTube Lite Section (thumbnail + click to play) =====
function YouTubeLiteSectionFamily({ youtube, themeColors: themeColorsRaw, sectionBg, onPlay, onStop }: { youtube: any; themeColors: any; sectionBg: string; onPlay?: () => void; onStop?: () => void }) {
  if (!youtube?.enabled || !youtube?.url) return null
  const themeColors = readableOn(themeColorsRaw, sectionBg) // 어두운 섹션 배경이면 글자 밝게

  const match = youtube.url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|youtube\.com\/live\/)([a-zA-Z0-9_-]+)/)
  const videoId = match?.[1]
  if (!videoId) return null

  return (
    <AnimatedSection className="px-5 py-12" style={{ ...texBg(themeColors.texture, sectionBg) }}>
      {youtube.title && (
        <p className="text-[10px] sc-tt10 font-light text-center mb-6" style={{ color: themeColors.gray, letterSpacing: '4px' }}>{(youtube.title as string).toUpperCase()}</p>
      )}
      <div className="aspect-video rounded-lg overflow-hidden">
        <YouTubeLite videoId={videoId} onPlay={onPlay} onStop={onStop} />
      </div>
    </AnimatedSection>
  )
}

// Anniversary Counter Section Component with Sequential Animation
function AnniversaryCounterSection({
  startDate,
  closingText,
  fonts,
  themeColors: themeColorsRaw,
}: {
  startDate: string
  closingText?: string
  fonts: FontConfig
  themeColors: ColorConfig
}) {
  const { ref, isVisible } = useScrollAnimation()
  // 섹션 배경이 어두우면 본문 글자를 밝게 (밝은 배경은 그대로)
  const onDark = isDarkColor(themeColorsRaw.sectionBg)
  const themeColors = readableOn(themeColorsRaw, themeColorsRaw.sectionBg)
  const anniversary = calculateAnniversary(startDate)
  const displayClosingText = closingText || '그리고 이제 드디어 부르는 서로의 이름에\n\'신랑\', \'신부\'라는 호칭을 담습니다.'

  return (
    <div
      ref={ref}
      className={`anniversary-counter ${isVisible ? 'in-view' : ''}`}
      style={{
        padding: '40px 28px',
        textAlign: 'center',
        ...texBg(themeColors.texture, onDark ? themeColors.sectionBg : `linear-gradient(180deg, ${themeColors.sectionBg} 0%, ${themeColors.cardBg} 100%)`)
      }}
    >
      {/* 3-column numbers */}
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'baseline', gap: '32px', marginBottom: '40px' }}>
        <div className="counter-item" style={{ textAlign: 'center' }}>
          <p style={{ fontFamily: fonts.displayKr, fontSize: '16px', fontWeight: 400, color: themeColors.text }}>
            {anniversary.days.toLocaleString()}
            <span style={{ fontSize: '10px', fontWeight: 300, marginLeft: '2px', color: themeColors.gray }}>일</span>
          </p>
        </div>
        <div className="counter-item" style={{ textAlign: 'center' }}>
          <p style={{ fontFamily: fonts.displayKr, fontSize: '16px', fontWeight: 400, color: themeColors.text }}>
            {anniversary.weeks.toLocaleString()}
            <span style={{ fontSize: '10px', fontWeight: 300, marginLeft: '2px', color: themeColors.gray }}>주</span>
          </p>
        </div>
        <div className="counter-item" style={{ textAlign: 'center' }}>
          <p style={{ fontFamily: fonts.displayKr, fontSize: '16px', fontWeight: 400, color: themeColors.text }}>
            {anniversary.yearsMonths}
          </p>
        </div>
      </div>

      {/* Divider */}
      <div
        className="counter-divider"
        style={{
          width: '1px',
          height: '20px',
          margin: '0 auto 28px',
          background: themeColors.divider
        }}
      />

      {/* Closing Message */}
      <p
        className="dd-fixw counter-text"
        style={{
          fontFamily: fonts.displayKr,
          fontSize: '13px',
          fontWeight: 300,
          lineHeight: 1.6,
          color: themeColors.gray
        }}
        dangerouslySetInnerHTML={{ __html: parseHighlight(displayClosingText) }}
      />
    </div>
  )
}

// Color themes
type ColorTheme = 'classic-rose' | 'modern-black' | 'romantic-blush' | 'nature-green' | 'luxury-navy' | 'sunset-coral' | 'custom'
interface ColorConfig { primary: string; secondary: string; accent: string; background: string; sectionBg: string; cardBg: string; divider: string; text: string; gray: string; highlight?: string; texture?: BgTextureLayers | null }

const colorThemes: Record<ColorTheme, ColorConfig> = {
  'classic-rose': { primary: '#C41050', secondary: '#B8956A', accent: '#B8956A', background: '#FFF8F5', sectionBg: '#FFE8E8', cardBg: '#FFFFFF', divider: '#d4b896', text: '#3d3d3d', gray: '#555555' },
  'modern-black': { primary: '#111111', secondary: '#555555', accent: '#111111', background: '#FFFFFF', sectionBg: '#F1F3F5', cardBg: '#FFFFFF', divider: '#CCCCCC', text: '#3d3d3d', gray: '#555555', highlight: '#888888' },
  'romantic-blush': { primary: '#A67A7A', secondary: '#8a7068', accent: '#8a7068', background: '#FDF8F6', sectionBg: '#F8EFEC', cardBg: '#FFFFFF', divider: '#D4C4BC', text: '#3d3d3d', gray: '#555555' },
  'nature-green': { primary: '#3A5A3A', secondary: '#6A7A62', accent: '#5A7A52', background: '#F5F7F4', sectionBg: '#EBF0E8', cardBg: '#FFFFFF', divider: '#A8B5A0', text: '#3d3d3d', gray: '#555555', highlight: '#5A8A52' },
  'luxury-navy': { primary: '#0f2035', secondary: '#8A6A3A', accent: '#8A6A3A', background: '#F8F9FA', sectionBg: '#E8ECF0', cardBg: '#FFFFFF', divider: '#C9A96E', text: '#3d3d3d', gray: '#555555', highlight: '#8A6A3A' },
  'sunset-coral': { primary: '#B85040', secondary: '#B88060', accent: '#B8683A', background: '#FFFAF7', sectionBg: '#FFEEE5', cardBg: '#FFFFFF', divider: '#E8A87C', text: '#3d3d3d', gray: '#555555' },
  'custom': { primary: '#C41050', secondary: '#C41050', accent: '#C41050', background: '#FFFFFF', sectionBg: '#D5D8DC', cardBg: '#FFFFFF', divider: '#E0E0E0', text: '#3d3d3d', gray: '#555555' },
}

// Font styles
type FontStyle = 'classic' | 'modern' | 'romantic' | 'contemporary' | 'luxury' | 'gulim' | 'adulthand' | 'neathand' | 'roundhand' | 'roundgothic' | 'suit' | 'myungjo' | 'dandi'
interface FontConfig { display: string; displayKr: string; body: string }

const fontStyles: Record<FontStyle, FontConfig> = {
  classic: { display: "'Cinzel', serif", displayKr: "'Ridibatang', serif", body: "'Ridibatang', serif" },
  modern: { display: "'Montserrat', sans-serif", displayKr: "'Pretendard', sans-serif", body: "'Pretendard', sans-serif" },
  romantic: { display: "'Montserrat', sans-serif", displayKr: "'Okticon', serif", body: "'Okticon', serif" },
  contemporary: { display: "'Cinzel', serif", displayKr: "'JeonnamEducationBarun', sans-serif", body: "'JeonnamEducationBarun', sans-serif" },
  luxury: { display: "'EB Garamond', serif", displayKr: "'ELandChoice', serif", body: "'ELandChoice', serif" },
  gulim: { display: "'EB Garamond', serif", displayKr: "'JoseonGulim', serif", body: "'JoseonGulim', serif" },
  adulthand: { display: "'Montserrat', sans-serif", displayKr: "'GangwonEducationModuche', sans-serif", body: "'GangwonEducationModuche', sans-serif" },
  neathand: { display: "'Montserrat', sans-serif", displayKr: "'OmuDaye', sans-serif", body: "'OmuDaye', sans-serif" },
  roundhand: { display: "'Montserrat', sans-serif", displayKr: "'OngleipKonkon', sans-serif", body: "'OngleipKonkon', sans-serif" },
  roundgothic: { display: "'Montserrat', sans-serif", displayKr: "'NanumSquareRound', sans-serif", body: "'NanumSquareRound', sans-serif" },
  suit: { display: "'Montserrat', sans-serif", displayKr: "'Suit', sans-serif", body: "'Suit', sans-serif" },
  myungjo: { display: "'Montserrat', sans-serif", displayKr: "'ChosunIlboMyungjo', serif", body: "'ChosunIlboMyungjo', serif" },
  dandi: { display: "'Montserrat', sans-serif", displayKr: "'BusanDandiMyeongjo', serif", body: "'BusanDandiMyeongjo', serif" },
}

// Mock invitation data
const mockInvitation = {
  id: 'demo-invitation-id',
  colorTheme: 'classic-rose' as ColorTheme,
  fontStyle: 'romantic' as FontStyle,
  accentTextColor: undefined as string | undefined,
  bodyTextColor: undefined as string | undefined,
  highlightColor: undefined as string | undefined,
  whyWeChoseTextStyle: undefined as { lineHeight?: number; textAlign?: 'left' | 'center' | 'right' } | undefined,

  groom: {
    name: '한지훈',
    phone: '010-1234-5678',
    father: { name: '한영수', phone: '010-1111-2222', deceased: false },
    mother: { name: '김미경', phone: '010-3333-4444', deceased: false },
    bank: { bank: '신한은행', account: '110-123-456789', holder: '한지훈', enabled: true },
    profile: {
      images: ['/demo/groom1.jpg', '/demo/groom2.jpg'],
      imageSettings: [
        { scale: 1, positionX: 0, positionY: 0 },
        { scale: 1, positionX: 0, positionY: 0 },
      ],
      aboutLabel: 'ABOUT GROOM',
      subtitle: '신부가 소개하는 신랑',
      intro: '처음 만났을 때부터 따뜻한 미소가 인상적이었던 사람.\n항상 제 이야기에 귀 기울여주고, 힘들 때 묵묵히 곁에 있어주는 든든한 사람입니다.\n\n요리를 좋아하고, 주말마다 새로운 레시피에 도전하는 모습이 참 사랑스러워요.',
      tag: '세상에서 가장 따뜻한 사람',
    },
  },
  bride: {
    name: '윤서연',
    phone: '010-5678-1234',
    father: { name: '윤정호', phone: '010-5555-6666', deceased: false },
    mother: { name: '이선영', phone: '010-7777-8888', deceased: false },
    bank: { bank: '국민은행', account: '123-45-678901', holder: '윤서연', enabled: true },
    profile: {
      images: ['/demo/bride1.jpg', '/demo/bride2.jpg'],
      imageSettings: [
        { scale: 1, positionX: 0, positionY: 0 },
        { scale: 1, positionX: 0, positionY: 0 },
      ],
      aboutLabel: 'ABOUT BRIDE',
      subtitle: '신랑이 소개하는 신부',
      intro: '밝은 웃음소리가 참 예쁜 사람.\n제가 지칠 때마다 힘이 되어주고, 작은 것에도 감사할 줄 아는 따뜻한 마음의 소유자입니다.\n\n그림 그리기를 좋아하고, 가끔 저를 위해 그려주는 그림들이 우리 집의 보물이에요.',
      tag: '매일 웃게 해주는 사람',
    },
  },

  wedding: {
    date: '2025-05-24',
    time: '14:00',
    timeDisplay: '오후 2시',
    dayOfWeek: '토요일',
    title: 'OUR WEDDING',
    showDate: true,
    showVenue: true,
    venue: {
      name: '더채플앳청담',
      hall: '루체홀 5층',
      address: '서울특별시 강남구 청담동 123-45',
      hideHall: false,
    },
    directions: {
      car: '네비게이션: 더채플앳청담 또는 서울시 강남구 청담동 123-45\n주차: 건물 지하 1~3층 주차장 이용 가능 (3시간 무료)',
      publicTransport: '[지하철]\n압구정로데오역 5번 출구 도보 10분\n청담역 9번 출구 도보 15분\n\n[버스]\n간선: 146, 301, 401\n지선: 3422, 4412',
      train: '',
      expressBus: '',
      shuttle: '',
      extraInfoEnabled: false,
      extraInfoText: '',
    },
  },

  relationship: {
    startDate: '2020-03-15',
    stories: [
      {
        date: '2020.03',
        title: '운명처럼 다가온 만남',
        desc: '친구의 소개로 처음 만났던 그 날,\n어색한 인사를 나누며 시작된 우리의 이야기.\n카페에서 나눈 세 시간의 대화가\n우리 사랑의 첫 페이지가 되었습니다.',
        images: ['/sample/story1-1.png', '/sample/story1-2.png'],
      },
      {
        date: '2022.12',
        title: '함께한 첫 해외여행',
        desc: '제주도부터 시작해 일본, 유럽까지.\n함께 떠난 여행에서 서로를 더 깊이 알게 되었고,\n어떤 상황에서도 함께라면 즐거울 수 있다는 걸 깨달았습니다.',
        images: ['/sample/story2-1.png', '/sample/story2-2.png'],
      },
      {
        date: '2024.09',
        title: '프러포즈',
        desc: '우리가 처음 만났던 그 카페에서,\n떨리는 마음으로 건넨 반지와 함께\n평생을 약속했습니다.',
        images: ['/sample/story3-1.jpeg', '/sample/story3-2.png'],
      },
    ],
    closingText: '그리고 이제 드디어 부르는 서로의 이름에\n\'신랑\', \'신부\'라는 호칭을 담습니다.',
  },

  content: {
    greeting: '서로 다른 길을 걸어온 두 사람이\n이제 같은 길을 함께 걸어가려 합니다.\n\n저희의 새로운 시작을\n축복해 주시면 감사하겠습니다.\n\n귀한 걸음 하시어\n자리를 빛내주세요.',
    quote: {
      text: '사랑한다는 것은\n같은 방향을 바라보는 것이다.',
      author: '생텍쥐페리',
      hideAuthor: false,
    },
    thankYou: {
      title: 'THANK YOU',
      message: '바쁘신 와중에도 저희의 결혼을\n축하해 주셔서 진심으로 감사드립니다.\n\n여러분의 축복을 마음에 새기며\n서로 아끼고 사랑하며 살겠습니다.',
      sign: '지훈 & 서연 올림',
    },
    interviews: [
      {
        question: '상대방의 첫인상은 어땠나요?',
        answer: '처음 본 순간, 이 사람이다 싶었어요. 말로 설명하기 어려운 느낌이었는데, 대화를 나눌수록 확신이 들었습니다. 서로의 눈을 바라보며 웃던 그 순간을 잊을 수 없어요.',
        images: ['/sample/interview1-1.png', '/sample/interview1-2.png'],
        bgClass: 'pink-bg',
      },
      {
        question: '결혼을 결심하게 된 계기는?',
        answer: '함께 있을 때 가장 나다울 수 있었어요. 아무리 힘든 일이 있어도 이 사람 곁에 있으면 괜찮아지더라구요. 평생 이 사람과 함께라면 어떤 일이든 해낼 수 있을 것 같았습니다.',
        images: ['/sample/interview2-1.png', '/sample/interview2-2.png'],
        bgClass: 'white-bg',
      },
      {
        question: '앞으로의 결혼생활 계획은?',
        answer: '서로를 존중하고 배려하며 살고 싶어요. 작은 일상에서도 감사함을 잊지 않고, 함께 웃으며 나이 들어가고 싶습니다. 무엇보다 서로의 꿈을 응원하는 부부가 되고 싶어요.',
        images: ['/sample/interview3-1.png', '/sample/interview3-2.png'],
        bgClass: 'pink-bg',
      },
    ],
    guestbookQuestions: [
      '두 사람에게 해주고 싶은 말은?',
      '결혼생활에서 가장 중요한 건?',
      '두 사람의 첫인상은 어땠나요?',
    ],
    guestbookShowQuestion: true,
    info: {
      dressCode: { title: '드레스코드', content: '단정한 복장으로 와주세요.\n흰색 계열 의상은 피해주시면 감사하겠습니다.', enabled: true },
      photoShare: { title: '사진 공유', content: '결혼식 사진을 공유해주세요!', buttonText: '사진 공유하기', url: '', enabled: false },
      photoBooth: { title: '포토부스', content: '로비에서 포토부스를 즐겨보세요!', enabled: false },
      flowerChild: { title: '화동 안내', content: '귀여운 화동이 함께합니다.\n화동: 김예은 (5세)', enabled: true },
      flowerGift: { title: '꽃 답례품 안내', content: '참석해주신 분들께\n감사의 마음을 담아\n작은 꽃다발을 준비했습니다.', enabled: true },
      wreath: { title: '화환 안내', content: '', enabled: false },
      shuttle: { title: '셔틀버스 안내', content: '강남역 10번 출구 앞\n13:00 / 13:30 / 14:00\n\n잠실역 8번 출구 앞\n13:00 / 13:30', enabled: true },
      reception: { title: '피로연 안내', content: '', enabled: false },
      customItems: [] as { id: string; title: string; content: string; enabled: boolean }[],
      itemOrder: ['dressCode', 'photoBooth', 'photoShare', 'flowerGift', 'flowerChild', 'wreath', 'shuttle', 'reception'],
      textAlign: 'left' as 'left' | 'center' | 'right' | undefined,
    },
  },

  gallery: {
    images: [
      '/demo/gallery1.jpg',
      '/demo/gallery2.jpg',
      '/demo/gallery3.jpg',
      '/demo/gallery4.jpg',
      '/demo/gallery5.jpg',
      '/demo/gallery6.jpg',
    ],
    zoomEnabled: false as boolean | undefined,
  },

  media: {
    coverImage: '/demo/cover.jpg',
    coverImageSettings: undefined as { scale?: number; positionX?: number; positionY?: number; cropX?: number; cropY?: number; cropWidth?: number; cropHeight?: number } | undefined,
    infoImage: '/demo/info.jpg',
    bgm: '/samples/parents/wedding-bgm.mp3',
  },

  rsvpEnabled: true,
  rsvpDeadline: '2025-05-17',
  rsvpAllowGuestCount: true,
  rsvpMealOption: false,
  rsvpShuttleOption: false,
  rsvpAfterPartyOption: false,
  rsvpOptionTitles: undefined as { meal?: string; shuttle?: string; afterParty?: string } | undefined,
  rsvpNotice: '',
  rsvpPhoneOption: false,
  rsvpSideDetail: false,
  rsvpSideDetailOptions: undefined as { groomSelf?: boolean; groomFather?: boolean; groomMother?: boolean; brideSelf?: boolean; brideFather?: boolean; brideMother?: boolean } | undefined,
  rsvpMessagePlaceholder: '',

  // 고인 표시 스타일
  deceasedDisplayStyle: 'flower',

  profileTextStyle: undefined as { lineHeight: number; textAlign: 'left' | 'center' | 'right' } | undefined,
  interviewTextStyle: undefined as { lineHeight: number; textAlign: 'left' | 'center' | 'right' } | undefined,
  parentIntroTextStyle: undefined as { lineHeight: number; textAlign: 'left' | 'center' | 'right' } | undefined,

  // Section visibility toggles
  sectionVisibility: {
    coupleProfile: true,
    ourStory: true,
    interview: true,
    guidance: true,
    bankAccounts: true,
    guestbook: true,
    parentNames: true,
  },

  // Design settings
  design: {
    introAnimation: 'fade-in' as const,
    coverTitle: 'OUR WEDDING',
    sectionDividers: {
      invitation: 'INVITATION',
      ourStory: 'OUR STORY',
      aboutUs: 'ABOUT US',
      interview: 'INTERVIEW',
      gallery: 'GALLERY',
      information: 'INFORMATION',
      location: 'LOCATION',
      rsvp: 'RSVP',
      thankYou: 'THANK YOU',
      guestbook: 'GUESTBOOK',
    },
  },

  // Background music settings
  bgm: {
    enabled: true,
    url: '/samples/parents/wedding-bgm.mp3',
    autoplay: true,
    startPage: 'main' as 'intro' | 'invitation' | 'main',
    showNotification: false,
    notificationText: '' as string | undefined,
  },

  // Intro animation settings
  intro: getDefaultIntroSettings('cinematic'),

  // Guidance section
  guidance: {
    enabled: true,
    title: '행복한 시간을 위한 안내',
    content: '',
    image: '/sample/info.png',
    imageSettings: { scale: 1, positionX: 0, positionY: 0 },
  },
  ddayPopup: undefined as import('@/lib/ddayPopupTypes').DdayPopupData | undefined,
  galleryDisplayStyle: undefined as 'grid' | 'slide' | 'feature' | 'custom' | undefined,
  galleryCustomAspect: undefined as 'landscape' | 'portrait' | 'mixed' | undefined,
  galleryRowPattern: undefined as number[] | undefined,
  galleryShowMoreRow: undefined as number | undefined,
  galleryLightboxVariant: undefined as number | undefined,
  galleryLightboxEnabled: undefined as boolean | undefined,
}

// Guest info type
interface GuestInfo {
  id: string
  name: string
  relation: string | null
  honorific: string
  introGreeting: string | null
  customMessage: string | null
}

// Props interface for InvitationClient
interface InvitationClientProps {
  invitation: Invitation
  content: InvitationContent | null
  isPaid: boolean
  isPreview?: boolean
  overrideColorTheme?: string
  overrideFontStyle?: string
  skipIntro?: boolean
  guestInfo?: GuestInfo | null
  isSample?: boolean
  onIntroScreenChange?: (screen: 'cover' | 'invitation') => void
}

// Type for display invitation data
type DisplayInvitation = typeof mockInvitation

// Transform DB data to the expected format
function transformToDisplayData(dbInvitation: Invitation, content: InvitationContent | null): DisplayInvitation {
  if (!content) {
    // Return mock data as fallback
    return mockInvitation
  }

  return {
    id: dbInvitation.id,
    colorTheme: (content.colorTheme || 'classic-rose') as ColorTheme,
    fontStyle: (content.fontStyle || 'romantic') as FontStyle,
    groom: content.groom || mockInvitation.groom,
    bride: content.bride || mockInvitation.bride,
    wedding: {
      ...(content.wedding || mockInvitation.wedding),
      timeDisplay: content.wedding?.timeDisplay || dbInvitation.wedding_time || formatTimeToDisplay(content.wedding?.time) || '',
    },
    relationship: content.relationship || mockInvitation.relationship,
    content: content.content || mockInvitation.content,
    gallery: content.gallery || mockInvitation.gallery,
    media: content.media || mockInvitation.media,
    rsvpEnabled: content.rsvpEnabled ?? true,
    rsvpDeadline: content.rsvpDeadline || '',
    rsvpAllowGuestCount: content.rsvpAllowGuestCount ?? true,
    rsvpMealOption: content.rsvpMealOption ?? false,
    rsvpShuttleOption: content.rsvpShuttleOption ?? false,
    rsvpAfterPartyOption: content.rsvpAfterPartyOption ?? false,

    rsvpOptionTitles: content.rsvpOptionTitles,
    rsvpNotice: content.rsvpNotice ?? '',
    rsvpPhoneOption: content.rsvpPhoneOption ?? false,
    rsvpSideDetail: content.rsvpSideDetail ?? false,
    rsvpSideDetailOptions: content.rsvpSideDetailOptions,
    rsvpMessagePlaceholder: content.rsvpMessagePlaceholder ?? '',
    accentTextColor: content.accentTextColor,
    bodyTextColor: content.bodyTextColor,
    highlightColor: content.highlightColor,
    profileTextStyle: content.profileTextStyle,
    interviewTextStyle: content.interviewTextStyle,
    parentIntroTextStyle: content.parentIntroTextStyle,
    sectionVisibility: content.sectionVisibility || mockInvitation.sectionVisibility,
    design: content.design || mockInvitation.design,
    bgm: content.bgm || mockInvitation.bgm,
    guidance: content.guidance || mockInvitation.guidance,
    intro: content.intro || mockInvitation.intro,
    fullHeightDividers: content.fullHeightDividers,
    parentIntro: content.parentIntro,
    whyWeChose: content.whyWeChose,
    youtube: content.youtube,
    deceasedDisplayStyle: content.deceasedDisplayStyle || mockInvitation.deceasedDisplayStyle,
    whyWeChoseTextStyle: content.whyWeChoseTextStyle,
    styleOverrides: (content as any).styleOverrides,
    customAccentColor: (content as any).customAccentColor,
    customBgColor: (content as any).customBgColor,
    customSectionBgColor: (content as any).customSectionBgColor,
    bgTexture: (content as any).bgTexture,
    bgTextureStrength: (content as any).bgTextureStrength,
    customDividerColor: (content as any).customDividerColor,
    ddayPopup: normalizeDdayPopup(content.ddayPopup),
    galleryDisplayStyle: content.galleryDisplayStyle,
    galleryCustomAspect: content.galleryCustomAspect,
    galleryRowPattern: content.galleryRowPattern,
    galleryShowMoreRow: content.galleryShowMoreRow,
    galleryLightboxVariant: content.galleryLightboxVariant,
    galleryLightboxEnabled: content.galleryLightboxEnabled,
  } as unknown as DisplayInvitation
}

function formatTimeToDisplay(time?: string): string {
  if (!time) return ''
  const [h, m] = time.split(':').map(Number)
  if (isNaN(h)) return ''
  const p = h < 12 ? '오전' : '오후'
  const dh = h === 0 ? 12 : h > 12 ? h - 12 : h
  return m === 0 ? `${p} ${dh}시` : `${p} ${dh}시 ${m}분`
}

function formatDateDisplay(d: string): string {
  if (!d) return ''
  const date = parseDateOnly(d)
  const y = date.getFullYear(), m = date.getMonth() + 1, day = date.getDate()
  const w = ['일', '월', '화', '수', '목', '금', '토'][date.getDay()]
  return `${y}년 ${m}월 ${day}일 ${w}요일`
}

function formatDateShort(d: string): string {
  if (!d) return ''
  const date = parseDateOnly(d)
  const y = date.getFullYear(), m = date.getMonth() + 1, day = date.getDate()
  const w = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()]
  return `${y}.${m}.${day} ${w}`
}

function calculateDday(d: string): string {
  if (!d) return ''
  const wedding = parseDateOnly(d), today = new Date()
  today.setHours(0, 0, 0, 0); wedding.setHours(0, 0, 0, 0)
  const diff = Math.round((wedding.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  return diff > 0 ? `D-${diff}` : diff === 0 ? 'D-Day' : `D+${Math.abs(diff)}`
}

// Calculate anniversary stats (days, weeks, years/months)
function calculateAnniversary(startDate: string): { days: number; weeks: number; yearsMonths: string } {
  if (!startDate) return { days: 0, weeks: 0, yearsMonths: '0년 0개월' }

  const start = parseDateOnly(startDate), today = new Date()
  start.setHours(0, 0, 0, 0); today.setHours(0, 0, 0, 0)

  // Days calculation (start date counts as day 1)
  const diffTime = today.getTime() - start.getTime()
  const days = Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1

  // Weeks calculation
  const weeks = Math.floor(days / 7)

  // Years/months calculation
  let years = today.getFullYear() - start.getFullYear()
  let months = today.getMonth() - start.getMonth()

  if (today.getDate() < start.getDate()) {
    months--
  }
  if (months < 0) {
    years--
    months += 12
  }

  return {
    days,
    weeks,
    yearsMonths: `${years}년 ${months}개월`
  }
}

// Format date as "November 4, 2026"
function formatDateEnglish(d: string): string {
  if (!d) return ''
  const date = parseDateOnly(d)
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  return `${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`
}

// Types for page components
type PageType = 'intro' | 'main'
type DirectionsTab = 'car' | 'publicTransport' | 'train' | 'expressBus' | 'shuttle'

interface PageProps {
  invitation: typeof mockInvitation
  invitationId: string
  fonts: FontConfig
  themeColors: ColorConfig
  onNavigate: (page: PageType) => void
  onScreenChange?: (screen: 'cover' | 'invitation') => void
  onNextStoryVisible?: () => void
  onOpenRsvp?: () => void
  onOpenLightbox?: (index: number) => void
  onOpenGuestbookModal?: (index: number, messages: GuestbookMessage[]) => void
  audioRef?: React.RefObject<HTMLAudioElement | null>
  showMusicToggle?: boolean
  shouldAutoPlay?: boolean
  isSample?: boolean
  introSettings?: IntroSettings
  guestInfo?: GuestInfo | null
  navStyle?: 'hamburger' | 'bottom-nav' | 'bottom-mini'
}

// 방명록 메시지 타입
interface GuestbookMessage {
  id: string
  guest_name: string
  message: string
  question: string | null
  created_at: string
  hasPassword?: boolean
}

// Intro Page Component - Screen-based transitions like original template
type IntroScreen = 'cover' | 'invitation'

function IntroPage({ invitation, invitationId: _invitationId, fonts, themeColors: themeColorsRaw, onNavigate, onScreenChange, onNextStoryVisible, introSettings, guestInfo }: PageProps) {
  // 인트로·초대 화면은 전체 배경 위 — 사용자가 고른 본문색이 배경과 안 맞으면 읽히는 색으로 보정 (기본 테마는 그대로)
  const themeColors = readableOn(themeColorsRaw, themeColorsRaw.background)
  const [showDirections, setShowDirections] = useState(false)
  const nextStoryRef = useRef<HTMLDivElement>(null)

  // 오시는 길 모달 열림 시 body에 data 속성 설정 (에디터 프리뷰에서 네비 숨김용)
  useEffect(() => {
    if (showDirections) {
      document.body.setAttribute('data-preview-modal', 'true')
    } else {
      document.body.removeAttribute('data-preview-modal')
    }
    return () => { document.body.removeAttribute('data-preview-modal') }
  }, [showDirections])

  // 첫 번째 가능한 탭으로 초기화
  const directions = invitation.wedding.directions
  const getFirstAvailableTab = (): DirectionsTab => {
    if (directions.car) return 'car'
    if (directions.publicTransport) return 'publicTransport'
    if (directions.train) return 'train'
    if (directions.expressBus) return 'expressBus'
    if (directions.shuttle) return 'shuttle'
    return 'car'
  }
  const [directionsTab, setDirectionsTab] = useState<DirectionsTab>(getFirstAvailableTab)

  // Intro animation states (using IntroAnimation component)
  const [introComplete, setIntroComplete] = useState(false)
  const [showIntroAnimation, setShowIntroAnimation] = useState(true)
  const [coverAnimated, setCoverAnimated] = useState(false)

  // Screen transition states
  const [currentScreen, setCurrentScreen] = useState<IntroScreen>('cover')
  const [screenFadeOut, setScreenFadeOut] = useState(false)
  const [invitationAnimated, setInvitationAnimated] = useState(false)
  const [showTooltip, setShowTooltip] = useState(false)

  // invitation 화면 진입 후 일정 시간 뒤 네비바 표시
  useEffect(() => {
    if (currentScreen !== 'invitation' || !onNextStoryVisible) return
    const timer = setTimeout(() => onNextStoryVisible(), 2000)
    return () => clearTimeout(timer)
  }, [currentScreen, onNextStoryVisible])

  // Touch handling for swipe
  const touchStartY = useRef(0)
  const touchStartAtBottom = useRef(false) // 스와이프 시작 시 이미 스크롤 하단이었는지
  const lastWheelTs = useRef(0)            // 연속 휠 스크롤 구분용
  // 맨 아래에서 위로 이만큼(px) 이상 끌어올린 뒤 손을 떼야 다음 장으로 (살짝 내린 스크롤로 넘어가지 않게)
  const PULL_NEXT_PX = 120

  // Get intro settings from invitation or use default
  const effectiveIntroSettings = introSettings || invitation.intro || getDefaultIntroSettings('cinematic')
  // 인터랙티브 인트로는 4.5초 애니메이션+커버 대신 쓰이고, 끝나면 바로 초대글로 넘어간다
  const interactiveIntroId = isInteractiveIntro(effectiveIntroSettings?.presetId) && hasInteractiveRenderer(effectiveIntroSettings.presetId) ? effectiveIntroSettings.presetId : null

  // 인트로 사진 먼저 받기(우선순위 high) → 다 받으면 커버·첫 디바이더·갤러리 앞쪽 사진을 뒤에서 미리 받기 (인트로를 보는 동안)
  const openingImageUrl: string | undefined = effectiveIntroSettings?.introImage || invitation.media.coverImage
  preloadOpeningImage(openingImageUrl)
  usePrefetchAfter(openingImageUrl, [
    invitation.media.coverImage,
    (invitation as any).fullHeightDividers?.items?.[0]?.image,
    ...((invitation.gallery?.images || []) as string[]).slice(0, 4),
  ])

  // Handle intro animation complete
  const handleIntroComplete = useCallback(() => {
    setIntroComplete(true)
    setTimeout(() => {
      setShowIntroAnimation(false)
      setCoverAnimated(true)
    }, 500)
  }, [])

  // Switch screen function - matching original template
  const switchScreen = (from: IntroScreen, to: IntroScreen) => {
    if (screenFadeOut) return // Prevent double transition

    setScreenFadeOut(true)

    setTimeout(() => {
      setCurrentScreen(to)
      setScreenFadeOut(false)

      // Trigger invitation animations
      if (to === 'invitation') {
        setTimeout(() => setInvitationAnimated(true), 50)
        // Show tooltip after 1.5s
        setTimeout(() => setShowTooltip(true), 1500)
      }
      // Notify parent of screen change
      onScreenChange?.(to)
    }, 500)
  }

  // Cover screen event handlers
  const handleCoverClick = () => {
    if (currentScreen === 'cover') {
      switchScreen('cover', 'invitation')
    }
  }

  // 초대장 콘텐츠 스크롤이 맨 아래(다음 이야기까지)에 도달했는지
  const isAtScrollBottom = () => {
    const el = nextStoryRef.current
    if (!el) return false
    let node: HTMLElement | null = el.parentElement
    while (node) {
      const s = getComputedStyle(node)
      if (/(auto|scroll)/.test(s.overflowY) && node.scrollHeight > node.clientHeight + 1) {
        return node.scrollTop + node.clientHeight >= node.scrollHeight - 6
      }
      node = node.parentElement
    }
    const doc = document.documentElement
    return window.innerHeight + window.scrollY >= doc.scrollHeight - 6
  }

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY
    // 제스처 시작 시 이미 하단이었는지 기록 (다음 이야기를 드러낸 스와이프로는 넘기지 않기 위함)
    touchStartAtBottom.current = isAtScrollBottom()
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    const dy = touchStartY.current - e.changedTouches[0].clientY // 양수 = 위로 스와이프
    if (currentScreen === 'cover') {
      if (dy > 50) switchScreen('cover', 'invitation')
    } else if (currentScreen === 'invitation') {
      // 이미 하단에 도달한 상태에서 시작한 '별도' 끌어올리기를 충분히(PULL_NEXT_PX) 했을 때만 메인으로
      if (dy >= PULL_NEXT_PX && touchStartAtBottom.current && isAtScrollBottom()) {
        onNavigate('main')
      }
    }
  }

  const handleWheel = (e: React.WheelEvent) => {
    if (e.deltaY <= 0) return
    if (currentScreen === 'cover') {
      switchScreen('cover', 'invitation')
      return
    }
    if (currentScreen === 'invitation') {
      const now = Date.now()
      const gap = now - lastWheelTs.current
      lastWheelTs.current = now
      // 하단 도달 + 연속 스크롤이 아닌 별도 스크롤(간격 > 220ms)일 때만 메인으로
      if (isAtScrollBottom() && gap > 220) {
        onNavigate('main')
      }
    }
  }

  // Invitation screen click -> go to main
  const handleInvitationClick = (e: React.MouseEvent) => {
    // Don't trigger on button clicks
    if ((e.target as HTMLElement).closest('button')) return
    if (currentScreen === 'invitation') {
      onNavigate('main')
    }
  }

  const availableTabs: { key: DirectionsTab; label: string }[] = [
    ...(directions.car ? [{ key: 'car' as DirectionsTab, label: '자가용' }] : []),
    ...(directions.publicTransport ? [{ key: 'publicTransport' as DirectionsTab, label: '버스/지하철' }] : []),
    ...(directions.train ? [{ key: 'train' as DirectionsTab, label: '기차' }] : []),
    ...(directions.expressBus ? [{ key: 'expressBus' as DirectionsTab, label: '고속버스' }] : []),
    ...(directions.shuttle ? [{ key: 'shuttle' as DirectionsTab, label: '셔틀버스' }] : []),
  ]

  return (
    <div className="relative w-full h-screen">
      {/* INTRO ANIMATION - Using IntroAnimation component based on saved preset */}
      {showIntroAnimation && !interactiveIntroId && effectiveIntroSettings?.presetId && (
        <IntroAnimation
          settings={effectiveIntroSettings}
          coverImage={invitation.media.coverImage}
          coverImageSettings={invitation.media.coverImageSettings}
          groomName={invitation.groom.name}
          brideName={invitation.bride.name}
          weddingDate={invitation.wedding.showDate !== false ? invitation.wedding.date : ''}
          venueName={invitation.wedding.showVenue !== false ? invitation.wedding.venue.name : ''}
          onComplete={handleIntroComplete}
          isComplete={introComplete}
          introDurationMs={4500}
        />
      )}

      {currentScreen === 'cover' && interactiveIntroId && (
        <InteractiveIntro
          styleId={interactiveIntroId}
          settings={effectiveIntroSettings}
          data={buildIntroData({ ...invitation, intro: effectiveIntroSettings })}
          onNext={() => switchScreen('cover', 'invitation')}
        />
      )}

      {/* COVER SECTION - matching original template exactly */}
      {currentScreen === 'cover' && !interactiveIntroId && (
      <section
        className="fixed inset-0 flex flex-col justify-center items-center cursor-pointer z-40"
        style={{
          overflow: 'hidden',
          opacity: screenFadeOut ? 0 : 1,
          transition: 'opacity 0.5s ease'
        }}
        onClick={handleCoverClick}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onWheel={handleWheel}
      >
        {/* Cover Background Image */}
        {invitation.media.coverImage ? (
          <CroppedImageDiv
            src={invitation.media.coverImage}
            crop={invitation.media.coverImageSettings || {}}
            className="absolute inset-0"
            style={{
              opacity: coverAnimated ? 1 : 0,
              transform: coverAnimated ? 'scale(1)' : 'scale(1.08)',
              transition: 'opacity 1.4s cubic-bezier(0.22, 1, 0.36, 1), transform 6s cubic-bezier(0.22, 1, 0.36, 1)'
            }}
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background: 'linear-gradient(135deg, #f5f5f5 0%, #e0e0e0 100%)',
              opacity: coverAnimated ? 1 : 0,
              transform: coverAnimated ? 'scale(1)' : 'scale(1.08)',
              transition: 'opacity 1.4s cubic-bezier(0.22, 1, 0.36, 1), transform 6s cubic-bezier(0.22, 1, 0.36, 1)'
            }}
          />
        )}

        {/* Cover Overlay */}
        <div className="absolute inset-0" style={{ background: 'rgba(0, 0, 0, 0.3)' }} />

        {/* Cover Content - centered */}
        <div
          className="relative z-10 w-full text-center text-white px-5"
        >
          {/* Names */}
          <p
            style={{
              fontFamily: fonts.displayKr,
              fontSize: '13px',
              fontWeight: 300,
              letterSpacing: '2px',
              marginBottom: '16px',
              opacity: coverAnimated ? 1 : 0,
              transform: coverAnimated ? 'translateY(0)' : 'translateY(8px)',
              transition: 'opacity 0.8s cubic-bezier(0.22, 1, 0.36, 1) 0.2s, transform 0.8s cubic-bezier(0.22, 1, 0.36, 1) 0.2s'
            }}
          >
            {invitation.groom.name} & {invitation.bride.name}
          </p>

          {/* Main Title */}
          <h1
            style={{
              fontFamily: "'Cormorant Garamond', serif",
              fontSize: '24px',
              fontWeight: 400,
              letterSpacing: '6px',
              marginBottom: '18px',
              whiteSpace: 'pre-line',
              lineHeight: 1.25,
              opacity: coverAnimated ? 1 : 0,
              transform: coverAnimated ? 'translateY(0)' : 'translateY(10px)',
              filter: coverAnimated ? 'blur(0px)' : 'blur(3px)',
              transition: 'opacity 1.1s cubic-bezier(0.22, 1, 0.36, 1) 0.4s, transform 1.1s cubic-bezier(0.22, 1, 0.36, 1) 0.4s, filter 1.1s cubic-bezier(0.22, 1, 0.36, 1) 0.4s'
            }}
          >
            {invitation.wedding.title || 'WEDDING INVITATION'}
          </h1>

          {/* Venue */}
          {invitation.wedding.showVenue !== false && (
          <p
            style={{
              fontSize: '10px',
              fontWeight: 300,
              letterSpacing: '4px',
              marginBottom: '10px',
              opacity: coverAnimated ? 1 : 0,
              transform: coverAnimated ? 'translateY(0)' : 'translateY(8px)',
              transition: 'opacity 0.8s cubic-bezier(0.22, 1, 0.36, 1) 0.6s, transform 0.8s cubic-bezier(0.22, 1, 0.36, 1) 0.6s'
            }}
          >
            {invitation.wedding.venue.name}
          </p>
          )}

          {/* Date */}
          {invitation.wedding.showDate !== false && (
          <p
            style={{
              fontFamily: fonts.displayKr,
              fontSize: '11px',
              fontWeight: 300,
              letterSpacing: '1px',
              opacity: coverAnimated ? 1 : 0,
              transform: coverAnimated ? 'translateY(0)' : 'translateY(8px)',
              transition: 'opacity 0.8s cubic-bezier(0.22, 1, 0.36, 1) 0.8s, transform 0.8s cubic-bezier(0.22, 1, 0.36, 1) 0.8s'
            }}
          >
            {formatDateDisplay(invitation.wedding.date)} {invitation.wedding.timeDisplay}
          </p>
          )}
        </div>

        {/* Scroll indicator - matching original template */}
        <div
          className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center"
          style={{
            bottom: '50px',
            opacity: coverAnimated ? 1 : 0,
            transition: 'opacity 0.6s ease-out 1.8s'
          }}
        >
          {/* 넘김 안내 문구 (옵션) - 스크롤 인디케이터 상단 */}
          {effectiveIntroSettings.guideEnabled && (
            <p
              className="mb-3 text-[11px] font-light text-center"
              style={{ color: 'rgba(255,255,255,0.85)', fontFamily: fonts.displayKr, letterSpacing: '1px' }}
            >
              {effectiveIntroSettings.guideText || '터치하거나 아래로 넘겨주세요'}
            </p>
          )}
          <div
            style={{
              width: '1px',
              height: '32px',
              background: 'linear-gradient(to bottom, rgba(255,255,255,0.6), rgba(255,255,255,0))'
            }}
          />
          <div
            style={{
              width: '4px',
              height: '4px',
              background: 'rgba(255,255,255,0.8)',
              borderRadius: '50%',
              animation: coverAnimated ? 'scrollDotMove 2.4s ease-in-out infinite 2s' : 'none'
            }}
          />
        </div>
      </section>
      )}

      {/* Invitation Section - with staggered animations matching original template */}
      {currentScreen === 'invitation' && (
      <section
        id="invitation-section"
        className={`invitation-section px-7 py-10 text-center ${invitationAnimated ? 'in-view' : ''}`}
        style={{
          ...texBg(themeColors.texture, themeColors.background),
          minHeight: '100vh',
          opacity: screenFadeOut ? 0 : 1,
          transition: 'opacity 0.5s ease',
          // 노웨딩(날짜·장소 모두 숨김): 본문+다음이야기를 묶어 세로 중앙 정렬(상·하단 여백 동일)
          ...((invitation.wedding.showDate === false && invitation.wedding.showVenue === false) ? { display: 'flex', flexDirection: 'column' as const, justifyContent: 'center' as const } : {})
        }}
        onClick={handleInvitationClick}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onWheel={handleWheel}
      >
        <div>
        {/* INVITATION Title (커스텀: content.invitationLabel. undefined=기본 'INVITATION', 빈 문자열이면 숨김) */}
        {((invitation.content as any)?.invitationLabel ?? 'INVITATION') !== '' && (
          <p className="invitation-title typo-caption sc-tt10 mb-9" style={{ color: themeColors.gray }}>{(invitation.content as any)?.invitationLabel ?? 'INVITATION'}</p>
        )}

        {/* Quote Section */}
        {invitation.content.quote.text && (
          <div className="quote-section mb-9">
            <p className="dd-fixw typo-body sc-bd13" style={{ fontFamily: fonts.displayKr, color: themeColors.highlight || themeColors.primary }}>
              <StaggeredText text={invitation.content.quote.text} isVisible={invitationAnimated} delay={0.5} charDelay={0.05} />
            </p>
            {invitation.content.quote.author && !invitation.content.quote.hideAuthor && <p className="typo-caption sc-if10 mt-2" style={{ color: themeColors.gray }}>{invitation.content.quote.author}</p>}
          </div>
        )}

        {/* Greeting Section */}
        <div className="greeting-section mb-11">
          <p className="dd-fixw greeting-body text-[13px] font-light leading-[2.1]" style={{ fontFamily: fonts.displayKr, color: themeColors.text }} dangerouslySetInnerHTML={{ __html: (guestInfo?.customMessage || invitation.content.greeting) ? parseHighlight(guestInfo?.customMessage || invitation.content.greeting || '') : '인사말을 입력해주세요' }} />
        </div>

        {/* Parents Info */}
        {invitation.sectionVisibility?.parentNames !== false && (
        <div className="parents-section mb-9 text-center" style={{ fontFamily: fonts.displayKr }}>
          {(invitation.groom.father.name || invitation.groom.mother.name) && (
          <div className="mb-3">
            <p className="text-[11px] sc-if11 font-light leading-[2]" style={{ color: themeColors.text }}>
              {invitation.groom.father.name && <><ParentName name={invitation.groom.father.name} deceased={invitation.groom.father.deceased} displayStyle={invitation.deceasedDisplayStyle as 'hanja' | 'flower'} />{invitation.groom.mother.name && ' · '}</>}
              {invitation.groom.mother.name && <ParentName name={invitation.groom.mother.name} deceased={invitation.groom.mother.deceased} displayStyle={invitation.deceasedDisplayStyle as 'hanja' | 'flower'} />}
              <span style={{ color: themeColors.gray }}> 의 아들 </span>
              <span style={{ color: themeColors.highlight || themeColors.primary, fontWeight: 500 }}>{invitation.groom.name?.slice(1)}</span>
            </p>
          </div>
          )}
          {(invitation.bride.father.name || invitation.bride.mother.name) && (
          <div>
            <p className="text-[11px] sc-if11 font-light leading-[2]" style={{ color: themeColors.text }}>
              {invitation.bride.father.name && <><ParentName name={invitation.bride.father.name} deceased={invitation.bride.father.deceased} displayStyle={invitation.deceasedDisplayStyle as 'hanja' | 'flower'} />{invitation.bride.mother.name && ' · '}</>}
              {invitation.bride.mother.name && <ParentName name={invitation.bride.mother.name} deceased={invitation.bride.mother.deceased} displayStyle={invitation.deceasedDisplayStyle as 'hanja' | 'flower'} />}
              <span style={{ color: themeColors.gray }}> 의 딸 </span>
              <span style={{ color: themeColors.highlight || themeColors.primary, fontWeight: 500 }}>{invitation.bride.name?.slice(1)}</span>
            </p>
          </div>
          )}
        </div>
        )}

        {/* Wedding Info Card (날짜·장소 모두 숨김이면 카드 자체 숨김) */}
        {(invitation.wedding.showDate !== false || invitation.wedding.showVenue !== false) && (
        <div className="wedding-info-card rounded-2xl px-6 py-7 mb-9" style={{ background: themeColors.cardBg, boxShadow: '0 0 0 1px rgba(0,0,0,0.04), 0 1px 2px rgba(0,0,0,0.04), 0 4px 8px rgba(0,0,0,0.04), 0 12px 24px rgba(0,0,0,0.06)' }}>
          {invitation.wedding.showDate !== false && (
          <>
          <span className="inline-block typo-caption sc-if10 px-3 py-1 rounded-full mb-5" style={{ background: '#f0f0f0', color: '#888' }}>Until wedding {calculateDday(invitation.wedding.date)}</span>
          <div className="pb-4 mb-4 border-b border-gray-100">
            <p className="typo-title sc-if18 mb-1" style={{ fontFamily: fonts.displayKr, color: themeColors.text }}>{formatDateShort(invitation.wedding.date)}</p>
            <p className="typo-caption sc-if10" style={{ color: '#777' }}>{invitation.wedding.timeDisplay}</p>
          </div>
          </>
          )}
          {invitation.wedding.showVenue !== false && (
          <>
          <div className="mb-5">
            <p className="typo-body sc-if13 mb-1" style={{ fontFamily: fonts.displayKr, color: themeColors.text }}>{invitation.wedding.venue.name}{!invitation.wedding.venue.hideHall && ` ${invitation.wedding.venue.hall}`}</p>
            <p className="typo-caption sc-if10" style={{ color: '#999' }}>{invitation.wedding.venue.address || '주소를 입력해주세요'}</p>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation()
              setShowDirections(true)
            }}
            className="px-7 py-2.5 border rounded-md text-[10px] font-light transition-all"
            style={{ color: themeColors.primary, borderColor: `${themeColors.primary}50`, backgroundColor: `${themeColors.primary}08` }}
          >
            오시는 길
          </button>
          </>
          )}
        </div>
        )}
        </div>

        {/* Next Story Navigation — 아래 여백: '다음 이야기'가 보이면 올라오는 하단 네비바에 가리지 않게 */}
        <div ref={nextStoryRef} className="next-story-section flex flex-col items-center" style={{ paddingBottom: 'calc(72px + env(safe-area-inset-bottom))' }}>
          <button
            onClick={(e) => {
              e.stopPropagation()
              onNavigate('main')
            }}
            className="text-[13px] font-light"
            style={{ color: themeColors.gray, fontFamily: fonts.displayKr }}
          >
            {effectiveIntroSettings.guideEnabled
              ? (effectiveIntroSettings.guideText || '터치하거나 아래로 넘겨주세요')
              : '다음 이야기'}
          </button>
          <div className="flex flex-col items-center mt-4">
            <div
              style={{
                width: '1px',
                height: '24px',
                backgroundColor: themeColors.gray,
                opacity: 0.5
              }}
            />
            <div
              style={{
                width: '6px',
                height: '6px',
                backgroundColor: themeColors.gray,
                borderRadius: '50%',
                opacity: 0.7,
                marginTop: '4px',
                animation: 'scrollDotMove 2.4s ease-in-out infinite'
              }}
            />
          </div>
        </div>
        {/* 하단 네비바 여백 */}
        <div className="h-16" />
      </section>
      )}

      {/* Directions Modal */}
      {showDirections && invitation.wedding.showVenue !== false && (
        <div className="fixed inset-0 z-[65] flex items-end justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowDirections(false)} />
          <div
            className="relative w-full max-w-lg rounded-t-3xl p-6 pb-8 max-h-[80vh] overflow-y-auto"
            style={{ background: themeColors.cardBg }}
          >
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-lg font-medium" style={{ color: readableOn(themeColors, themeColors.cardBg).text }}>오시는 길</h3>
              <button onClick={() => setShowDirections(false)} className="p-2 rounded-full hover:bg-gray-100">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Venue Info */}
            <div className="mb-6 p-4 rounded-xl" style={{ background: themeColors.sectionBg }}>
              <p className="text-sm font-medium mb-1" style={{ color: readableOn(themeColors, themeColors.sectionBg).text }}>
                {invitation.wedding.venue.name}{!invitation.wedding.venue.hideHall && ` ${invitation.wedding.venue.hall}`}
              </p>
              <p className="text-xs" style={{ color: readableOn(themeColors, themeColors.sectionBg).gray }}>{invitation.wedding.venue.address}</p>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
              {availableTabs.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setDirectionsTab(tab.key)}
                  className="px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap transition-all"
                  style={directionsTab === tab.key
                    ? { background: themeColors.primary, color: '#fff' }
                    : { background: `${themeColors.primary}15`, color: themeColors.text, border: `1px solid ${themeColors.primary}30` }
                  }
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="space-y-4">
              {directionsTab === 'car' && directions.car && (
                <div className="p-4 rounded-xl bg-gray-50">
                  <p className="text-sm whitespace-pre-line" style={{ color: themeColors.text }}>{directions.car}</p>
                </div>
              )}

              {directionsTab === 'publicTransport' && directions.publicTransport && (
                <div className="p-4 rounded-xl bg-gray-50">
                  <p className="text-sm whitespace-pre-line" style={{ color: themeColors.text }}>{directions.publicTransport}</p>
                </div>
              )}

              {directionsTab === 'train' && directions.train && (
                <div className="p-4 rounded-xl bg-gray-50">
                  <p className="text-sm whitespace-pre-line" style={{ color: themeColors.text }}>{directions.train}</p>
                </div>
              )}

              {directionsTab === 'expressBus' && directions.expressBus && (
                <div className="p-4 rounded-xl bg-gray-50">
                  <p className="text-sm whitespace-pre-line" style={{ color: themeColors.text }}>{directions.expressBus}</p>
                </div>
              )}

              {directionsTab === 'shuttle' && directions.shuttle && (
                <div className="p-4 rounded-xl bg-gray-50">
                  <p className="text-sm whitespace-pre-line" style={{ color: themeColors.text }}>{directions.shuttle}</p>
                </div>
              )}
            </div>

            {/* 추가 안내사항 */}
            {directions.extraInfoEnabled && directions.extraInfoText && (
              <div className="mt-6 p-4 rounded-xl border" style={{ background: `${themeColors.primary}10`, borderColor: `${themeColors.primary}30` }}>
                <p className="text-sm whitespace-pre-line" style={{ color: themeColors.text }}>{directions.extraInfoText}</p>
              </div>
            )}

            {/* Map Buttons */}
            <div className="flex gap-3 mt-6">
              <button
                className="flex-1 py-3 rounded-xl text-sm font-medium text-white"
                style={{ background: '#03C75A' }}
                onClick={() => window.open(`https://map.naver.com/v5/search/${encodeURIComponent(invitation.wedding.venue.address)}`, '_blank')}
              >
                네이버 지도
              </button>
              <button
                className="flex-1 py-3 rounded-xl text-sm font-medium text-black"
                style={{ background: '#FEE500' }}
                onClick={() => window.open(`https://map.kakao.com/?q=${encodeURIComponent(invitation.wedding.venue.address)}`, '_blank')}
              >
                카카오맵
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}

// 샘플 방명록 메시지
const sampleGuestbookMessages: GuestbookMessage[] = [
  { id: 'sample-1', guest_name: '김지은', message: '두 분의 결혼을 진심으로 축하드려요! 항상 행복하세요 💕', question: '두 사람에게 해주고 싶은 말은?', created_at: '2025-05-20T10:30:00Z' },
  { id: 'sample-2', guest_name: '이준호', message: '결혼 축하해! 행복하게 잘 살아~', question: '두 사람에게 해주고 싶은 말은?', created_at: '2025-05-19T14:20:00Z' },
  { id: 'sample-3', guest_name: '박서윤', message: '예쁜 커플 결혼 축하드립니다. 오래오래 사랑하세요!', question: '두 사람에게 해주고 싶은 말은?', created_at: '2025-05-18T09:15:00Z' },
  { id: 'sample-4', guest_name: '최민수', message: '서로 배려하고 존중하는 마음이 가장 중요한 것 같아요', question: '결혼생활에서 가장 중요한 건?', created_at: '2025-05-17T16:45:00Z' },
  { id: 'sample-5', guest_name: '정하나', message: '처음 봤을 때 정말 잘 어울린다고 생각했어요!', question: '두 사람의 첫인상은 어땠나요?', created_at: '2025-05-16T11:30:00Z' },
  { id: 'sample-6', guest_name: '강민지', message: '행복한 가정 꾸리세요! 축하합니다 🎉', question: '두 사람에게 해주고 싶은 말은?', created_at: '2025-05-15T08:00:00Z' },
]

// Main Page Component - matching template exactly
function MainPage({ invitation, invitationId, fonts, themeColors: themeColorsRaw, onNavigate, onOpenRsvp, onOpenLightbox, onOpenGuestbookModal, audioRef, showMusicToggle, shouldAutoPlay, isSample = false, navStyle }: PageProps) {
  // 본문 대부분은 흰 카드 배경 위 — 사용자가 고른 본문색이 배경과 안 맞으면 읽히는 색으로 보정 (기본 테마는 그대로)
  const themeColors = readableOn(themeColorsRaw, themeColorsRaw.cardBg)
  // 질문은 처음엔 첫 번째로(서버 · 화면이 같게 — 다르면 청첩장 전체를 다시 그림), 화면이 열린 뒤 무작위로 바꿈 (방명록은 아래쪽이라 바뀌는 게 안 보임)
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  useEffect(() => {
    const n = invitation.content.guestbookQuestions?.length || 0
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (n > 1) setCurrentQuestionIndex(Math.floor(Math.random() * n))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [showAllGallery, setShowAllGallery] = useState(false)
  // 섹션 배경(sectionBg) 위 글자색 — 어두운 배경이면 밝게
  const secDark = isDarkColor(themeColors.sectionBg)
  const secTc = readableOn(themeColors, themeColors.sectionBg)

  // BGM fade out/in when video plays
  const bgmWasPlayingRef = useRef(false)
  const bgmFadeTimer = useRef<ReturnType<typeof setInterval> | null>(null)

  const handleVideoPlay = useCallback(() => {
    const audio = audioRef?.current
    if (!audio) return
    if (bgmFadeTimer.current) { clearInterval(bgmFadeTimer.current); bgmFadeTimer.current = null }
    bgmWasPlayingRef.current = !audio.paused
    if (audio.paused) return
    const startVol = audio.volume
    let step = 0
    bgmFadeTimer.current = setInterval(() => {
      step++
      audio.volume = Math.max(0, startVol * (1 - step / 10))
      if (step >= 10) {
        clearInterval(bgmFadeTimer.current!); bgmFadeTimer.current = null
        audio.pause(); audio.volume = startVol
      }
    }, 50)
  }, [audioRef])

  const handleVideoStop = useCallback(() => {
    const audio = audioRef?.current
    if (!audio) return
    if (bgmFadeTimer.current) { clearInterval(bgmFadeTimer.current); bgmFadeTimer.current = null }
    if (localStorage.getItem('musicEnabled') === 'false') return
    if (bgmWasPlayingRef.current) {
      audio.volume = 0; audio.play()
      let step = 0
      bgmFadeTimer.current = setInterval(() => {
        step++
        audio.volume = Math.min(1, step / 15)
        if (step >= 15) { clearInterval(bgmFadeTimer.current!); bgmFadeTimer.current = null }
      }, 47)
    }
  }, [audioRef])

  // Section Highlight 상태
  const [activeSection, setActiveSection] = useState('invitation')
  const visibilityRatios = useRef<Map<string, number>>(new Map())

  const registerSection = useCallback((id: string, ratio: number) => {
    visibilityRatios.current.set(id, ratio)

    // 가장 높은 가시성 비율을 가진 섹션 찾기
    let maxRatio = 0
    let maxId = 'invitation'

    visibilityRatios.current.forEach((r, sectionId) => {
      if (r > maxRatio) {
        maxRatio = r
        maxId = sectionId
      }
    })

    if (maxRatio > 0) {
      setActiveSection(maxId)
    }
  }, [])

  // 방명록 상태
  const [guestbookMessages, setGuestbookMessages] = useState<GuestbookMessage[]>(isSample ? sampleGuestbookMessages : [])
  const [guestName, setGuestName] = useState('')
  const [guestPassword, setGuestPassword] = useState('')
  const [guestMessage, setGuestMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // 방명록 메시지 불러오기 (샘플이 아닌 경우에만)
  useEffect(() => {
    if (isSample) return // 샘플 청첩장은 API 호출하지 않음

    const fetchMessages = async () => {
      try {
        const res = await fetch(`/api/guestbook?invitationId=${invitationId}`)
        if (res.ok) {
          const data: { data?: GuestbookMessage[] } = await res.json()
          setGuestbookMessages(data.data || [])
        }
      } catch (error) {
        console.error('Failed to fetch guestbook messages:', error)
      }
    }
    fetchMessages()
  }, [invitationId, isSample])

  // 방명록 메시지 등록
  const handleSubmitGuestbook = async () => {
    if (!guestName.trim() || !guestMessage.trim()) {
      alert('이름과 메시지를 입력해주세요.')
      return
    }

    if (guestMessage.length > 100) {
      alert('메시지는 100자 이내로 입력해주세요.')
      return
    }

    // 샘플 청첩장인 경우 로컬에서만 처리
    if (isSample) {
      const newMessage: GuestbookMessage = {
        id: `sample-new-${Date.now()}`,
        guest_name: guestName.trim(),
        message: guestMessage.trim(),
        question: invitation.content.guestbookQuestions[currentQuestionIndex] || null,
        created_at: new Date().toISOString(),
      }
      setGuestbookMessages((prev) => [newMessage, ...prev])
      setGuestName('')
      setGuestMessage('')
      alert('방명록이 등록되었습니다! (샘플 미리보기)')
      return
    }

    setIsSubmitting(true)
    try {
      const res = await fetch('/api/guestbook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invitationId,
          guestName: guestName.trim(),
          message: guestMessage.trim(),
          question: invitation.content.guestbookQuestions[currentQuestionIndex] || null,
          password: guestPassword || undefined,
        }),
      })

      if (res.ok) {
        const data: { data?: GuestbookMessage; editKey?: string } = await res.json()
        saveKeyFromResponse(invitationId, data)
        if (data.data) {
          setGuestbookMessages((prev) => [data.data!, ...prev])
        }
        setGuestName('')
        setGuestPassword('')
        setGuestMessage('')
        alert('방명록이 등록되었습니다!')
      } else {
        alert('등록에 실패했습니다. 다시 시도해주세요.')
      }
    } catch (error) {
      console.error('Failed to submit guestbook:', error)
      alert('등록에 실패했습니다. 다시 시도해주세요.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleNextQuestion = () => {
    const questions = invitation.content.guestbookQuestions
    if (questions.length > 0) {
      setCurrentQuestionIndex((prev) => (prev + 1) % questions.length)
    }
  }

  // 방명록 카드 색상 배열
  const cardColors = ['#FFF9F0', '#F0F7FF', '#F5FFF0', '#FFF0F5', '#F0FFFF']

  // 방명록 모달 열기 (callback을 통해 상위 컴포넌트에서 관리)
  const openGuestbookModal = (index: number) => {
    onOpenGuestbookModal?.(index, guestbookMessages)
  }

  return (
    <SectionHighlightContext.Provider value={{ activeSection, registerSection }}>
    <div className="relative">
      {/* Title Section - FAMILY 템플릿 */}
      <div className="relative">
        {audioRef && <MusicToggle audioRef={audioRef} isVisible={showMusicToggle ?? false} shouldAutoPlay={shouldAutoPlay ?? false} showNotification={invitation?.bgm?.showNotification} notificationText={invitation?.bgm?.notificationText} />}
      </div>

      {/* 첫 번째 디바이더 (Divider 0) - 부모님 소개 섹션 상단 */}
      <FullHeightDividerSection
        englishTitle={(invitation as any).fullHeightDividers?.items?.[0]?.englishTitle || 'From Our Family to Yours'}
        koreanText={(invitation as any).fullHeightDividers?.items?.[0]?.koreanText || '우리의 봄이, 누군가의 평생이 됩니다'}
        image={(invitation as any).fullHeightDividers?.items?.[0]?.image}
        imageSettings={(invitation as any).fullHeightDividers?.items?.[0]?.imageSettings}
      />

      {/* 신랑측 부모님 소개 */}
      {(invitation as any).parentIntro?.groom?.enabled !== false && (
        <ParentIntroSection
          parentNames={(invitation as any).parentIntro?.groom?.parentNames || `${invitation.groom.father?.name || '아버지'}, ${invitation.groom.mother?.name || '어머니'}의`}
          childOrder={(invitation as any).parentIntro?.groom?.childOrder || '첫째'}
          childName={invitation.groom.name}
          images={(invitation as any).parentIntro?.groom?.images || ['/sample/story1.jpg']}
          imageSettings={(invitation as any).parentIntro?.groom?.imageSettings}
          message={(invitation as any).parentIntro?.groom?.message || '말벌보다 초승이 더 많았던 아이였습니다.\n잠든 얼굴을 한참 바라보다가\n\n\'이 아이가 어떤 사람과 함께할까\' 상상하던 밤이\n아직도 선명합니다.\n\n축구를 좋아해서 해 질 때까지 뛰던 아이가\n지금은 누군가를 찾게 하고, 지켜주고 싶다는 사람이\n되었습니다.\n\n처음으로, "이 사람이 있으면 마음이 편안해요"라고 말했을\n때 더는 더 이상 바랄 게 없겠다는 생각이 들었습니다.\n\n그렇게, 저희 아들이 사랑하는 사람과 인생의 길을 함께\n걸어가려 합니다.\n\n기쁘고, 설레는 이 시작에,\n모여서 따뜻한 마음으로 축복해주신다면\n부모로서 얼마나 감사하겠습니다.'}
          side="groom"
          fonts={fonts}
          themeColors={themeColors}
          textStyle={{
            lineHeight: (invitation as any).parentIntro?.groom?.lineHeight ?? (invitation as any).parentIntroTextStyle?.lineHeight,
            textAlign: (invitation as any).parentIntro?.groom?.textAlign ?? (invitation as any).parentIntroTextStyle?.textAlign,
          }}
        />
      )}

      {/* 선 확장 애니메이션 디바이더 */}
      {(invitation as any).parentIntro?.groom?.enabled !== false &&
       (invitation as any).parentIntro?.bride?.enabled !== false && (
        <LineExpandDividerSection />
      )}

      {/* 신부측 부모님 소개 */}
      {(invitation as any).parentIntro?.bride?.enabled !== false && (
        <ParentIntroSection
          parentNames={(invitation as any).parentIntro?.bride?.parentNames || `${invitation.bride.father?.name || '아버지'}, ${invitation.bride.mother?.name || '어머니'}의`}
          childOrder={(invitation as any).parentIntro?.bride?.childOrder || '첫째'}
          childName={invitation.bride.name}
          images={(invitation as any).parentIntro?.bride?.images || ['/sample/story2.jpg']}
          imageSettings={(invitation as any).parentIntro?.bride?.imageSettings}
          message={(invitation as any).parentIntro?.bride?.message || '어릴 적부터 마음이 따뜻했던 아이입니다.\n\n항상 주변 사람들을 먼저 생각하고\n작은 것에도 감사할 줄 아는 딸이었습니다.\n\n그런 아이가 평생을 함께할 사람을 만났다고 했을 때,\n부모로서 이보다 더 큰 기쁨이 없었습니다.\n\n두 사람이 서로를 아끼고 사랑하며\n행복한 가정을 이루길 진심으로 바랍니다.\n\n부디 오셔서 두 사람의 새로운 시작을\n축복해 주시면 감사하겠습니다.'}
          side="bride"
          fonts={fonts}
          themeColors={themeColors}
          textStyle={{
            lineHeight: (invitation as any).parentIntro?.bride?.lineHeight ?? (invitation as any).parentIntroTextStyle?.lineHeight,
            textAlign: (invitation as any).parentIntro?.bride?.textAlign ?? (invitation as any).parentIntroTextStyle?.textAlign,
          }}
        />
      )}

      {/* 두 번째 디바이더 (Divider 1) - 부모님 소개 섹션 하단, 서로를 선택한 이유 상단 */}
      {(invitation as any).whyWeChose?.enabled !== false && (
        <FullHeightDividerSection
          englishTitle={(invitation as any).fullHeightDividers?.items?.[1]?.englishTitle || 'Why We Chose Each Other for Life'}
          koreanText={(invitation as any).fullHeightDividers?.items?.[1]?.koreanText || '서로의 부족한 점을 채워줄 수 있는\n사람을 만났습니다.'}
          image={(invitation as any).fullHeightDividers?.items?.[1]?.image}
          imageSettings={(invitation as any).fullHeightDividers?.items?.[1]?.imageSettings}
        />
      )}

      {/* Why We Chose Each Other Section - 서로를 선택한 이유 */}
      {(invitation as any).whyWeChose?.enabled !== false && (
        <>
          <WhyWeChoseTitleSection
            title={(invitation as any).whyWeChose?.title || '우리가 서로를 선택한 이유'}
            subtitle={(invitation as any).whyWeChose?.subtitle || '오래 보아도 좋은 사람, 서로 그렇게 되기까지'}
            fonts={fonts}
            themeColors={themeColors}
          />

          {/* 신랑이 신부를 선택한 이유 - whyWeChose 전용 이미지 사용 (없으면 프로필 이미지 fallback) */}
          {(invitation as any).whyWeChose?.groom?.enabled !== false && (
            <WhyWeChoseSection
              images={(invitation as any).whyWeChose?.groom?.images?.length > 0
                ? (invitation as any).whyWeChose.groom.images
                : (invitation.groom.profile.images || ['/sample/groom-profile.jpg'])}
              imageSettings={(invitation as any).whyWeChose?.groom?.images?.length > 0
                ? (invitation as any).whyWeChose.groom.imageSettings
                : invitation.groom.profile.imageSettings}
              description={(invitation as any).whyWeChose?.groom?.description || '저는 신중한 편이고, 망설임이 많은 사람입니다.\n\n그래서 누군가에게 쉽게 다가가지도,\n쉽게 "함께하자"는 말을 하지도 않습니다.\n\n그런데 이 사람과 함께 있으면\n표현이 서툴러도 괜찮았고,\n**내가 다 준비되지 않아도 괜찮다는 생각**이 들었습니다.\n\n밝고 가벼운 말투 뒤에 있는 단단함을\n오랫동안 지켜봤고,\n그게 어느 순간 제 마음을 움직였습니다.\n\n**이 사람과 함께라면\n내가 더 따뜻한 사람이 될 수 있겠다는 마음**이 들었습니다.'}
              quote={(invitation as any).whyWeChose?.groom?.quote || '서로 아끼며 행복하게 살겠습니다.'}
              name={invitation.groom.name}
              side="groom"
              fonts={fonts}
              themeColors={themeColors}
              textStyle={{ lineHeight: (invitation as any).whyWeChoseTextStyle?.lineHeight, textAlign: (invitation as any).whyWeChose?.groom?.textAlign ?? (invitation as any).whyWeChoseTextStyle?.textAlign }}
            />
          )}

          {/* 신부가 신랑을 선택한 이유 - whyWeChose 전용 이미지 사용 (없으면 프로필 이미지 fallback) */}
          {(invitation as any).whyWeChose?.bride?.enabled !== false && (
            <WhyWeChoseSection
              images={(invitation as any).whyWeChose?.bride?.images?.length > 0
                ? (invitation as any).whyWeChose.bride.images
                : (invitation.bride.profile.images || ['/sample/bride-profile.jpg'])}
              imageSettings={(invitation as any).whyWeChose?.bride?.images?.length > 0
                ? (invitation as any).whyWeChose.bride.imageSettings
                : invitation.bride.profile.imageSettings}
              description={(invitation as any).whyWeChose?.bride?.description || '저는 말도 빠르고, 마음도 앞서가는 사람이에요.\n좋아하면 티부터 나고,\n가끔은 걱정보다 웃음이 먼저 나오는 사람이에요.\n\n그런 저를\n이 사람은 한 번도 가볍다고 하지 않았습니다.\n\n오히려 감정이 넘칠 때마다\n조용히 곁에 머물러 주는 사람이었습니다.\n\n불안한 밤엔 말없이 손을 잡아주고,\n좋은 날엔 누구보다 먼저 축하주는 사람.\n그래서 생각했습니다.\n\n**내가 아무 나다워도 괜찮다고 말해주는 이 사람이라면\n오래오래 곁에 두고 싶다**고.'}
              quote={(invitation as any).whyWeChose?.bride?.quote || '늘 처음처럼 행복하게 살겠습니다.'}
              name={invitation.bride.name}
              side="bride"
              fonts={fonts}
              themeColors={themeColors}
              textStyle={{ lineHeight: (invitation as any).whyWeChoseTextStyle?.lineHeight, textAlign: (invitation as any).whyWeChose?.bride?.textAlign ?? (invitation as any).whyWeChoseTextStyle?.textAlign }}
            />
          )}
        </>
      )}

      {/* Our Story (옵션) — 러브스토리 + 사귄날짜 카운터 (relationship.loveStoryEnabled로 명시 opt-in, 기존 family 영향 없음) */}
      {(invitation.relationship as any)?.loveStoryEnabled === true && (
        <>
          {/* 러브스토리 상단 디바이더 (옵션) — 흑백 웨딩사진 (FullHeightDividerSection은 grayscale 기본 100%) */}
          {(invitation.relationship as any)?.loveStoryDividerEnabled === true && (
            <FullHeightDividerSection
              englishTitle={(invitation as any).fullHeightDividers?.items?.[3]?.englishTitle || 'Our Love Story'}
              koreanText={(invitation as any).fullHeightDividers?.items?.[3]?.koreanText || '두 사람이 함께 걸어온 시간'}
              image={(invitation as any).fullHeightDividers?.items?.[3]?.image}
              imageSettings={(invitation as any).fullHeightDividers?.items?.[3]?.imageSettings}
            />
          )}
          {invitation.relationship?.stories?.map((story, index) => story.title || story.desc ? (
            <StorySection
              key={index}
              story={story}
              fonts={fonts}
              themeColors={themeColors}
            />
          ) : null)}
          {invitation.relationship?.startDate && (
            <AnniversaryCounterSection
              startDate={invitation.relationship.startDate}
              closingText={invitation.relationship.closingText}
              fonts={fonts}
              themeColors={themeColors}
            />
          )}
        </>
      )}

      {/* Gallery Section */}
      {(() => {
        const style = invitation.galleryDisplayStyle
        if (style === 'slide') return <SlideGallerySection invitation={invitation} themeColors={themeColors} onOpenLightbox={onOpenLightbox} />
        if (style === 'feature') return <FeatureGallerySection invitation={invitation} themeColors={themeColors} onOpenLightbox={onOpenLightbox} />
        if (style === 'custom') return <CustomLayoutGallerySection invitation={invitation} themeColors={themeColors} onOpenLightbox={onOpenLightbox} />
        return (
          <StaggeredGallerySectionFamily
            invitation={invitation}
            themeColors={themeColors}
            showAllGallery={showAllGallery}
            onShowAllGallery={() => setShowAllGallery(true)}
            onOpenLightbox={onOpenLightbox}
          />
        )
      })()}

      {/* YouTube Section - FAMILY */}
      <YouTubeLiteSectionFamily youtube={(invitation as any).youtube} themeColors={themeColors} sectionBg={themeColors.sectionBg} onPlay={handleVideoPlay} onStop={handleVideoStop} />

      {/* 세 번째 디바이더 - 인터뷰 상단 (인터뷰를 켠 경우만. 에디터에서도 인터뷰 안에서 편집)
          예전 기준(갤러리에 이미지가 있으면 표시)은 유지하고, 갤러리가 비어 있어도 디바이더 사진을 직접 넣었으면 표시 */}
      {invitation.sectionVisibility?.interview !== false &&
        ((invitation.gallery.images && invitation.gallery.images.length > 0) || !!(invitation as any).fullHeightDividers?.items?.[2]?.image) && (
        <FullHeightDividerSection
          englishTitle={(invitation as any).fullHeightDividers?.items?.[2]?.englishTitle || 'Our way to marriage'}
          koreanText={(invitation as any).fullHeightDividers?.items?.[2]?.koreanText || '같은 시간, 같은 마음으로\n하나의 계절을 준비하고 있습니다.'}
          image={(invitation as any).fullHeightDividers?.items?.[2]?.image}
          imageSettings={(invitation as any).fullHeightDividers?.items?.[2]?.imageSettings}
        />
      )}

      {/* Interview Items - with visibility toggle */}
      {invitation.sectionVisibility?.interview !== false && invitation.content.interviews.map((interview, index) => interview.question || interview.answer ? (
        <InterviewSection
          key={index}
          interview={interview}
          fonts={fonts}
          themeColors={themeColors}
          bgColor="#ffffff"
          textStyle={{ lineHeight: invitation.interviewTextStyle?.lineHeight, textAlign: (interview as any).textStyle?.textAlign ?? invitation.interviewTextStyle?.textAlign }}
        />
      ) : null)}

      {/* Info Section - matching original template */}
      {invitation.sectionVisibility?.guidance !== false && (
      <section
        className="px-6 py-6"
        style={{ ...texBg(themeColors.texture, themeColors.sectionBg) }}
      >
        {/* Info Photo */}
        {invitation.guidance?.image && (
          <AnimatedSection className="mb-10">
            <div
              className="w-full aspect-[4/5] rounded-2xl overflow-hidden"
              style={{
                boxShadow: '0 4px 12px rgba(0,0,0,0.06), 0 12px 28px rgba(0,0,0,0.08)'
              }}
            >
              <div
                className="w-full h-full"
                style={(() => {
                  const s = invitation.guidance.imageSettings as { scale?: number; positionX?: number; positionY?: number; cropX?: number; cropY?: number; cropWidth?: number; cropHeight?: number } || {}
                  const hasCropData = s.cropWidth !== undefined && s.cropHeight !== undefined && (s.cropWidth < 1 || s.cropHeight < 1)
                  if (hasCropData) {
                    const cw = s.cropWidth || 1
                    const ch = s.cropHeight || 1
                    const cx = s.cropX || 0
                    const cy = s.cropY || 0

                    // 크롭 중심점 기반 배치 (cover로 비율 유지)
                    const centerX = (cx + cw / 2) * 100
                    const centerY = (cy + ch / 2) * 100

                    return {
                      backgroundImage: `url(${invitation.guidance.image})`,
                      backgroundSize: 'cover' as const,
                      backgroundPosition: `${centerX}% ${centerY}%`,
                      backgroundRepeat: 'no-repeat' as const,
                    }
                  }
                  return {
                    backgroundImage: `url(${invitation.guidance.image})`,
                    backgroundSize: 'cover' as const,
                    backgroundPosition: 'center' as const,
                    transform: `scale(${s.scale || 1}) translate(${s.positionX || 0}%, ${s.positionY || 0}%)`,
                  }
                })()}
              />
            </div>
          </AnimatedSection>
        )}

        {/* Section Title */}
        <AnimatedSection className="text-center mb-8">
          <h3
            className="text-[15px] sc-tt15 font-light relative inline-block"
            style={{ fontFamily: fonts.displayKr, color: secTc.text }}
          >
            행복한 시간을 위한 안내
          </h3>
          <div className="w-10 h-px mx-auto mt-4" style={{ background: secTc.divider }} />
        </AnimatedSection>

        {/* Dress Code Block */}
        {invitation.content.info.dressCode.enabled && (
          <InfoBlock
            title={invitation.content.info.dressCode.title}
            content={invitation.content.info.dressCode.content}
            fonts={fonts}
            themeColors={themeColors}
            textAlign={invitation.content.info.textAlign}
          />
        )}

        {/* Photo Share Block */}
        {invitation.content.info.photoShare.enabled && (
          <InfoBlock
            title={invitation.content.info.photoShare.title}
            content={invitation.content.info.photoShare.content}
            buttonText={invitation.content.info.photoShare.buttonText}
            buttonUrl={invitation.content.info.photoShare.url}
            fonts={fonts}
            themeColors={themeColors}
            textAlign={invitation.content.info.textAlign}
          />
        )}

        {/* Flower Child Block */}
        {invitation.content.info.flowerChild?.enabled && (
          <InfoBlock
            title={invitation.content.info.flowerChild.title}
            content={invitation.content.info.flowerChild.content}
            fonts={fonts}
            themeColors={themeColors}
            textAlign={invitation.content.info.textAlign}
          />
        )}

        {/* Flower Gift Block */}
        {invitation.content.info.flowerGift?.enabled && (
          <InfoBlock
            title={invitation.content.info.flowerGift.title}
            content={invitation.content.info.flowerGift.content}
            fonts={fonts}
            themeColors={themeColors}
            textAlign={invitation.content.info.textAlign}
          />
        )}

        {/* Photo Booth Block */}
        {invitation.content.info.photoBooth?.enabled && (
          <InfoBlock
            title={invitation.content.info.photoBooth.title}
            content={invitation.content.info.photoBooth.content}
            fonts={fonts}
            themeColors={themeColors}
            textAlign={invitation.content.info.textAlign}
          />
        )}

        {/* Wreath Block */}
        {invitation.content.info.wreath?.enabled && (
          <InfoBlock
            title={invitation.content.info.wreath.title}
            content={invitation.content.info.wreath.content}
            fonts={fonts}
            themeColors={themeColors}
            textAlign={invitation.content.info.textAlign}
          />
        )}

        {/* Shuttle Block */}
        {invitation.content.info.shuttle?.enabled && (
          <InfoBlock
            title={invitation.content.info.shuttle.title}
            content={invitation.content.info.shuttle.content}
            fonts={fonts}
            themeColors={themeColors}
            textAlign={invitation.content.info.textAlign}
          />
        )}

        {/* Reception Block */}
        {invitation.content.info.reception?.enabled && (
          <InfoBlock
            title={invitation.content.info.reception.title}
            content={invitation.content.info.reception.content}
            fonts={fonts}
            themeColors={themeColors}
            textAlign={invitation.content.info.textAlign}
          />
        )}

        {/* Custom Items */}
        {invitation.content.info.customItems?.map(item => item.enabled && (
          <InfoBlock
            key={item.id}
            title={item.title}
            content={item.content}
            fonts={fonts}
            themeColors={themeColors}
            textAlign={invitation.content.info.textAlign}
          />
        ))}
      </section>
      )}

      {/* Thank You Section */}
      <AnimatedSection className="min-h-[300px] flex flex-col justify-center items-center text-center px-7 py-12" style={{ ...texBg(themeColors.texture, themeColors.sectionBg) }}>
        <h2 className="typo-title sc-tt18 mb-7" style={{ fontFamily: fonts.display, color: secTc.text }}>{invitation.content.thankYou.title}</h2>
        {invitation.content.thankYou.message ? (
          <p className="dd-fixw typo-body sc-bd13 mb-7" style={{ fontFamily: fonts.displayKr, color: secTc.text }} dangerouslySetInnerHTML={{ __html: parseHighlight(invitation.content.thankYou.message) }} />
        ) : (
          <p className="typo-body sc-bd13 mb-7" style={{ color: secDark ? secTc.gray : '#9ca3af' }}>감사 메시지를 입력해주세요</p>
        )}
        {invitation.content.thankYou.sign && <p className="typo-body sc-if13" style={{ fontFamily: fonts.displayKr, color: secTc.gray }}>{invitation.content.thankYou.sign}</p>}
      </AnimatedSection>

      {/* Wave Divider before Guestbook */}
      <div className="relative w-full h-[60px] overflow-hidden" style={{ ...texBg(themeColors.texture, themeColors.sectionBg) }}>
        <WaveLayers fill={themeColors.cardBg} texture={themeColors.texture} />
      </div>

      {/* Guestbook Section - with visibility toggle */}
      {invitation.sectionVisibility?.guestbook !== false && (
        <AnimatedSection className="px-5 py-10 pb-14 text-center" style={{ ...texBg(themeColors.texture, themeColors.cardBg) }}>
          <h3 className="typo-body sc-tt13 mb-7" style={{ fontFamily: fonts.displayKr, color: themeColors.text }}>Guestbook</h3>
          <div className="max-w-[300px] mx-auto mb-9">
            <div className="text-center mb-6">
              <p
                key={currentQuestionIndex}
                className="typo-body sc-bd13 font-medium min-h-[24px]"
                style={{
                  fontFamily: fonts.displayKr,
                  color: themeColors.text,
                  display: 'inline',
                  whiteSpace: 'pre-line',
                  backgroundImage: `linear-gradient(${themeColors.primary}25, ${themeColors.primary}25)`,
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: 'left bottom',
                  backgroundSize: '0% 40%',
                  animation: 'family-highlightDraw 0.8s cubic-bezier(0.22,1,0.36,1) 0.3s both',
                  paddingBottom: '2px',
                }}
              >
                {invitation.content.guestbookQuestions[currentQuestionIndex] || '두 사람에게 하고 싶은 말을 남겨주세요'}
              </p>
              {invitation.content.guestbookQuestions.length > 1 && (
                <button
                  onClick={handleNextQuestion}
                  className="typo-caption sc-bd10 cursor-pointer hover:underline active:opacity-70 transition-all block w-full mt-2"
                  style={{ color: themeColors.primary }}
                >
                  다른 질문 보기 →
                </button>
              )}
            </div>
            <div className="space-y-2 mb-2.5">
              <input
                type="text"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                onFocus={e => setTimeout(() => e.target.scrollIntoView({ behavior: 'smooth', block: 'center' }), 300)}
                className="w-full px-3.5 py-3 border border-gray-200 rounded-lg typo-caption"
                style={{ background: '#fafafa', color: themeColors.text }}
                placeholder="이름"
                maxLength={20}
              />
              <GuestbookPasswordField
                value={guestPassword}
                onChange={setGuestPassword}
                className="w-full px-3.5 py-3 border border-gray-200 rounded-lg typo-caption"
                style={{ background: '#fafafa', color: themeColors.text }}
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={guestMessage}
                  onChange={(e) => setGuestMessage(e.target.value)}
                  onFocus={e => setTimeout(() => e.target.scrollIntoView({ behavior: 'smooth', block: 'center' }), 300)}
                  className="flex-1 px-3.5 py-3 border border-gray-200 rounded-lg typo-caption"
                  style={{ background: '#fafafa', color: themeColors.text }}
                  placeholder="메시지 (100자 이내)"
                  maxLength={100}
                />
                <button
                  onClick={handleSubmitGuestbook}
                  disabled={isSubmitting}
                  className="px-4 py-3 rounded-lg typo-caption text-white disabled:opacity-50"
                  style={{ background: themeColors.primary }}
                >
                  {isSubmitting ? '...' : '등록'}
                </button>
              </div>
            </div>
          </div>
          {/* 방명록 메시지 표시 */}
          <div className="relative min-h-[200px]">
            {guestbookMessages.length === 0 ? (
              <p className="typo-caption sc-bd10 text-gray-400 pt-10">아직 방명록이 없습니다. 첫 번째로 메시지를 남겨보세요!</p>
            ) : (
              <div className="flex flex-wrap justify-center gap-3">
                {guestbookMessages.slice(0, 6).map((msg, index) => (
                  <div
                    key={msg.id}
                    className="w-[130px] px-3 py-3.5 rounded-lg text-left shadow-sm cursor-pointer transition-transform hover:scale-105"
                    style={{
                      background: cardColors[index % cardColors.length],
                      transform: `rotate(${index % 2 === 0 ? -3 : 2}deg)`,
                    }}
                    onClick={() => openGuestbookModal(index)}
                  >
                    {invitation.content.guestbookShowQuestion !== false && msg.question && (
                      <p className="typo-caption text-gray-400 mb-1.5">{msg.question}</p>
                    )}
                    <p className="typo-caption mb-1" style={{ fontFamily: fonts.displayKr, color: themeColors.text }}>{msg.message}</p>
                    <p className="typo-caption text-gray-400">- {msg.guest_name}</p>
                    <div onClick={(e) => e.stopPropagation()}>
                      <GuestbookOwnActions
                        invitationId={isSample ? null : invitationId}
                        message={msg}
                        onUpdated={(id, text) => setGuestbookMessages(prev => prev.map(m => m.id === id ? { ...m, message: text } : m))}
                        onDeleted={(id) => setGuestbookMessages(prev => prev.filter(m => m.id !== id))}
                        className="text-gray-400"
                        style={{ fontSize: '10px', marginTop: '4px' }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
            {guestbookMessages.length > 6 && (
              <p className="typo-caption text-gray-400 mt-4">외 {guestbookMessages.length - 6}개의 메시지</p>
            )}
          </div>
        </AnimatedSection>
      )}

      {/* RSVP Section */}
      {invitation.rsvpEnabled && (
        <AnimatedSection className="px-6 py-10 text-center" style={{ ...texBg(themeColors.texture, themeColors.cardBg) }}>
          <h3 className="typo-body sc-tt13 mb-7" style={{ fontFamily: fonts.displayKr, color: themeColors.text }}>RSVP</h3>
          <p className="typo-body sc-bd13 mb-4" style={{ color: themeColors.text }}>참석 여부를 알려주세요</p>
          <button
            onClick={() => onOpenRsvp?.()}
            className="w-full py-3 rounded-lg typo-caption"
            style={{ background: themeColors.primary, color: '#fff' }}
          >
            참석 여부 전달하기
          </button>
          {invitation.rsvpDeadline && <p className="typo-caption sc-if10 mt-3" style={{ color: '#999' }}>마감일: {formatDateShort(invitation.rsvpDeadline)}</p>}
        </AnimatedSection>
      )}

      {/* Footer */}
      <div className="px-6 py-10 text-center" style={{ ...texBg(themeColors.texture, themeColors.background) }}>
        <p className="typo-caption" style={{ color: '#999' }}>Thank you for celebrating with us</p>
        <p className="typo-caption mt-2" style={{ color: '#ccc' }}>Made with dear drawer</p>
      </div>

      {/* 하단 네비바가 푸터를 가리지 않도록 모바일 전용 여백 (모바일에서 .mobile-frame-content가 display:contents라 JS 패딩이 안 먹힘) */}
      {(navStyle === 'bottom-nav' || navStyle === 'bottom-mini') && (
        <div className="bottom-nav-spacer" style={{ ...texBg(themeColors.texture, themeColors.background) }} aria-hidden />
      )}
    </div>
    </SectionHighlightContext.Provider>
  )
}

// Guestbook Modal Component with swipe functionality
function GuestbookModal({
  messages,
  isOpen,
  startIndex,
  onClose,
  cardColors,
  fonts,
  themeColors,
  showQuestion = true,
}: {
  messages: GuestbookMessage[]
  isOpen: boolean
  startIndex: number
  onClose: () => void
  cardColors: string[]
  fonts: { body: string; displayKr: string; display: string }
  themeColors: { text: string; primary: string; background: string; cardBg: string; gray: string; divider: string }
  showQuestion?: boolean
}) {
  const [currentIndex, setCurrentIndex] = useState(startIndex)
  const [swipingDirection, setSwipingDirection] = useState<'none' | 'up' | 'down'>('none')
  const [dragY, setDragY] = useState(0)
  const touchStartY = useRef(0)
  const isDragging = useRef(false)

  // 무한 루프를 위한 인덱스 계산
  const getLoopedIndex = (index: number) => {
    const len = messages.length
    return ((index % len) + len) % len
  }

  const handleNextCard = () => {
    setSwipingDirection('up')
    setTimeout(() => {
      setCurrentIndex((prev) => getLoopedIndex(prev + 1))
      setSwipingDirection('none')
    }, 300)
  }

  const handlePrevCard = () => {
    setSwipingDirection('down')
    setTimeout(() => {
      setCurrentIndex((prev) => getLoopedIndex(prev - 1))
      setSwipingDirection('none')
    }, 300)
  }

  // Pointer Events - 마우스와 터치 통합 처리
  const handlePointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId)
    touchStartY.current = e.clientY
    isDragging.current = true
    setDragY(0)
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging.current) return
    const deltaY = e.clientY - touchStartY.current
    setDragY(deltaY)
  }

  const handlePointerUp = (e: React.PointerEvent) => {
    (e.target as HTMLElement).releasePointerCapture(e.pointerId)
    isDragging.current = false
    const swipeThreshold = 50
    const tapThreshold = 10

    if (dragY < -swipeThreshold) {
      handleNextCard()
    } else if (dragY > swipeThreshold) {
      handlePrevCard()
    } else if (Math.abs(dragY) < tapThreshold) {
      handleNextCard()
    }
    setDragY(0)
  }

  const handlePointerCancel = () => {
    isDragging.current = false
    setDragY(0)
  }

  // Get visible cards for infinite loop (current and next 2)
  const getVisibleCards = () => {
    const cards = []
    for (let i = 0; i < 3; i++) {
      const idx = getLoopedIndex(currentIndex + i)
      cards.push({ ...messages[idx], _displayIndex: idx })
    }
    return cards
  }
  const visibleCards = getVisibleCards()

  if (!isOpen || messages.length === 0) return null

  // 모달 인라인 스타일 - Portal에서도 확실하게 적용
  const modalStyle: React.CSSProperties = {
    position: 'fixed',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    background: 'rgba(250, 250, 250, 0.55)',
    backdropFilter: 'blur(2px)',
    WebkitBackdropFilter: 'blur(2px)',
    zIndex: 9999,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'auto',
  }

  // 닫기 버튼 스타일
  const closeButtonStyle: React.CSSProperties = {
    position: 'absolute',
    top: 20,
    right: 20,
    width: 44,
    height: 44,
    background: '#fff',
    border: 'none',
    borderRadius: '50%',
    boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 20,
    color: '#666',
    zIndex: 10001,
    pointerEvents: 'auto',
    touchAction: 'manipulation',
  }

  // 카드 스택 스타일
  const stackStyle: React.CSSProperties = {
    position: 'relative',
    width: 280,
    height: 360,
    perspective: 1000,
    pointerEvents: 'auto',
  }

  return (
    <div
      style={modalStyle}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <button
        style={closeButtonStyle}
        onClick={(e) => {
          e.stopPropagation()
          onClose()
        }}
        onTouchEnd={(e) => {
          e.stopPropagation()
          onClose()
        }}
      >
        ✕
      </button>

      <div style={stackStyle}>
        {visibleCards.map((msg, idx) => {
          const actualIndex = (msg as { _displayIndex: number })._displayIndex
          const isTopCard = idx === 0

          // 카드 스타일 - 인라인으로 전체 적용
          const cardStyle: React.CSSProperties = {
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            minHeight: 200,
            padding: '32px 28px',
            background: cardColors[actualIndex % cardColors.length],
            borderRadius: 20,
            boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
            textAlign: 'center',
            transition: dragY !== 0 ? 'none' : 'transform 0.4s ease, opacity 0.4s ease',
            zIndex: 3 - idx,
            transform: isTopCard && dragY !== 0
              ? `translateY(${dragY}px) rotate(${dragY > 0 ? 2 : -2}deg)`
              : isTopCard && swipingDirection === 'up'
              ? 'translateY(-150%) rotate(-5deg)'
              : isTopCard && swipingDirection === 'down'
              ? 'translateY(150%) rotate(5deg)'
              : idx === 1
              ? 'translateY(20px) scale(0.95)'
              : idx === 2
              ? 'translateY(40px) scale(0.9)'
              : undefined,
            opacity: isTopCard && (swipingDirection === 'up' || swipingDirection === 'down')
              ? 0
              : idx === 1
              ? 0.7
              : idx === 2
              ? 0.4
              : 1,
            touchAction: 'none',
            userSelect: 'none',
            WebkitUserSelect: 'none',
            cursor: isTopCard ? 'pointer' : 'default',
            pointerEvents: isTopCard ? 'auto' : 'none',
            WebkitTapHighlightColor: 'transparent',
          }

          return (
            <div
              key={`${msg.id}-${currentIndex}-${idx}`}
              style={cardStyle}
              onPointerDown={isTopCard ? handlePointerDown : undefined}
              onPointerMove={isTopCard ? handlePointerMove : undefined}
              onPointerUp={isTopCard ? handlePointerUp : undefined}
              onPointerCancel={isTopCard ? handlePointerCancel : undefined}
              onClick={isTopCard ? (e) => {
                e.stopPropagation()
                if (Math.abs(dragY) < 10) {
                  handleNextCard()
                }
              } : undefined}
            >
              {showQuestion && msg.question && (
                <p className="typo-caption text-gray-400 mb-3">{msg.question}</p>
              )}
              <p className="typo-body mb-4" style={{ fontFamily: fonts.displayKr, color: themeColors.text }}>
                {msg.message}
              </p>
              <p className="typo-caption text-gray-400">- {msg.guest_name}</p>
            </div>
          )
        })}

        {/* Swipe hint */}
        <div style={{
          position: 'absolute',
          bottom: -50,
          left: '50%',
          transform: 'translateX(-50%)',
          fontSize: 11,
          color: '#aaa',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 6,
        }}>
          터치하거나 밀어서 넘기기
        </div>

        {/* Card counter */}
        <div style={{
          position: 'absolute',
          bottom: -80,
          left: '50%',
          transform: 'translateX(-50%)',
          fontSize: 11,
          color: '#aaa',
        }}>
          {currentIndex + 1} / {messages.length}
        </div>
      </div>
    </div>
  )
}

// 청첩장 전용 에러 Fallback
function InvitationErrorFallback({ resetError }: { resetError: () => void }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="max-w-sm w-full bg-white rounded-2xl shadow-lg p-8 text-center">
        <div className="w-16 h-16 mx-auto mb-4 bg-rose-100 rounded-full flex items-center justify-center">
          <svg className="w-8 h-8 text-rose-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h2 className="text-lg font-medium text-gray-900 mb-2">청첩장을 불러올 수 없습니다</h2>
        <p className="text-gray-500 text-sm mb-6">잠시 후 다시 시도해 주세요.</p>
        <button
          onClick={resetError}
          className="w-full px-5 py-3 bg-rose-500 text-white rounded-xl font-medium hover:bg-rose-600 transition-colors"
        >
          다시 시도
        </button>
      </div>
    </div>
  )
}

function InvitationClientContent({ invitation: dbInvitation, content, isPaid, isPreview = false, overrideColorTheme, overrideFontStyle, skipIntro = false, guestInfo, isSample = false, onIntroScreenChange }: InvitationClientProps) {
  // Transform DB data to display format
  const invitation = transformToDisplayData(dbInvitation, content)

  // Override colorTheme if provided via URL parameter
  const effectiveColorTheme = (overrideColorTheme && overrideColorTheme in colorThemes)
    ? overrideColorTheme as ColorTheme
    : invitation.colorTheme

  // Override fontStyle if provided via URL parameter
  const effectiveFontStyle = (overrideFontStyle && overrideFontStyle in fontStyles)
    ? overrideFontStyle as FontStyle
    : invitation.fontStyle

  // If skipIntro is true, start directly on main page
  const [currentPage, setCurrentPage] = useState<PageType>(skipIntro ? 'main' : 'intro')
  useFrameWidthVar()
  const [introScreen, setIntroScreen] = useState<'cover' | 'invitation'>('cover')

  // 페이지 레벨 핀치줌 방지
  useEffect(() => {
    const preventZoom = (e: TouchEvent) => { if (e.touches.length > 1) e.preventDefault() }
    const preventGesture = (e: Event) => e.preventDefault()
    document.addEventListener('touchmove', preventZoom, { passive: false })
    document.addEventListener('gesturestart', preventGesture, { passive: false } as AddEventListenerOptions)
    document.addEventListener('gesturechange', preventGesture, { passive: false } as AddEventListenerOptions)
    return () => {
      document.removeEventListener('touchmove', preventZoom)
      document.removeEventListener('gesturestart', preventGesture)
      document.removeEventListener('gesturechange', preventGesture)
    }
  }, [])

  // 에디터 프리뷰에 intro screen 상태 전달
  useEffect(() => {
    onIntroScreenChange?.(introScreen)
  }, [introScreen, onIntroScreenChange])

  // skipIntro prop 변경 시 페이지 전환 (에디터 미리보기용)
  useEffect(() => {
    setCurrentPage(skipIntro ? 'main' : 'intro')
  }, [skipIntro])
  const audioRef = useRef<HTMLAudioElement>(null)

  const [introNavHidden, setIntroNavHidden] = useState(true)
  const [openModalType, setOpenModalType] = useState<'none' | 'rsvp'>('none')
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(0)

  // D-Day popup state
  const [showDdayPopup, setShowDdayPopup] = useState(false)
  useEffect(() => {
    if (isPreview) return
    if (invitation.ddayPopup?.enabled) {
      const t = setTimeout(() => setShowDdayPopup(true), 800)
      return () => clearTimeout(t)
    }
  }, [invitation.ddayPopup?.enabled, isPreview])

  // Guestbook modal state (lifted from MainPage for proper positioning)
  const [guestbookModalOpen, setGuestbookModalOpen] = useState(false)
  const guestbookModalIndexRef = useRef(0)
  const [guestbookMessagesForModal, setGuestbookMessagesForModal] = useState<GuestbookMessage[]>([])

  // Tooltip delay - show after 3 seconds on invitation screen
  const [tooltipReady, setTooltipReady] = useState(false)
  useEffect(() => {
    if (currentPage === 'intro' && introScreen === 'invitation') {
      const timer = setTimeout(() => setTooltipReady(true), 3000)
      return () => clearTimeout(timer)
    } else {
      setTooltipReady(false)
    }
  }, [currentPage, introScreen])

  // 인트로 페이지 → 메인이 아닌 경우 navHidden 초기화
  useEffect(() => {
    if (currentPage !== 'intro' || isPreview) {
      setIntroNavHidden(false)
    } else {
      setIntroNavHidden(true)
    }
  }, [currentPage, isPreview])

  // IntroPage에서 "다음 이야기" 보이면 콜백으로 네비바 표시
  const handleNextStoryVisible = useCallback(() => {
    setIntroNavHidden(false)
  }, [])

  // 커스텀 텍스트 색상을 테마에 오버라이드 (사용자 설정이 있으면 적용)
  const baseThemeColors = colorThemes[effectiveColorTheme]
  const isCustomTheme = effectiveColorTheme === 'custom'
  const customAccent = (invitation as any).customAccentColor
  const customBg = (invitation as any).customBgColor
  const customSectionBg = (invitation as any).customSectionBgColor
  const customDivider = (invitation as any).customDividerColor
  const themeColors: ColorConfig = {
    ...baseThemeColors,
    ...(isCustomTheme && customAccent ? { primary: customAccent, secondary: customAccent, accent: customAccent } : {}),
    ...(isCustomTheme && customBg ? { background: customBg } : {}),
    ...(isCustomTheme && customSectionBg ? { sectionBg: customSectionBg } : {}),
    ...(isCustomTheme && customDivider ? { divider: customDivider } : {}),
    texture: textureLayers((invitation as any).bgTexture, (invitation as any).bgTextureStrength),
    text: invitation.bodyTextColor || baseThemeColors.text,
    highlight: invitation.accentTextColor || (isCustomTheme && customAccent ? customAccent : null) || baseThemeColors.highlight || baseThemeColors.primary,
  }
  const fonts = fontStyles[effectiveFontStyle]

  // Show floating button only on invitation screen or main page
  const showFloatingButton = currentPage === 'main' || (currentPage === 'intro' && introScreen === 'invitation')

  // Show music toggle only when BGM is enabled (use bgm object, not media.bgm)
  const showMusicToggle = invitation.bgm?.enabled && !!invitation.bgm?.url

  // Scroll to appropriate position when page changes
  useEffect(() => {
    window.scrollTo(0, 0)
    // 터치로 끌어올리며 넘어온 경우 손을 뗀 뒤의 관성 스크롤이 새 페이지까지 이어져 살짝 내려가 있게 됨
    // → 터치 기기에서만 잠깐(0.3초) 스크롤을 막아 관성을 끊고 다시 맨 위로
    if (typeof window === 'undefined' || !window.matchMedia?.('(pointer: coarse)').matches) return
    const html = document.documentElement
    const body = document.body
    const prevHtml = html.style.overflow
    const prevBody = body.style.overflow
    html.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    const t = setTimeout(() => {
      html.style.overflow = prevHtml
      body.style.overflow = prevBody
      window.scrollTo(0, 0)
    }, 300)
    return () => {
      clearTimeout(t)
      html.style.overflow = prevHtml
      body.style.overflow = prevBody
    }
  }, [currentPage])

  // Prepare contacts for FloatingButton
  const contacts = [
    invitation.groom.phone && (invitation.groom as any)?.phoneEnabled !== false && { name: invitation.groom.name, phone: invitation.groom.phone, role: '신랑', side: 'groom' as const },
    invitation.groom.father.phone && (invitation.groom.father as any)?.phoneEnabled !== false && { name: invitation.groom.father.name, phone: invitation.groom.father.phone, role: '아버지', side: 'groom' as const },
    invitation.groom.mother.phone && (invitation.groom.mother as any)?.phoneEnabled !== false && { name: invitation.groom.mother.name, phone: invitation.groom.mother.phone, role: '어머니', side: 'groom' as const },
    invitation.bride.phone && (invitation.bride as any)?.phoneEnabled !== false && { name: invitation.bride.name, phone: invitation.bride.phone, role: '신부', side: 'bride' as const },
    invitation.bride.father.phone && (invitation.bride.father as any)?.phoneEnabled !== false && { name: invitation.bride.father.name, phone: invitation.bride.father.phone, role: '아버지', side: 'bride' as const },
    invitation.bride.mother.phone && (invitation.bride.mother as any)?.phoneEnabled !== false && { name: invitation.bride.mother.name, phone: invitation.bride.mother.phone, role: '어머니', side: 'bride' as const },
  ].filter(Boolean) as { name: string; phone: string; role: string; side: 'groom' | 'bride' }[]

  // Prepare accounts for FloatingButton - only include if bank info is enabled AND account number exists
  const accounts = invitation.sectionVisibility?.bankAccounts === false ? [] : [
    invitation.groom?.bank?.enabled && invitation.groom?.bank?.account && { name: invitation.groom.name, bank: invitation.groom.bank, role: '신랑', side: 'groom' as const },
    (invitation.groom?.father as any)?.bank?.enabled && (invitation.groom?.father as any)?.bank?.account && { name: invitation.groom.father.name, bank: (invitation.groom.father as any).bank, role: '아버지', side: 'groom' as const },
    (invitation.groom?.mother as any)?.bank?.enabled && (invitation.groom?.mother as any)?.bank?.account && { name: invitation.groom.mother.name, bank: (invitation.groom.mother as any).bank, role: '어머니', side: 'groom' as const },
    invitation.bride?.bank?.enabled && invitation.bride?.bank?.account && { name: invitation.bride.name, bank: invitation.bride.bank, role: '신부', side: 'bride' as const },
    (invitation.bride?.father as any)?.bank?.enabled && (invitation.bride?.father as any)?.bank?.account && { name: invitation.bride.father.name, bank: (invitation.bride.father as any).bank, role: '아버지', side: 'bride' as const },
    (invitation.bride?.mother as any)?.bank?.enabled && (invitation.bride?.mother as any)?.bank?.account && { name: invitation.bride.mother.name, bank: (invitation.bride.mother as any).bank, role: '어머니', side: 'bride' as const },
  ].filter(Boolean) as { name: string; bank: { bank: string; account: string; holder: string; enabled: boolean }; role: string; side: 'groom' | 'bride' }[]

  // 글자 크기 스케일(에디터에서 조정). 1이면 완전 무변경. (카테고리×기본크기)별 클래스로 위계 보존.
  const bodyScale = Number((content as unknown as { bodyFontScale?: number })?.bodyFontScale) || 1
  const titleScale = Number((content as unknown as { titleFontScale?: number })?.titleFontScale) || 1
  const infoScale = Number((content as unknown as { infoFontScale?: number })?.infoFontScale) || 1
  const rp = (px: number, s: number) => Math.round(px * s)

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: globalStyles }} />
      {bodyScale !== 1 && (
        <style dangerouslySetInnerHTML={{ __html: `.story-desc,.greeting-body,.sc-bd13{font-size:${rp(13,bodyScale)}px !important}.sc-bd10{font-size:${rp(10,bodyScale)}px !important}.sc-bd18{font-size:${rp(18,bodyScale)}px !important}` }} />
      )}
      {titleScale !== 1 && (
        <style dangerouslySetInnerHTML={{ __html: `.sc-tt10{font-size:${rp(10,titleScale)}px !important}.sc-tt13{font-size:${rp(13,titleScale)}px !important}.sc-tt14{font-size:${rp(14,titleScale)}px !important}.sc-tt15{font-size:${rp(15,titleScale)}px !important}.sc-tt18{font-size:${rp(18,titleScale)}px !important}.sc-tt26{font-size:${rp(26,titleScale)}px !important}` }} />
      )}
      {infoScale !== 1 && (
        <style dangerouslySetInnerHTML={{ __html: `.sc-if10{font-size:${rp(10,infoScale)}px !important}.sc-if11{font-size:${rp(11,infoScale)}px !important}.sc-if13{font-size:${rp(13,infoScale)}px !important}.sc-if18{font-size:${rp(18,infoScale)}px !important}` }} />
      )}
      <div className="desktop-frame-wrapper">
        {/* 결제 안내 배너 - 핸드폰 프레임 밖 상단 */}
        {!isPaid && !isPreview && (
          <div
            className="payment-notice-banner"
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              zIndex: 10000,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '10px 16px',
              backgroundColor: 'rgba(0, 0, 0, 0.9)',
            }}
          >
            <span
              style={{
                color: 'rgba(255, 255, 255, 0.95)',
                fontSize: '13px',
                fontWeight: 500,
              }}
            >
              결제 후 워터마크가 제거됩니다
            </span>
          </div>
        )}
        <div className="mobile-frame">
          <div className="mobile-frame-screen">
            <div className="mobile-frame-content">
              <WatermarkOverlay isPaid={isPaid || isPreview} className="dd-fw-root relative w-full min-h-screen">
                {/* 사용자 글 단락: 휴대폰 폭과 상관없이 같은 줄바꿈 + 단어 단위 줄바꿈 (src/lib/fixedTextWidth.ts) */}
                <style dangerouslySetInnerHTML={{ __html: FIXED_TEXT_WIDTH_CSS }} />
                <div
                  className={`relative w-full min-h-screen overflow-x-hidden theme-${invitation.colorTheme} ${effectiveFontStyle === 'romantic' ? 'font-romantic' : ''}`}
                  style={{
                    ...texBg(themeColors.texture, themeColors.background),
                    fontFamily: fonts.body,
                    color: invitation.bodyTextColor || themeColors.text,
                    ...(invitation.accentTextColor ? { '--text-accent': invitation.accentTextColor } as React.CSSProperties : {}),
                    ...(invitation.highlightColor ? { '--highlight-white': invitation.highlightColor } as React.CSSProperties : {}),
                  }}
                >
                  {/* Page Content */}
                  {currentPage === 'intro' ? (
                    <IntroPage
                      invitation={invitation}
                      invitationId={dbInvitation.id}
                      fonts={fonts}
                      themeColors={themeColors}
                      onNavigate={setCurrentPage}
                      onScreenChange={setIntroScreen}
                      onNextStoryVisible={handleNextStoryVisible}
                      introSettings={invitation.intro as IntroSettings}
                      guestInfo={guestInfo}
                    />
                  ) : (
                    <MainPage
                      invitation={invitation}
                      invitationId={dbInvitation.id}
                      fonts={fonts}
                      themeColors={themeColors}
                      onNavigate={setCurrentPage}
                      onOpenRsvp={() => { setOpenModalType('rsvp'); if (isPreview) window.dispatchEvent(new CustomEvent('editor-open-rsvp')) }}
                      onOpenLightbox={(index) => {
                        setLightboxIndex(index)
                        setLightboxOpen(true)
                      }}
                      onOpenGuestbookModal={(index, messages) => {
                        guestbookModalIndexRef.current = index
                        setGuestbookMessagesForModal(messages)
                        setGuestbookModalOpen(true)
                        document.body.classList.add('guestbook-modal-open')
                      }}
                      audioRef={audioRef}
                      showMusicToggle={showMusicToggle}
                      shouldAutoPlay={
                        invitation.bgm?.autoplay === true && currentPage === 'main'
                      }
                      isSample={isSample}
                      navStyle={content?.navStyle || 'hamburger'}
                    />
                  )}

                  {/* Top-level Music Toggle for intro/invitation auto-play */}
                  {(invitation.bgm?.startPage === 'intro' || invitation.bgm?.startPage === 'invitation') && invitation.bgm?.enabled && !!invitation.bgm?.url && (
                    <MusicToggle
                      audioRef={audioRef}
                      isVisible={currentPage === 'intro' && introScreen === 'invitation'}
                      showNotification={invitation.bgm?.showNotification}
                      notificationText={invitation.bgm?.notificationText}
                      shouldAutoPlay={
                        invitation.bgm?.autoplay === true && (() => {
                          const sp = invitation.bgm?.startPage || 'main'
                          if (sp === 'intro') return currentPage === 'intro' || currentPage === 'main'
                          if (sp === 'invitation') return (currentPage === 'intro' && introScreen === 'invitation') || currentPage === 'main'
                          return currentPage === 'main'
                        })()
                      }
                    />
                  )}

                  {/* Background Music (use bgm object, not media.bgm) */}
                  {invitation.bgm?.enabled && invitation.bgm?.url && (
                    <audio ref={audioRef} loop preload="none">
                      <source src={invitation.bgm.url} type="audio/mpeg" />
                    </audio>
                  )}
                </div>
              </WatermarkOverlay>
            </div>

            {/* Fixed UI elements - outside scroll container */}
            <div className="mobile-frame-fixed-ui">
              {/* Floating Button */}
              {showFloatingButton && !isPreview && (
                <GuestFloatingButton
                  themeColors={readableOn(themeColors, themeColors.cardBg)}
                  fonts={fonts}
                  openModal={openModalType}
                  onModalClose={() => setOpenModalType('none')}
                  showTooltip={false}
                  showLocation={invitation.wedding.showVenue !== false}
                  showDate={invitation.wedding.showDate !== false}
                  navStyle={currentPage === 'intro' ? 'bottom-nav' : (content?.navStyle || 'hamburger')}
                  navHidden={currentPage === 'intro' && introNavHidden}
                  invitation={{
                    venue_name: invitation.wedding.venue.name,
                    venue_address: invitation.wedding.venue.address,
                    contacts,
                    accounts,
                    directions: invitation.wedding.directions,
                    rsvpEnabled: invitation.rsvpEnabled,
                    rsvpAllowGuestCount: invitation.rsvpAllowGuestCount,
                    rsvpMealOption: invitation.rsvpMealOption,
                    rsvpShuttleOption: invitation.rsvpShuttleOption,
                    rsvpAfterPartyOption: invitation.rsvpAfterPartyOption,

                    rsvpOptionTitles: invitation.rsvpOptionTitles,
                    rsvpNotice: invitation.rsvpNotice,
                    rsvpPhoneOption: invitation.rsvpPhoneOption,
                    rsvpSideDetail: invitation.rsvpSideDetail,
                    rsvpSideDetailOptions: invitation.rsvpSideDetailOptions,
                    rsvpMessagePlaceholder: invitation.rsvpMessagePlaceholder,
                    invitationId: invitation.id,
                    groomName: invitation.groom.name,
                    brideName: invitation.bride.name,
                    weddingDate: invitation.wedding.date,
                    weddingTime: invitation.wedding.timeDisplay || invitation.wedding.time,
                    thumbnailUrl: content?.meta?.kakaoThumbnail || content?.meta?.ogImage || invitation.media?.coverImage || invitation.gallery?.images?.[0] || '',
                    shareTitle: content?.meta?.title,
                    shareDescription: content?.meta?.description,
                    kakaoThumbnailRatio: content?.meta?.kakaoThumbnailRatio,
                  }}
                />
              )}

              {/* Gallery Lightbox */}
              {invitation.galleryLightboxVariant && invitation.galleryLightboxVariant > 0 ? (
                <GalleryLightboxVariant
                  images={invitation.gallery?.images || []}
                  isOpen={lightboxOpen}
                  initialIndex={lightboxIndex}
                  onClose={() => setLightboxOpen(false)}
                  variant={invitation.galleryLightboxVariant}
                  zoomEnabled={invitation.gallery?.zoomEnabled === true}
                />
              ) : (
                <GalleryLightbox
                  images={invitation.gallery?.images || []}
                  isOpen={lightboxOpen}
                  initialIndex={lightboxIndex}
                  onClose={() => setLightboxOpen(false)}
                  zoomEnabled={invitation.gallery?.zoomEnabled === true}
                />
              )}

              {/* Guestbook Modal - Portal로 body에 직접 렌더링 */}
              {guestbookModalOpen && typeof document !== 'undefined' && createPortal(
                <GuestbookModal
                  key={`guestbook-${guestbookModalIndexRef.current}`}
                  messages={guestbookMessagesForModal}
                  isOpen={guestbookModalOpen}
                  startIndex={guestbookModalIndexRef.current}
                  onClose={() => {
                    setGuestbookModalOpen(false)
                    document.body.classList.remove('guestbook-modal-open')
                  }}
                  cardColors={['#FFF9F0', '#F0F7FF', '#F5FFF0', '#FFF0F5', '#F0FFFF']}
                  fonts={fonts}
                  themeColors={readableOn(themeColors, themeColors.cardBg)}
                  showQuestion={invitation.content.guestbookShowQuestion !== false}
                />,
                document.body
              )}
            </div>
          </div>
        </div>
      </div>
      {showDdayPopup && invitation.ddayPopup?.enabled && invitation.wedding.showDate !== false && (
        <DdayPopupOverlay
          data={invitation.ddayPopup}
          weddingDate={invitation.wedding.date}
          isPreview={isPreview}
          onDismiss={() => setShowDdayPopup(false)}
          pointColor={themeColors.accent}
          fontFamily={resolveKoreanFontFamily(invitation.fontStyle)}
        />
      )}
    </>
  )
}

// ErrorBoundary로 감싼 최종 컴포넌트 - FAMILY 템플릿 전용
export default function InvitationClientFamily(props: InvitationClientProps) {
  return (
    <ErrorBoundary
      fallback={<InvitationErrorFallback resetError={() => window.location.reload()} />}
    >
      <InvitationClientContent {...props} />
    </ErrorBoundary>
  )
}
