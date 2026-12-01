'use client'

import type { ReactNode } from 'react'

export function MobileMenu({ children }: { children: ReactNode }) {
  return (
    <details
      className="relative md:hidden"
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest('a[href]')) {
          event.currentTarget.open = false
        }
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && event.currentTarget.open) {
          event.currentTarget.open = false
          event.currentTarget.querySelector('summary')?.focus()
        }
      }}
    >
      {children}
    </details>
  )
}
