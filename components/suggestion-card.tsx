'use client'

import { useState, useTransition } from 'react'

import type { ProposalSuggestion } from '@/lib/proposal/proposal'

/**
 * One offered answer, with its own two buttons.
 *
 * Shared by the two places an answer is offered rather than typed: a proposal
 * the AI model read, and an earlier application of the researcher's own. In both
 * the rule is the same. The researcher reads the answer, can change it, and it
 * is saved only when they use it. There is no button that accepts them all.
 */

export type SuggestionResult = { ok: true } | { ok: false; message: string }

export function SuggestionCard({
  suggestion,
  onAccept,
  replaceNote = 'Using the suggestion replaces that answer.',
}: {
  suggestion: ProposalSuggestion
  onAccept: (value: string) => Promise<SuggestionResult>
  replaceNote?: string
}) {
  const [value, setValue] = useState(suggestion.suggestion)
  const [status, setStatus] = useState<'open' | 'saved' | 'skipped'>('open')
  const [error, setError] = useState<string | null>(null)
  const [saving, startSaving] = useTransition()
  const fieldId = `suggestion-${suggestion.key}`

  const currentLabel =
    suggestion.options?.find((option) => option.value === suggestion.current)?.label ??
    suggestion.current

  function accept() {
    setError(null)
    startSaving(async () => {
      const result = await onAccept(value)
      if (result.ok) setStatus('saved')
      else setError(result.message)
    })
  }

  return (
    <li className="rounded-lg border border-line bg-white p-5">
      <p className="font-mono text-xs text-faint">
        Section {suggestion.formSection}, {suggestion.sectionTitle.toLowerCase()}
      </p>
      <label htmlFor={fieldId} className="mt-1 block text-sm font-medium leading-relaxed text-ink">
        {suggestion.label}
      </label>

      {suggestion.current ? (
        <p className="mt-2 rounded-md border border-line bg-surface px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap text-muted">
          <span className="font-medium text-ink">You already answered this:</span> {currentLabel}
          <br />
          {replaceNote}
        </p>
      ) : null}

      {suggestion.type === 'choice' && suggestion.options ? (
        <select
          id={fieldId}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          disabled={status !== 'open' || saving}
          className="mt-2 rounded-md border border-line bg-white px-3 py-2 text-sm text-ink"
        >
          {suggestion.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <textarea
          id={fieldId}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          disabled={status !== 'open' || saving}
          rows={suggestion.type === 'text' ? 2 : 5}
          className="mt-2 w-full rounded-md border border-line bg-white px-3 py-2 text-sm leading-relaxed text-ink disabled:bg-surface"
        />
      )}

      {error ? <p className="mt-2 text-xs font-medium text-alert">{error}</p> : null}

      {status === 'saved' ? (
        <p className="mt-3 text-xs font-medium text-forest">
          Saved as your answer. You can still change it in intake.
        </p>
      ) : status === 'skipped' ? (
        <p className="mt-3 text-xs text-muted">
          Not used.{' '}
          <button type="button" onClick={() => setStatus('open')} className="underline">
            Bring It Back
          </button>
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={accept}
            disabled={saving || value.trim().length === 0}
            className="rounded-md bg-forest px-3 py-2 text-xs font-medium text-white transition hover:bg-forest-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? 'Saving.' : 'Use This Answer'}
          </button>
          <button
            type="button"
            onClick={() => setStatus('skipped')}
            disabled={saving}
            className="rounded-md border border-line bg-white px-3 py-2 text-xs font-medium text-muted transition hover:bg-surface-2"
          >
            Do Not Use It
          </button>
        </div>
      )}
    </li>
  )
}
