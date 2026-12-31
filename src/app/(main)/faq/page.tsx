'use client'

import Link from 'next/link'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'

const faqItems = [
  {
    question: '후기이벤트 어떻게 참여하나요?',
    answer: `네이버 블로그에 디어드로어 청첩장 사용 후기를 작성해주시면 참여하실 수 있습니다.\n\n• 네이버 블로그: 제목에 디어드로어 포함, 사진 3장 이상 업로드\n\nURL을 카카오톡 채널로 남겨주시면 확인 후 이벤트코드를 전달드립니다.`,
  },
  {
    question: '결제 전에 만들어 볼 수 있나요?',
    answer: `네. 카카오 로그인 후 바로 만들 수 있습니다. 결제 전에도 실제 화면 그대로 미리 보고 공유 링크까지 확인하실 수 있습니다.

결제하지 않은 청첩장은 만든 날로부터 7일 후 자동으로 삭제됩니다.`,
  },
  {
    question: '모바일 청첩장 제작 전 QR코드를 미리 받을 수 있나요?',
    answer: `네, 청첩장 제작을 시작하시면 내 청첩장 → 공유에서 QR코드를 바로 받으실 수 있어요.

QR코드는 해당 청첩장에 연결되어 있어 이후 사진이나 문구를 수정하거나 청첩장 주소를 변경하셔도 그대로 사용하실 수 있습니다.

다만, 결제하지 않은 청첩장은 제작일로부터 7일 후 자동 삭제되며, QR코드로도 접속하실 수 없어요.

종이 청첩장에 QR코드를 인쇄하실 예정이라면 결제 및 워터마크 제거를 완료하신 후 인쇄해 주세요.

청첩장을 새로 만들거나 복제하는 경우에는 새로운 QR코드가 생성되니 참고해 주세요.`,
  },
  {
    question: '미리 만들고 사진 수정은 계속 가능한가요?',
    answer: `네, 가능합니다! 청첩장을 먼저 만들어두고 결혼식 당일까지 사진 · 문구 · 순서를 몇 번이든 수정하실 수 있습니다. 내 청첩장 목록에서 수정할 청첩장을 선택하면 편집 화면으로 이동합니다.

예식 다음 날부터는 편집이 닫힙니다.`,
  },
  {
    question: '혼주용 청첩장은 양가 다르게 커스텀 공유가 가능한가요?',
    answer: `네, 가능합니다. 혼주용(부모님이 보내는) 청첩장은 신랑측/신부측 각각 별도로 제작하실 수 있습니다. 청첩장 만들기에서 혼주용 템플릿을 선택한 뒤, 신랑측과 신부측을 각각 만들어 다른 링크로 공유하시면 됩니다.`,
  },
  {
    question: '세부 내용은 커스텀이 어렵나요?',
    answer: `아닙니다! 템플릿마다 섹션 구성이 다르며, 텍스트 · 사진 · 배경음악 · 컬러 등 대부분의 요소를 자유롭게 커스텀하실 수 있습니다. OUR/FAMILY 템플릿은 스토리 초안 기능을 활용하면 질문에 답하는 것만으로 맞춤형 스토리도 자동 생성됩니다. 추가적인 커스텀이 필요하시면 카카오톡으로 문의해주세요.`,
  },
  {
    question: '하객이 찍은 사진은 어떻게 받나요?',
    answer: `내 서랍(Our Drawer)에서 Google Drive를 연결하고 '하객 사진 받기'를 켜면 하객 사진 공유 링크가 만들어집니다. 하객이 이 링크로 보낸 사진과 영상은 두 분의 Google Drive에 바로 모입니다. 청첩장에 사진 공유 팝업을 띄울 수도 있습니다.`,
  },
  {
    question: '예식이 끝나면 청첩장은 어떻게 되나요?',
    answer: `• 결제 완료된 청첩장: 예식일로부터 30일 후 공개(청첩장 링크)만 종료됩니다. 방명록 · 하객이 보내준 사진 · 메시지 등 기록은 삭제되지 않고 내 서랍(Our Drawer)에 남아 있습니다.
• 청첩장 소장 서비스를 이용하시면 디어드로어 서비스 운영 기간 동안 청첩장을 계속 열람하실 수 있습니다. (구매 옵션 15,000원 또는 스마트스토어 포토리뷰 작성 시 무료)
• 미결제 청첩장: 생성일로부터 7일 후 자동 삭제됩니다.

내 청첩장 목록에서 남은 기간을 확인하실 수 있습니다.`,
  },
  {
    question: '결제 완료했는데 미결제로 뜨고 있어요.',
    answer: `결제 후 내 청첩장보기 > 해당 청첩장의 대시보드 > 워터마크 제거하기 > 주문번호 · 주문자명 · 연락처를 입력하고 환불 기준에 동의한 뒤 '워터마크 제거 요청하기'를 눌러주세요. (새벽시간에는 확인이 어렵습니다.) 입력 후에도 미결제로 표시된다면 카카오톡으로 문의해주시면 빠르게 확인 도와드리겠습니다.`,
  },
  {
    question: '구매 후 환불이 가능한가요?',
    answer: `결제일로부터 7일 이내, 워터마크 제거 전이라면 환불이 가능합니다.

워터마크 제거 후에는 디지털 상품의 특성상 단순 변심에 의한 환불이 불가하므로, 청첩장을 충분히 확인하신 후 워터마크 제거를 요청해 주세요.

단, 상품의 하자 등 관계 법령에 따른 환불 사유가 있는 경우에는 해당 법령을 따릅니다.`,
  },
  {
    question: '데이드로어(청첩장 모임 관리)는 언제부터 이용가능한가요?',
    answer: `청첩장 모임 관리 서비스(데이드로어)는 워터마크 제거 후 이용 가능합니다! 내 청첩장 목록에서 '청첩장 모임관리' 버튼을 통해 바로 이용하실 수 있으며, 모임 일정 · 참석자 관리 · 포토부스 등 다양한 기능을 제공합니다.`,
  },
  {
    question: '게스트북 내용은 어떻게 삭제하나요?',
    answer: `내 청첩장 > 해당 청첩장의 대시보드 > 방명록에서 삭제할 메시지 옆의 '삭제' 버튼을 눌러 개별적으로 삭제하실 수 있습니다.`,
  },
  {
    question: '커스텀 URL을 설정할 수 있나요?',
    answer: `네, 가능합니다! 청첩장 편집 화면에서 원하시는 URL을 직접 설정하실 수 있습니다. 예를 들어 invite.deardrawer.com/i/jihoon-seoyeon 처럼 두 분의 이름이나 원하는 문구로 만들 수 있습니다. 이미 사용 중인 URL은 자동으로 중복 확인되며, 설정 후에도 언제든 변경 가능합니다.`,
  },
  {
    question: '청첩장에 사용된 폰트의 출처가 궁금해요.',
    answer: `청첩장 폰트는 모두 상업적 이용과 웹 사용이 허용된 무료 폰트를 사용합니다.\n\n• 감성 명조: 본 서비스에는 부산광역시가 제작한 '부산단디체(부산단디명조)'가 사용되었습니다. (공공누리 제1유형)`,
  },
]

