'use client'
import { HTMLAttributes } from 'react'

// groom · bride · both: 신랑측 · 신부측 · 공동 색 칩 / plain: 면 없이 회색 글자(점심 · D-day 같은 보조 표시)
type BadgeVariant = 'lavender' | 'blush' | 'soft' | 'groom' | 'bride' | 'both' | 'plain'

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
}

const variantStyles: Record<BadgeVariant, string> = {
  lavender: 'px-3 bg-[#F3F3F4] text-[#111111]',
  blush: 'px-3 bg-[#F3F3F4] text-[#6A6A70]',
  soft: 'px-3 bg-[#FAFAFA] text-[#8A8A90]',
  groom: 'px-3 bg-[#D9EDF8] text-[#111111]',
  bride: 'px-3 bg-[#F3DEF9] text-[#111111]',
  both: 'px-3 bg-[#DFDFF9] text-[#111111]',
  plain: 'text-[#3D3D40]',
}

export default function GeunnalBadge({ variant = 'lavender', className = '', children, ...props }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center py-1 text-[12px] font-medium leading-none ${variantStyles[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  )
}
