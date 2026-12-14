'use client'

import { useActionState, useRef, useState, useTransition } from 'react'

import {
  acceptProposalSuggestion,
  suggestProposalAnswers,
  type SuggestState,
} from '@/app/project/[id]/proposal/actions'
import { PROPOSAL_MAX_CHARS, type ProposalSuggestion } from '@/lib/proposal/proposal'

/**
 * Bringing in a proposal, on the researcher's screen.
 *
 * A file is read here, in the browser, and only its text goes any further. The
 * text lands in the box first, so the researcher sees exactly what would be sent
 * and can take anything out before sending it.
 *
 * Suggestions come back to this screen and are held here only. Each one has its
 * own button, and that button saves that one answer. There is no button that
 * accepts them all: an answer in an ethics application is something a person
 * read.
 */

const MAX_FILE_BYTES = 15 * 1024 * 1024

async function readProposalFile(file: File): Promise<string> {
  const name = file.name.toLowerCase()
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('That file is larger than 15 MB. Paste the text instead.')
  }
  if (name.endsWith('.txt') || name.endsWith('.md')) return file.text()

  const buffer = await file.arrayBuffer()

  if (name.endsWith('.docx')) {
    const mammoth = await import('mammoth/mammoth.browser')
    const result = await mammoth.extractRawText({ arrayBuffer: buffer })
    return result.value
  }

  if (name.endsWith('.pdf')) {
    const { extractText, getDocumentProxy } = await import('unpdf')
    const pdf = await getDocumentProxy(new Uint8Array(buffer))
    const { text } = await extractText(pdf, { mergePages: true })
    return text
  }

  throw new Error('The tool reads Word (.docx), PDF and plain text files. Paste the text instead.')
}

const IDLE: SuggestState = { status: 'idle' }

export function ProposalImport({ projectId }: { projectId: string }) {
  const [state, formAction, pending] = useActionState(suggestProposalAnswers, IDLE)
  const [text, setText] = useState('')
  const [fileNote, setFileNote] = useState<{ tone: 'ok' | 'alert'; message: string } | null>(null)
  const [reading, setReading] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  async function onFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setReading(true)
    setFileNote(null)
    try {
      const read = (await readProposalFile(file)).replace(/\r\n/g, '\n').trim()
      if (read.length === 0) {
        setFileNote({
          tone: 'alert',
          message:
            'No text could be read from that file. A scanned PDF holds pictures of pages, not text. Paste the text instead.',
        })
      } else {
        setText(read)
        setFileNote({
          tone: 'ok',
          message: `Read ${read.length.toLocaleString('en-CA')} characters from ${file.name}. The text is in the box below. The file itself was not sent anywhere.`,
        })
      }
    } catch (error) {
      setFileNote({
        tone: 'alert',
        message:
          error instanceof Error && error.message.length < 160
            ? error.message
            : 'That file could not be read. Paste the text instead.',
      })
    } finally {
      setReading(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const tooLong = text.length > PROPOSAL_MAX_CHARS

  return (
    <div className="space-y-8">
      <form action={formAction} className="space-y-4 rounded-lg border border-line bg-white p-6">
        <input type="hidden" name="projectId" value={projectId} />

        <div>
          <label htmlFor="proposal-file" className="block text-sm font-medium text-ink">
            Choose a File
          </label>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Word (.docx), PDF or plain text. The file is read on your computer and its text is put
            in the box below.
          </p>
          <input
            ref={fileInput}
            id="proposal-file"
            type="file"
            accept=".docx,.pdf,.txt,.md"
            onChange={onFile}
            disabled={reading || pending}
            className="mt-2 block text-sm text-muted file:mr-3 file:rounded-md file:border file:border-line file:bg-white file:px-3 file:py-2 file:text-xs file:font-medium file:text-forest"
          />
          {reading ? <p className="mt-2 text-xs text-muted">Reading the file.</p> : null}
          {fileNote ? (
            <p
              className={`mt-2 text-xs leading-relaxed ${
                fileNote.tone === 'alert' ? 'font-medium text-alert' : 'text-muted'
              }`}
            >
              {fileNote.message}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="proposal-text" className="block text-sm font-medium text-ink">
            Or Paste the Text
          </label>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            This is what is sent. Take out anything you do not want sent, including the names of
            people, before you continue.
          </p>
          <textarea
            id="proposal-text"
            name="proposal"
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={14}
            className="mt-2 w-full rounded-md border border-line bg-white px-3 py-2 text-sm leading-relaxed text-ink"
          />
          <p className={`mt-1 text-xs ${tooLong ? 'font-medium text-alert' : 'text-faint'}`}>
            {text.length.toLocaleString('en-CA')} of {PROPOSAL_MAX_CHARS.toLocaleString('en-CA')}{' '}
            characters.
            {tooLong ? ' Remove the reference list and appendices to bring it under the limit.' : ''}
          </p>
        </div>

        <button
          type="submit"
          disabled={pending || reading || tooLong || text.trim().length === 0}
          className="rounded-md bg-forest px-4 py-2.5 text-sm font-medium text-white transition hover:bg-forest-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? 'Reading the Proposal. This Can Take a Minute.' : 'Suggest Answers With AI'}
        </button>
      </form>

      {state.status === 'failed' ? (
        <p className="rounded-md border border-alert/40 bg-alert-soft px-4 py-3 text-xs leading-relaxed text-alert">
          {state.message}
        </p>
      ) : null}

      {state.status === 'ready' ? (
        <Suggestions
          key={state.suggestions.map((item) => item.key).join('|')}
          projectId={projectId}
          suggestions={state.suggestions}
          modelVersion={state.modelVersion}
        />
      ) : null}
    </div>
  )
}

function Suggestions({
  projectId,
  suggestions,
  modelVersion,
}: {
  projectId: string
  suggestions: ProposalSuggestion[]
  modelVersion: string
}) {
  if (suggestions.length === 0) {
    return (
      <div className="rounded-lg border border-line bg-surface p-5">
        <p className="text-sm font-medium text-ink">No Suggestions</p>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
          The tool did not find an answer to any intake question in that text. Nothing was changed.
        </p>
      </div>
    )
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-ink">
          {suggestions.length === 1
            ? 'One Suggested Answer'
            : `${suggestions.length} Suggested Answers`}
        </h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
          Nothing below is saved yet. Read each one against your proposal, change it if it is not
          what you mean, and use the ones you want. Any you leave are discarded when you leave this
          page. Questions the proposal did not answer are not listed, and you answer those in
          intake as usual.
        </p>
      </div>

      <ul className="space-y-4">
        {suggestions.map((suggestion) => (
          <SuggestionCard
            key={suggestion.key}
            projectId={projectId}
            suggestion={suggestion}
            modelVersion={modelVersion}
          />
        ))}
      </ul>
    </section>
  )
}

function SuggestionCard({
  projectId,
  suggestion,
  modelVersion,
}: {
  projectId: string
  suggestion: ProposalSuggestion
  modelVersion: string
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
      const result = await acceptProposalSuggestion({
        projectId,
        key: suggestion.key,
        value,
        modelVersion,
      })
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
          Using the suggestion replaces that answer.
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