export default function FaqPage() {
  return (
    <div className="container mx-auto max-w-3xl py-20 px-6">
      <h1 className="text-2xl font-bold text-gray-900 tracking-tight mb-2">
        자주 묻는 질문
      </h1>
      <p className="text-sm text-gray-500 mb-10">
        고객님들이 자주 묻는 질문을 모았습니다.
      </p>

      <Accordion type="single" collapsible className="w-full">
        {faqItems.map((item, index) => (
          <AccordionItem key={index} value={`item-${index}`}>
            <AccordionTrigger className="text-left text-sm font-medium text-gray-900 hover:no-underline">
              Q{index + 1}. {item.question}
            </AccordionTrigger>
            <AccordionContent className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
              {item.answer}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>

      <div className="mt-12 p-6 bg-gray-50 rounded-xl text-center">
        <p className="text-sm text-gray-700 mb-1">
          원하시는 답변을 찾지 못하셨나요?
        </p>
        <p className="text-sm text-gray-500 mb-4">
          카카오톡 채널로 편하게 문의해주세요.
        </p>
        <a
          href="https://pf.kakao.com/_bEpxen/chat"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FEE500] text-[#3C1E1E] text-sm font-medium rounded-full hover:bg-[#FDD800] transition-colors"
        >
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 3c-5.52 0-10 3.58-10 8 0 2.84 1.86 5.33 4.66 6.73-.15.54-.96 3.48-1 3.64 0 .07.02.14.08.19.06.05.14.06.21.03.28-.04 3.22-2.12 4.55-3 .49.07.99.11 1.5.11 5.52 0 10-3.58 10-8s-4.48-8-10-8z"/>
          </svg>
          카카오톡 문의하기
        </a>
      </div>
    </div>
  )
}
