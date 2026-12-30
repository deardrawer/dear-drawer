'use client'
import { useState, useRef, KeyboardEvent } from 'react'

interface LoginScreenProps {
  pageId: string
  groomName: string
  brideName: string
  mode: 'login' | 'setup'
  onLoginSuccess: (token: string) => void
}

export default function LoginScreen({ pageId, groomName, brideName, mode, onLoginSuccess }: LoginScreenProps) {
  const [pin, setPin] = useState(['', '', '', ''])
  const [confirmPin, setConfirmPin] = useState(['', '', '', ''])
  const [step, setStep] = useState<'enter' | 'confirm'>('enter')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const inputRefs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ]
  const confirmRefs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ]

  const handleChange = (index: number, value: string, isConfirm: boolean) => {
    if (value.length > 1) return

    const target = isConfirm ? confirmPin : pin
    const setter = isConfirm ? setConfirmPin : setPin
    const refs = isConfirm ? confirmRefs : inputRefs

    const newPin = [...target]
    newPin[index] = value
    setter(newPin)
    setError('')

    if (value && index < 3) {
      refs[index + 1].current?.focus()
    }
  }

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>, isConfirm: boolean) => {
    const target = isConfirm ? confirmPin : pin
    const refs = isConfirm ? confirmRefs : inputRefs

    if (e.key === 'Backspace' && !target[index] && index > 0) {
      refs[index - 1].current?.focus()
    }
  }

  const handleSubmit = async () => {
    const password = pin.join('')
    if (password.length !== 4) {
      setError('4자리 비밀번호를 입력해주세요')
      return
    }

    if (mode === 'setup') {
      if (step === 'enter') {
        // Move to confirm step
        setStep('confirm')
        setError('')
        setTimeout(() => confirmRefs[0].current?.focus(), 100)
        return
      }

      // Confirm step - check match
      const confirmPassword = confirmPin.join('')
      if (confirmPassword.length !== 4) {
        setError('확인 비밀번호를 입력해주세요')
        return
      }
      if (password !== confirmPassword) {
        setError('비밀번호가 일치하지 않습니다')
        setConfirmPin(['', '', '', ''])
        confirmRefs[0].current?.focus()
        return
      }
    }

    setLoading(true)
    setError('')

    try {
      const response = await fetch(`/api/geunnal/${pageId}/auth`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: mode === 'setup' ? 'setup' : 'login',
          password,
        }),
      })

      const data = (await response.json()) as { error?: string; token?: string }

      if (!response.ok) {
        throw new Error(data.error || (mode === 'setup' ? '설정 실패' : '로그인 실패'))
      }

      if (typeof window !== 'undefined') {
        localStorage.setItem(`geunnal-token-${pageId}`, data.token || '')
      }

      onLoginSuccess(data.token || '')
    } catch (err) {
      setError(err instanceof Error ? err.message : '오류가 발생했습니다')
      if (mode === 'setup') {
        setStep('enter')
        setConfirmPin(['', '', '', ''])
      }
      setPin(['', '', '', ''])
      inputRefs[0].current?.focus()
    } finally {
      setLoading(false)
    }
  }

  const isSetupConfirmStep = mode === 'setup' && step === 'confirm'
  const currentPin = isSetupConfirmStep ? confirmPin : pin
  const currentRefs = isSetupConfirmStep ? confirmRefs : inputRefs
  const buttonDisabled = loading || currentPin.join('').length !== 4

  return (
    <div className="min-h-screen flex items-center justify-center px-6 bg-white">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <p className="dd-serif text-[44px] leading-none text-center text-[#111111] mb-8">Day <i>Drawer.</i></p>

        {/* Title */}
        <div className="text-center mb-12">
          <h1 className="text-[16px] font-semibold tracking-[-0.01em] text-[#111111] mb-2">
            {groomName} & {brideName}
          </h1>
          <p className="text-sm text-[#3D3D40]">
            {mode === 'setup' ? '데이드로어 비밀번호 설정' : '데이드로어 청첩장 모임 관리'}
          </p>
        </div>

        {/* PIN Input */}
        <div className="bg-white p-8 ring-1 ring-inset ring-[rgba(17,17,17,0.12)]">
          {(mode !== 'setup' || isSetupConfirmStep) && (
            <p className="text-center text-sm text-[#3D3D40] mb-6">
              {isSetupConfirmStep ? '확인을 위해 한 번 더 입력해주세요' : '4자리 비밀번호를 입력하세요'}
            </p>
          )}

          <div className="flex gap-4 justify-center mb-6">
            {currentPin.map((digit, index) => (
              <input
                key={`${isSetupConfirmStep ? 'confirm' : 'enter'}-${index}`}
                ref={currentRefs[index]}
                type="password"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handleChange(index, e.target.value, isSetupConfirmStep)}
                onKeyDown={(e) => handleKeyDown(index, e, isSetupConfirmStep)}
                className="w-14 h-14 text-center text-2xl font-bold border-2 border-[#E6E6E8] focus:border-[#111111] focus:outline-none transition-colors"
                disabled={loading}
              />
            ))}
          </div>

          {/* Step indicator for setup mode */}
          {mode === 'setup' && (
            <div className="flex justify-center gap-2 mb-4">
              <div className={`w-2 h-2 rounded-full ${step === 'enter' ? 'bg-[#111111]' : 'bg-[#E6E6E8]'}`} />
              <div className={`w-2 h-2 rounded-full ${step === 'confirm' ? 'bg-[#111111]' : 'bg-[#E6E6E8]'}`} />
            </div>
          )}

          {error && (
            <p className="text-center text-sm text-[#F44336] mb-4">{error}</p>
          )}

          <button
            onClick={handleSubmit}
            disabled={buttonDisabled}
            className="w-full py-3 font-semibold text-white bg-[#111111] transition-all disabled:bg-[#F3F3F4] disabled:text-[#8A8A90] disabled:cursor-not-allowed"
          >
            {loading
              ? '처리 중...'
              : mode === 'setup'
                ? isSetupConfirmStep ? '설정 완료' : '다음'
                : '로그인'}
          </button>

          {/* Back button in confirm step */}
          {isSetupConfirmStep && !loading && (
            <button
              onClick={() => {
                setStep('enter')
                setConfirmPin(['', '', '', ''])
                setError('')
                setTimeout(() => inputRefs[0].current?.focus(), 100)
              }}
              className="w-full mt-2 py-2 text-sm text-[#8A8A90] hover:text-[#111111] transition-colors"
            >
              이전으로
            </button>
          )}
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-[#8A8A90] mt-6">
          {mode === 'setup'
            ? '설정한 비밀번호는 다음 접속 시 필요합니다'
            : '비밀번호를 잊으셨나요? 관리자에게 문의하세요.'}
        </p>
      </div>
    </div>
  )
}
