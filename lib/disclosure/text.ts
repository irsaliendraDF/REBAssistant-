/**
 * AI-use disclosure, guardrail 8.
 *
 * The honesty chain runs the length of the project, so the disclosure appears on
 * three surfaces:
 *
 *   (a) The app's own terms. The researcher consents to how the tool uses their
 *       inputs.
 *   (b) The consent form participants read. The tool hands the researcher a
 *       paragraph to carry into it, so participants are told an AI-assisted
 *       system helped prepare the application behind the study, and, where the
 *       tool drafted the consent form, that it helped draft that too.
 *   (c) The application itself. The Board is told it was prepared with AI
 *       assistance.
 *
 * Wording settled on 2026-10-31, replacing the placeholder text of August. Irene
 * Saliendra reviewed and approved it. It has not been read by a research ethics
 * expert, which `docs/handover.md` records as an open item.
 *
 * Surface (b) was revised on 2026-12-11 (version v2-2026-12). The October text
 * said an AI system helped draft "this consent form" and that the team "reviewed
 * and edited the text". The tool drafts no consent form and cannot observe a
 * review, so both statements were removed.
 *
 * Version v3-2026-12 followed on 2026-12-14, when the tool began drafting
 * consent forms. Surface (b) now has two wordings, and which one is shown is
 * decided from the record of what was drafted, the same way surface (c) is. A
 * study with no consent draft written by the tool keeps the December 11 text
 * unchanged. Surface (c) gained a line naming drafted supporting documents.
 *
 * What is written here is limited to what the tool can know. It does not say
 * that anyone reviewed the text, because the tool cannot observe a review, and it
 * does not say that no participant information was entered, because the tool can
 * only state what it is designed to do and what the researcher was told. Where a
 * sentence does state a human act, it is one the research team makes.
 *
 * Surface (c) is generated from what was actually drafted, so it cannot drift
 * from the truth. That is the whole reason `drafts.ai_generated` is `not null`. A
 * disclosure that says "parts of this were AI-assisted" when nothing was, or
 * stays silent when something was, is worse than none: it teaches a Board that
 * the disclosure carries no information.
 *
 * Whenever any string below changes, change `DISCLOSURE_VERSION`. Consent events
 * are append-only and record which version each researcher agreed to.
 */

export const DISCLOSURE_VERSION = 'v3-2026-12'

/** Surface (a). Shown in the app, before the researcher's inputs are used. */
export const APP_TERMS_DISCLOSURE = `
Research Ethics Board Assistant uses an artificial intelligence model to help draft parts of your application and to point out what may be missing.

What this means:

- What you enter is sent to an AI model operated by Anthropic, to produce draft text and suggestions. These requests may be processed outside Canada.
- Before anything is sent, it passes through an automatic check. The check removes email addresses, telephone numbers, postal codes and street addresses, and refuses to send health numbers, Social Insurance Numbers or dates of birth.
- Do not enter any participant's name, contact details or other identifying information anywhere in this tool. The tool has no place for it, and anything you type in an answer is saved with that answer.
- Every section the model helps to draft is recorded as AI-assisted, so that your application can say so accurately.
- The tool does not submit anything on your behalf and does not decide whether your research is approved. That decision belongs to your Research Ethics Board.
- You remain responsible for everything in your application, including text the tool drafted. Read each draft closely before you use it.
`.trim()

/**
 * Surface (b), where the tool drafted no consent form for the study. A paragraph
 * the researcher carries into the consent form they write themselves.
 *
 * Limited to what the tool can know: it helped with the application, it is
 * designed not to receive participant information, and the team was told not to
 * enter any. It does not say anyone reviewed anything.
 */
export const PARTICIPANT_CONSENT_DISCLOSURE = `
How this study was prepared: an artificial intelligence system helped the research team draft parts of the research ethics application for this study. The research team wrote this consent form and is responsible for its content and for the application.

The AI system was given a description of the study. It is designed not to receive information about you, and the research team was instructed not to enter participants' names, contact details or other identifying information. It is not used to make any decision about you.
`.trim()

/**
 * Surface (b), where the tool wrote a first draft of the consent form. Saying
 * "the research team wrote this consent form" would then be untrue, so this
 * wording says what happened and leaves responsibility where it is.
 *
 * Like the other wording, it states no review. The team's responsibility for the
 * content is a fact about the team; that someone read the draft is not something
 * the tool can observe.
 */
