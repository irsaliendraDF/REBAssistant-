import type { ReactNode } from 'react'
import Link from 'next/link'

/**
 * The way out of a screen.
 *
 * Full-size text in the brand green with an arrow, and no box. It was once
 * extra-small muted text, which people could not find. It then became a bordered
 * button, and with two of them on every step they competed with the action the
 * screen is for.
 *
 * Two versions with one appearance. Leaving a page is a link; stepping back
 * through the workflow is a form submission, because it writes a state change
 * and a transition record. They look identical on purpose: the researcher should
 * not have to learn that two things which do the same job wear different
 * clothes.
 */

const CONTROL_CLASSES =
  'inline-flex items-center gap-2 py-1 text-sm font-medium text-forest underline-offset-4 hover:underline'

function BackArrow() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-3.5 w-3.5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M9.5 3 4.5 8l5 5" />
    </svg>
  )
}

export function BackLink({
  href = '/dashboard',
  label = 'All Applications',
}: {
  href?: string
  label?: string
}) {
  return (
    <Link href={href} className={CONTROL_CLASSES}>
      <BackArrow />
      {label}
    </Link>
  )
}

/** For going back a workflow step. Must sit inside a form with the action set. */
export function BackButton({ children }: { children: ReactNode }) {
  return (
    <button type="submit" className={CONTROL_CLASSES}>
      <BackArrow />
      {children}
    </button>
  )
}
