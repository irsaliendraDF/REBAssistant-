'use client'

import type { ReactNode } from 'react'
import { useFormStatus } from 'react-dom'

/**
 * A submit button for work that takes long enough to look broken.
 *
 * Drafting a section waits on the AI model. Without this the page sat still for
 * the whole wait, and the natural response to a button that does nothing is to
 * press it again. It names what is happening and cannot be pressed twice.
 */
export function SubmitButton({
  children,
  pendingLabel,
  className,
  disabled = false,
}: {
  children: ReactNode
  pendingLabel: string
  className: string
  disabled?: boolean
}) {
  const { pending } = useFormStatus()

  return (
    <button
      type="submit"
      disabled={disabled || pending}
      aria-busy={pending}
      className={`${className} disabled:cursor-wait disabled:opacity-60`}
    >
      <span aria-live="polite">{pending ? pendingLabel : children}</span>
    </button>
  )
}