export const PARTICIPANT_CONSENT_DISCLOSURE_DRAFTED = `
How this study was prepared: an artificial intelligence system helped the research team draft parts of the research ethics application for this study, and a first draft of this consent form. The research team is responsible for the content of this consent form and of the application.

The AI system was given a description of the study. It is designed not to receive information about you, and the research team was instructed not to enter participants' names, contact details or other identifying information. It is not used to make any decision about you.
`.trim()

/** Surface (b), chosen from what was actually drafted. */
export function participantConsentDisclosure(consentFormDrafted: boolean): string {
  return consentFormDrafted ? PARTICIPANT_CONSENT_DISCLOSURE_DRAFTED : PARTICIPANT_CONSENT_DISCLOSURE
}

export interface DisclosureFacts {
  /** Form sections whose text was produced with model assistance. */
  aiAssistedSections: string[]
  /** Sections deliberately not drafted by the tool, per guardrail 4. */
  routedSections: string[]
  /** The models that actually produced the AI-assisted text, as recorded on the drafts. */
  modelVersions?: string[]
  /**
   * Supporting documents a model drafted, named in plain words, for example
   * 'consent form'. Listed whether or not the draft travels with the document:
   * the Board is told what was drafted, not what was attached.
   */
  supportingDocuments?: string[]
  /**
   * How many intake answers the researcher accepted from suggestions a model
   * made from a proposal they supplied. Those answers are printed in the
   * application as the research team's own, so the Board is told.
   */
  proposalAnswers?: number
}

/**
 * Surface (c). Written from what actually happened, not from a template with a
 * hopeful sentence in it.
 */
export function boardDisclosure(facts: DisclosureFacts): string {
  const lines: string[] = [
    'Disclosure of artificial intelligence assistance',
    '',
  ]

  const supporting = facts.supportingDocuments ?? []
  const proposalAnswers = facts.proposalAnswers ?? 0

  if (facts.aiAssistedSections.length === 0 && supporting.length === 0 && proposalAnswers === 0) {
    lines.push(
      'This application was prepared using Research Ethics Board Assistant, a drafting tool. ' +
        'At the time this document was produced, no section of it had been generated by an ' +
        'artificial intelligence model. The content below is as entered by the research team.',
    )
  } else {
    lines.push(
      'This application was prepared with the assistance of Research Ethics Board Assistant, ' +
        'which uses an artificial intelligence model to produce draft text from information ' +
        'supplied by the research team.',
      '',
      facts.aiAssistedSections.length > 0
        ? `Sections drafted with AI assistance: ${facts.aiAssistedSections.join(', ')}.`
        : 'No section of the application form was drafted with AI assistance.',
      ...(supporting.length > 0
        ? ['', `Supporting documents drafted with AI assistance: ${supporting.join(', ')}.`]
        : []),
      ...(proposalAnswers > 0
        ? [
            '',
            'The research team supplied a research proposal, and the AI model suggested answers to ' +
              (proposalAnswers === 1
                ? 'one of the tool’s questions from it. The research team accepted that suggestion, with or without changes, before it was used.'
                : `${proposalAnswers} of the tool’s questions from it. The research team accepted each suggestion, with or without changes, before it was used.`),
          ]
        : []),
      '',
      'The research team confirmed the tool’s reading of the methodology before any drafting ' +
        'took place. The research team is responsible for reviewing all AI-assisted text and for ' +
        'the accuracy and completeness of this application.',
    )

    const models = facts.modelVersions ?? []
    if (models.length > 0) {
      lines.push(
        '',
        `${models.length === 1 ? 'Model' : 'Models'} used: ${models.join(', ')}.`,
      )
    }
  }

  if (facts.routedSections.length > 0) {
    lines.push(
      '',
      `The following sections were deliberately not drafted by the tool and were prepared by the ` +
        `research team directly: ${facts.routedSections.join(', ')}. ` +
        'Research involving Indigenous Peoples and community-engaged research are excluded from ' +
        'automated drafting.',
    )
  }

  lines.push(
    '',
    'The tool is designed not to receive or store participant-identifying information, and the ' +
      'research team was instructed not to enter any.',
  )

  return lines.join('\n')
}
