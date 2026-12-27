'use client'

import { Suspense } from 'react'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import ThankYouStudio from '@/components/thank-you/editor/ThankYouStudio'

export default function ThankYouEditorPage() {
  return (
    <ErrorBoundary fallback={<div className="ed-ui h-screen flex items-center justify-center text-sm text-gray-500">에디터를 불러오는 중 문제가 발생했습니다.</div>}>
      <Suspense fallback={<div className="ed-ui h-screen flex items-center justify-center bg-white"><div className="animate-spin rounded-full h-6 w-6 border border-gray-300 border-t-gray-900" /></div>}>
        <ThankYouStudio />
      </Suspense>
    </ErrorBoundary>
  )
}
