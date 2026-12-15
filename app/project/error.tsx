'use client'

import { ErrorNotice } from '@/components/error-notice'

/** Inside the signed-in layout, so the header stays and the way out is visible. */
export default function ProjectError({ error, retry }: { error: Error; retry: () => void }) {
  return <ErrorNotice error={error} retry={retry} />
}
