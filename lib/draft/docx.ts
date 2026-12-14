import 'server-only'

import {
  AlignmentType,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx'

import type { CompanionDocument } from '@/lib/documents/companions'
import type { SubmissionReminder } from '@/lib/reminders/submission'

import type { DraftPackage, DraftPart, DraftSection } from './assemble'

/**
 * Renders the assembled draft as a Word document.
 *
 * The researcher reviews, completes and submits this themselves. The tool does
 * not submit anything, which the agreement puts out of scope, and the cover page
 * says so in as many words.
 *
 * Every section that has not been drafted is labelled in the document itself,
 * not only in the interface. A .docx leaves this tool and gets forwarded,
 * printed and read by people who never saw the screen it came from, so it has to
 * carry its own caveats.
 */

const STATUS_LABELS: Record<DraftSection['status'], string> = {
  from_record: 'From your project details',
  awaiting_drafting: 'Not yet drafted',
  ai_drafted: 'Drafted with AI assistance',
  routed: 'Not drafted by this tool',
  no_answers_yet: 'No answers captured yet',
}

export async function renderDocx(draft: DraftPackage): Promise<Buffer> {
  const children: Paragraph[] = [
    new Paragraph({
      text: draft.title,
      heading: HeadingLevel.TITLE,
    }),
    new Paragraph({
      alignment: AlignmentType.LEFT,
      children: [
        new TextRun({
          text: 'Research Ethics Board application, working draft',
          italics: true,
        }),
      ],
    }),
    new Paragraph({
      children: [
        new TextRun({ text: `Institution: ${draft.institution}`, size: 20 }),
      ],
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Generated ${new Date(draft.generatedAt).toISOString().slice(0, 10)}`,
          size: 20,
        }),
      ],
    }),

    paragraphSpacer(),

    new Paragraph({
      children: [
        new TextRun({
          text:
            'This is a working draft prepared with Research Ethics Board Assistant. It is not a ' +
            'submission. It has not been reviewed by a Research Ethics Board, and the tool that ' +
            'produced it does not decide whether research is approved. Complete, check and submit ' +
            'it yourself.',
          bold: true,
        }),
      ],
    }),

    paragraphSpacer(),
    ...disclosureParagraphs(draft.disclosure),
  ]

  if (draft.incompleteSections.length > 0) {
    children.push(
      paragraphSpacer(),
      new Paragraph({
        children: [
          new TextRun({
            text: `Sections with no answers captured yet: ${draft.incompleteSections.join(', ')}.`,
            italics: true,
          }),
        ],
      }),
    )
  }

  for (const section of draft.sections) {
    children.push(...sectionParagraphs(section))
  }

  // Guardrail 8, surface (b). It travels with the document because that is the
  // artefact the researcher works from when they write their consent form. Left
  // only on a screen it would be read once and forgotten, and the participant is
  // the one person in this chain who never sees the tool at all.
  children.push(
    paragraphSpacer(),
    new Paragraph({
      text: 'For Your Participant Consent Form',
      heading: HeadingLevel.HEADING_1,
    }),
    new Paragraph({
      children: [
        new TextRun({
          text:
            'This is not part of the application. Include the following in the consent form ' +
            'participants read, so they are told that an AI-assisted system was involved.',
          italics: true,
        }),
      ],
    }),
    paragraphSpacer(),
    ...disclosureParagraphs(draft.participantDisclosure),
  )

  // The appendices this study needs, for the same reason as the block above: the
  // document is what the researcher works from once they have closed the tool,
  // and the consent form and the instrument get written at a desk, not here.
  for (const supporting of draft.supportingDrafts) {
    children.push(...supportingDraftParagraphs(supporting))
  }
  children.push(...companionParagraphs(draft.companionDocuments, draft.supportingDrafts.length))
  children.push(...reminderParagraphs(draft.reminders))

  const document = new Document({
    creator: 'Research Ethics Board Assistant',
    title: draft.title,
    description: 'Working draft of a Research Ethics Board application. Not a submission.',
    sections: [{ children }],
  })

  // Buffer rather than Blob: the route hands this straight to a Response body.
  return Packer.toBuffer(document)
}

const PART_LABELS: Record<DraftPart['status'], string> = {
  answered: 'Your answer',
  drafted: 'Drafted with AI assistance',
  unanswered: 'No answer captured yet.',
  not_asked: 'Not asked by this tool. Complete on the form.',
  for_form: 'Complete on the form.',
  routed: 'Not drafted by this tool. Prepare it directly.',
}

/**
 * One numbered form question: its number and label, then what the tool holds for
 * it. The researcher copies across number to number, so each answer sits directly
 * under the question it belongs to and nowhere else.
 */
function partParagraphs(part: DraftPart, sectionNumber: string): Paragraph[] {
  const paragraphs: Paragraph[] = []

  // A section with a single question (2.2, 2.12) already shows that number in its
  // heading, so the question line would only repeat it. Section 1's title and
  // Board have no number on the form, so they show the label alone.
  if (part.number !== sectionNumber) {
    const text = /^\d/.test(part.number) ? `${part.number}  ${part.label}` : part.label
    paragraphs.push(
      new Paragraph({
        spacing: { before: 200 },
        children: [new TextRun({ text, bold: true })],
      }),
    )
  }

  if (
    part.status === 'unanswered' ||
    part.status === 'not_asked' ||
    part.status === 'for_form' ||
    part.status === 'routed'
  ) {
    paragraphs.push(
      new Paragraph({
        children: [new TextRun({ text: PART_LABELS[part.status], italics: true, size: 18 })],
      }),
    )
    return paragraphs
  }

  if (part.drafted) {
    paragraphs.push(
      new Paragraph({
        children: [new TextRun({ text: PART_LABELS.drafted, italics: true, size: 18 })],
      }),
    )
    for (const line of part.drafted.split('\n')) {
      paragraphs.push(new Paragraph({ text: line }))
    }
    if (part.answers.length > 0) {
      paragraphs.push(
        new Paragraph({
          children: [new TextRun({ text: 'Your answers behind it', italics: true, size: 18 })],
        }),
      )
    }
  }

  const many = part.answers.length > 1
  for (const answer of part.answers) {
    // A tick list means nothing without the question it answers.
    if (many || part.drafted || answer.choices) {
      paragraphs.push(
        new Paragraph({
          children: [new TextRun({ text: answer.question, italics: true, size: 18 })],
        }),
      )
    }

    if (answer.choices) {
      for (const choice of answer.choices) {
        paragraphs.push(
          new Paragraph({ text: `${choice.selected ? '☒' : '☐'} ${choice.label}` }),
        )
      }
    } else {
      for (const line of answer.answer.split('\n')) {
        paragraphs.push(new Paragraph({ text: line }))
      }
    }
  }

  if (part.note) {
    paragraphs.push(
      new Paragraph({
        children: [new TextRun({ text: part.note, italics: true, size: 18 })],
      }),
    )
  }

  if (part.missing && part.missing.length > 0) {
    paragraphs.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `No answer captured yet: ${part.missing.join('; ')}`,
            italics: true,
            size: 18,
          }),
        ],
      }),
    )
  }

  return paragraphs
}

function sectionParagraphs(section: DraftSection): Paragraph[] {
  const paragraphs: Paragraph[] = [
    paragraphSpacer(),
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      text: `${section.number}  ${section.title}`,
    }),
  ]

  // The form's numbered questions, in the form's order. A section with none (the
  // appendices) falls through to the section-level layout below.
  if (section.parts.length > 0) {
    if (section.note && section.status !== 'from_record') {
      paragraphs.push(
        new Paragraph({
          children: [new TextRun({ text: section.note, size: 18, italics: true })],
        }),
      )
    }

    // A draft the model did not split by question prints whole, once, so nothing
    // it wrote is lost. The answers still sit under their numbers below it.
    const splitByQuestion = section.parts.some((part) => part.drafted)
    if (section.status === 'ai_drafted' && !splitByQuestion && section.content) {
      paragraphs.push(
        new Paragraph({
          children: [
            new TextRun({ text: STATUS_LABELS[section.status], italics: true, size: 18 }),
          ],
        }),
      )
      for (const line of section.content.split('\n')) {
        paragraphs.push(new Paragraph({ text: line }))
      }
    }

    for (const part of section.parts) {
      paragraphs.push(...partParagraphs(part, section.number))

      // The 500-word cap sits on 2.1.1, so the count prints under it.
      if (section.wordLimit && section.content && part.number === `${section.number}.1`) {
        paragraphs.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `${section.wordCount} words. The form allows ${section.wordLimit}.`,
                size: 18,
                italics: true,
                bold: section.overWordLimit,
              }),
            ],
          }),
        )
      }
    }

    return paragraphs
  }

  paragraphs.push(
    new Paragraph({
      children: [
        new TextRun({
          text: STATUS_LABELS[section.status],
          italics: true,
          size: 18,
        }),
      ],
    }),
  )

  if (section.note) {
    paragraphs.push(
      new Paragraph({
        children: [new TextRun({ text: section.note, size: 18, italics: true })],
      }),
    )
  }

  if (section.content) {
    for (const line of section.content.split('\n')) {
      paragraphs.push(new Paragraph({ text: line }))
    }

    if (section.wordLimit) {
      paragraphs.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `${section.wordCount} words. The form allows ${section.wordLimit}.`,
              size: 18,
              italics: true,
              // Advisory, per guardrail 6. Over the cap is worth knowing, not a
              // verdict on the application.
              bold: section.overWordLimit,
            }),
          ],
        }),
      )
    }
  }

  if (section.sources.length > 0) {
    paragraphs.push(
      new Paragraph({
        children: [
          new TextRun({ text: 'Your answers for this section', bold: true, size: 20 }),
        ],
      }),
    )

    for (const source of section.sources) {
      paragraphs.push(
        new Paragraph({
          children: [new TextRun({ text: source.question, size: 19, italics: true })],
        }),
      )
      for (const line of source.answer.split('\n')) {
        paragraphs.push(new Paragraph({ text: line, bullet: { level: 0 } }))
      }
    }
  }

  return paragraphs
}

const NECESSITY_LABELS: Record<CompanionDocument['necessity'], string> = {
  required: 'Expected',
  likely: 'Likely needed',
  consider: 'Worth considering',
}

/**
 * The companion documents, as an appendix to the draft.
 *
 * Guardrail 6 applies here as it does on the screen: these are the documents the
 * form and the Board ask for, described. Nothing in this appendix says the
 * submission is complete once they exist, and the closing line keeps the
 * Research Ethics Office as the authority on what a given submission needs.
 */
function companionParagraphs(
  documents: CompanionDocument[],
  draftsPrinted = 0,
): Paragraph[] {
  if (documents.length === 0) return []

  const paragraphs: Paragraph[] = [
    paragraphSpacer(),
    new Paragraph({
      text: 'Companion Documents to Prepare',
      heading: HeadingLevel.HEADING_1,
    }),
    new Paragraph({
      children: [
        new TextRun({
          text:
            'This is not part of the application. Section 3 of the form asks for appendices, and ' +
            'these are the ones your answers point at. ' +
            (draftsPrinted > 0
              ? (draftsPrinted === 1
                  ? 'One draft you confirmed is printed before this list, for you to adapt. '
                  : `${draftsPrinted} drafts you confirmed are printed before this list, for you to adapt. `) +
                'Research Ethics Board Assistant does not write the others: the Board reads the ' +
                'wording participants are actually given.'
              : 'Research Ethics Board Assistant does not write them: the Board reads the ' +
                'wording participants are actually given.'),
          italics: true,
        }),
      ],
    }),
  ]

  for (const document of documents) {
    paragraphs.push(
      paragraphSpacer(),
      new Paragraph({
        children: [
          new TextRun({ text: document.title, bold: true, size: 22 }),
          new TextRun({ text: `  ${NECESSITY_LABELS[document.necessity]}`, size: 18, italics: true }),
        ],
      }),
      new Paragraph({
        children: [new TextRun({ text: document.why, size: 20 })],
      }),
    )

    for (const line of document.checklist) {
      paragraphs.push(new Paragraph({ text: line, bullet: { level: 0 } }))
    }

    if (document.templateLabel) {
      paragraphs.push(
        new Paragraph({
          children: [
            new TextRun({ text: `Template: ${document.templateLabel}.`, size: 18, italics: true }),
          ],
        }),
      )
    }

    paragraphs.push(
      new Paragraph({
        children: [
          new TextRun({ text: `Appendix: ${document.appendix}.`, size: 18, italics: true }),
        ],
      }),
    )
  }

  paragraphs.push(
    paragraphSpacer(),
    new Paragraph({
      children: [
        new TextRun({
          text:
            'This list is built from your answers by rule, not by a model. It is not a complete ' +
            'account of what your submission needs. The Research Ethics Office is.',
          italics: true,
          size: 18,
        }),
      ],
    }),
  )

  return paragraphs
}

/**
 * The steps around the application: registration, the supervisor, deadlines and
 * the form version. Not part of the application, and labelled as such.
 */
/**
 * A supporting document draft, once the researcher has confirmed it.
 *
 * Printed as an appendix to the working document, under a label that says what
 * it is. The label is not a formality: this is text that ends up in front of a
 * participant, and the researcher adapting it needs to know it began as a draft
 * a model wrote from their application.
 *
 * The commitments the word search did not find are printed with it. A list that
 * lives only on a screen is a list nobody has beside them when they edit the
 * form in Word.
 */
function supportingDraftParagraphs(consent: DraftPackage['supportingDrafts'][number]): Paragraph[] {
  const what = consent.isConsentDocument ? 'consent form' : 'recruitment message'

  const origin = consent.aiGenerated
    ? consent.editedByHuman
      ? 'It was drafted with AI assistance from your application answers and then edited by you.'
      : 'It was drafted with AI assistance from your application answers.'
    : 'It was written by you.'

  const paragraphs: Paragraph[] = [
    paragraphSpacer(),
    new Paragraph({
      text: consent.title,
      heading: HeadingLevel.HEADING_1,
      pageBreakBefore: true,
    }),
    new Paragraph({
      children: [
        new TextRun({
          text:
            `This is not part of the application and it is not a finished ${what}. ` +
            origin +
            ' ' +
            (consent.templateLabel
              ? consent.isConsentDocument
                ? `It follows the ${consent.templateLabel}. `
                : `It was written with the ${consent.templateLabel}. `
              : '') +
            'Adapt it, complete every item in square brackets, and check it against the current ' +
            'Dalhousie document before you submit it. The Board reviews the wording participants ' +
            'are given.',
          italics: true,
        }),
      ],
    }),
  ]

  const missing = consent.commitments.filter((check) => !check.found)
  if (missing.length > 0) {
    paragraphs.push(
      paragraphSpacer(),
      new Paragraph({
        children: [
          new TextRun({
            text:
              'Your application describes the following, and a word search did not find wording ' +
              'about it in this draft. Check each one.',
            bold: true,
            size: 20,
          }),
        ],
      }),
    )
    for (const check of missing) {
      paragraphs.push(
        new Paragraph({
          text: `${check.label} (section ${check.formSection}). You wrote: ${check.said}`,
          bullet: { level: 0 },
        }),
      )
    }
  }

  paragraphs.push(paragraphSpacer())
  for (const line of consent.content.split('\n')) {
    const text = line.trim()
    if (text.length === 0) {
      paragraphs.push(paragraphSpacer())
      continue
    }
    const heading = isConsentHeading(text)
    paragraphs.push(
      new Paragraph({
        children: [new TextRun({ text: text.replace(/^#+\s*/, '').replace(/\*\*/g, ''), bold: heading })],
      }),
    )
  }

  return paragraphs
}

/** A short line with no closing punctuation, or one the model marked as a heading. */
function isConsentHeading(line: string): boolean {
  if (/^#+\s/.test(line) || /^\*\*.+\*\*:?$/.test(line)) return true
  return line.length <= 70 && !/[.,;:?!\])]$/.test(line) && !/^[-•\[]/.test(line)
}

function reminderParagraphs(reminders: SubmissionReminder[]): Paragraph[] {
  if (reminders.length === 0) return []

  const paragraphs: Paragraph[] = [
    paragraphSpacer(),
    new Paragraph({ text: 'Before You Submit', heading: HeadingLevel.HEADING_1 }),
    new Paragraph({
      children: [
        new TextRun({
          text:
            'This is not part of the application. These are reminders drawn from the Dalhousie ' +
            'form, its instructions and the Research Ethics web page. Research Ethics is the ' +
            'authority on what a given submission needs.',
          italics: true,
        }),
      ],
    }),
  ]

  for (const reminder of reminders) {
    paragraphs.push(
      new Paragraph({
        spacing: { before: 200 },
        children: [new TextRun({ text: reminder.title, bold: true })],
      }),
      new Paragraph({ text: reminder.body }),
    )
    if (reminder.link) {
      paragraphs.push(
        new Paragraph({
          children: [
            new TextRun({ text: `${reminder.link.label}: ${reminder.link.href}`, size: 18 }),
          ],
        }),
      )
    }
  }

  return paragraphs
}

function disclosureParagraphs(disclosure: string): Paragraph[] {
  return disclosure.split('\n').map(
    (line, index) =>
      new Paragraph({
        children: [new TextRun({ text: line, bold: index === 0, size: index === 0 ? 24 : 20 })],
      }),
  )
}

function paragraphSpacer(): Paragraph {
  return new Paragraph({ text: '' })
}
