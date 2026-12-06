'use client'

import { useParams, useRouter } from 'next/navigation'
import { Button } from '@/components/admin/ui/Button'
import {
  UsersIcon, ClipboardIcon, ShareIcon,
  type IconProps,
} from '@/components/admin/DashboardIcons'

interface GuideStep {
  Icon: React.ComponentType<IconProps>
  title: string
  description: string
  details: string[]
}

// 세 단계만 — 하객 추가 → 카톡으로 보내기 → 회신 확인 (부모님이 한눈에)
const guideSteps: GuideStep[] = [
  {
    Icon: UsersIcon,
    title: '하객 추가',
    description: '이름을 적고 관계 · 호칭을 눌러 고르세요',
    details: ['같은 인사말이면 [+ 하객 추가]로 여러 분을 한 번에 넣을 수 있어요'],
  },
  {
    Icon: ShareIcon,
    title: '카톡으로 보내기',
    description: '하객마다 노란 [카톡으로 보내기]를 누르세요',
    details: ['열어 보시면 이름 옆에 [읽음]으로 바뀌어요'],
  },
  {
    Icon: ClipboardIcon,
    title: '참석 회신 확인',
    description: '참석 · 불참과 축하 메시지를 한곳에서 봐요',
    details: [],
  },
]

export default function AdminGuidePage() {
  const params = useParams()
  const router = useRouter()
  const inviteId = params.inviteId as string

  const handleGoToAdmin = () => {
    router.push(`/invite/${inviteId}/admin`)
  }

  return (
    <div
      className="min-h-screen pb-24"
      style={{ backgroundColor: '#FAFAF8' }}
    >
      {/* 헤더 */}
      <header
        className="sticky top-0 z-40 px-4 py-4"
        style={{ backgroundColor: '#FAFAF8', borderBottom: '1px solid #ECE9E3' }}
      >
        <div className="text-xs tracking-[2px]" style={{ color: '#857568' }}>
          USER GUIDE
        </div>
        <h1 className="text-lg font-semibold" style={{ color: '#1A1A1A' }}>
          하객 관리 사용 가이드
        </h1>
      </header>

      {/* 가이드 단계들 */}
      <div className="px-4 pt-5 space-y-4">
        {guideSteps.map((step, index) => (
          <div
            key={index}
            className="rounded-2xl overflow-hidden"
            style={{ backgroundColor: '#FFF' }}
          >
            {/* 단계 헤더 */}
            <div className="flex items-center gap-3 px-5 py-4" style={{ borderBottom: '1px solid #ECE9E3' }}>
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
                style={{ backgroundColor: '#F1EDE7' }}
              >
                <step.Icon size={19} color="#8A8378" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className="text-xs font-bold px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: '#857568', color: '#FFF' }}
                  >
                    STEP {index + 1}
                  </span>
                  <span className="text-[17px] font-semibold" style={{ color: '#1A1A1A' }}>
                    {step.title}
                  </span>
                </div>
                <p className="text-[15px] mt-1 break-keep" style={{ color: '#555' }}>
                  {step.description}
                </p>
              </div>
            </div>

            {/* 단계 상세 */}
            {step.details.length > 0 && <div className="px-5 py-4">
              <ul className="space-y-2">
                {step.details.map((detail, detailIndex) => (
                  <li key={detailIndex} className="flex items-start gap-2">
                    <span className="text-xs mt-0.5" style={{ color: '#857568' }}>•</span>
                    <span className="text-[15px] break-keep" style={{ color: '#555' }}>
                      {detail}
                    </span>
                  </li>
                ))}
              </ul>
            </div>}
          </div>
        ))}
      </div>

      {/* 하단 버튼 */}
      <div
        className="fixed bottom-0 left-0 right-0 px-4 py-4"
        style={{
          backgroundColor: '#FAFAF8',
          borderTop: '1px solid #ECE9E3',
          paddingBottom: 'calc(16px + env(safe-area-inset-bottom))',
        }}
      >
        <div className="max-w-[480px] mx-auto">
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={handleGoToAdmin}
          >
            관리 페이지로 이동
          </Button>
        </div>
      </div>
    </div>
  )
}
