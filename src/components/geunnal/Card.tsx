'use client'
import { HTMLAttributes } from 'react'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  noPadding?: boolean
}

export default function GeunnalCard({ noPadding, className = '', children, ...props }: CardProps) {
  return (
    <div
      className={`bg-white border border-[#E6E6E8] ${noPadding ? '' : 'p-4'} ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}
