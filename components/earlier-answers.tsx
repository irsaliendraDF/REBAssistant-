'use client'

import { acceptEarlierAnswer } from '@/app/project/[id]/earlier/actions'
import { SuggestionCard } from '@/components/suggestion-card'
import type { ProposalSuggestion } from '@/lib/proposal/proposal'

/**
 * The answers one earlier application could supply, each with its own buttons.
 *
 * Nothing on this screen was written by the AI model here. These are answers the
 * researcher gave before, read from their own account.
 */
export function EarlierAnswers({
  projectId,
  fromProjectId,
  items,
}: {
  projectId: string
  fromProjectId: string
  items: ProposalSuggestion[]
}) {
  return (
    <ul className="space-y-4">
      {items.map((item) => (
        <SuggestionCard
          key={item.key}
          suggestion={item}
          replaceNote="Using the earlier answer replaces that answer."
          onAccept={(value) =>
            acceptEarlierAnswer({ projectId, fromProjectId, key: item.key, value })
          }
        />
      ))}
    </ul>
  )
}
