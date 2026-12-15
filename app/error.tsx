'use client'

import { ErrorNotice } from '@/components/error-notice'

/** Everything outside an application: the dashboard, the profile, signing in. */
export default function AppError({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-10">
      <ErrorNotice error={error} retry={retry} />
    </main>
  )
}
