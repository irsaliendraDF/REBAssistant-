# Decisions

Why things are the way they are. Kept as we go rather than reconstructed at the
end, because the reasoning is the part a future developer cannot recover from the
code.

What a decision is doing here: someone could reasonably have chosen otherwise,
and the choice is not obvious from reading the file it lives in.

---

## Infrastructure

**Supabase is in `ca-central-1`, and that cannot change.** Section 11 of the
signed agreement commits to Canadian-resident hosting. Supabase fixes region at
project creation; changing it is a rebuild and a data migration, not a setting.
Note that Anthropic API calls leave Canada regardless, which is precisely why the
redaction gate exists.

**Canadian residency is scoped to participant data, not to every byte the system
touches.** This was open question 1 in the build plan and is now settled by the
client. It has one visible consequence: there is no `vercel.json` pinning
function execution to a Canadian region, so the application runs in Vercel's
default region while its database sits in Montreal. That is a deliberate choice
and not an oversight.

**Changed 11 December 2026.** `vercel.json` now sets the function region to
`yul1` (Montréal), so server functions run in Canada beside the database. The
scoping above is left as written because it records what was agreed at the time;
it no longer describes where the application runs. Requests to the Anthropic
model still leave Canada, as the paragraph before it says.

The commitment still holds, because of how the system is built rather than where
it runs. There is no participant data anywhere in it: the schema has no
participant table and no field for a participant's name, contact details or
identifiers, the researcher is told not to enter any, and the redaction gate
refuses to transmit identifiable personal information. Participant data has no
residency problem here because it has no residence here.

Anyone picking this up should know the scope was narrowed deliberately. If a
later phase ever stores anything about a participant, this decision has to be
reopened before that happens, not after.

**Everything above the data layer talks to a `DataStore` interface, never to
Supabase directly.** Built when there was no database at all, so the app could be
developed and demonstrated before credentials existed. It also means the
in-memory and hosted implementations are held to the same behaviour, including
ownership checks that mirror row level security.

**Auth is email magic link. No institutional single sign-on, no Google.** SSO
needs Dalhousie IT involvement and a formal integration request, which will not
happen inside Phase 1. Social sign-in is excluded separately: one identity per
researcher, so saved details are reused rather than fragmented across two
accounts the person did not realise were different.

**The magic link redirect is read from request headers, not from
`NEXT_PUBLIC_APP_URL`.** The variable approach failed silently in the worst way:
forget it on the deployment and it keeps its development default, so every
production sign-in email points at localhost. Nothing errors. It just does not
work, for everyone.

**Review mode and placeholder sign-in switch themselves off when Supabase is
configured**, rather than depending on their own variables. Leaving it to memory
risked an open URL in front of a real database. It would not have worked anyway:
neither stand-in user id exists in `auth.users`, so every write would have failed
row level security with the cause several steps from the symptom.

**Email sending is not built.** Supabase's own sender carries a few messages an
hour, which is enough for the internal test and not for real use. Brevo, or any
comparable service, on a real domain is a named pre-production task. It must not
be a Gmail address: `gmail.com` cannot pass DMARC alignment for an application,
and a researcher receiving a sign-in link from a personal-looking address for a
research ethics tool is right to treat it as phishing.

---

## The guardrails, where a choice was involved

**"I am not sure" counts as yes** on the Indigenous research and
community-engaged questions in triage. The cost of flagging is a conversation
with the Research Ethics Office. The cost of not flagging is a drafting tool
improvising on TCPS2 Chapter 9 and community protocols. Those costs are not
remotely symmetrical, so uncertainty resolves toward the person.

**The redaction gate refuses on some categories and strips on others.** Contact
details are stripped and the call proceeds, because the surrounding text is
usually legitimate methodology. Social insurance numbers, health numbers and
dates of birth refuse the call outright: their presence means something went
wrong upstream, and stripping them quietly would hide that.

**An unlabelled nine-digit group is only treated as a social insurance number if
it passes the Luhn checksum.** Real ones are Luhn-valid; arbitrary numeric data
usually is not. Without this, table data like `100 200 300` blocks the
researcher's work, and researchers who hit spurious refusals learn to route
around the tool, which is a worse outcome than the one the gate exists to
prevent.

**The gate does not attempt participant name detection.** No regular expression
separates "we interviewed Sarah Chen" from "as Chen (2019) argues" or from
"Dalhousie University". Attempting it means either constant false refusals or
false confidence. Names are handled by never asking for them: no intake question
invites one, and a test fails if a new one does.

**Gap findings cite TCPS2 at chapter level only.** Chapter numbering is something
the code can state accurately; article numbers are not, until the document is
ingested and a retrievable chunk sits behind the citation. A tool inventing
plausible article numbers into a research ethics application is worse than one
citing nothing, because the researcher cannot tell the difference and the Board
can.

**This rule is about the gap engine, and the source behind a citation does not
have to be TCPS 2 itself.** Clarified 22 September 2026, after a review nearly
stripped four article numbers on the grounds that TCPS 2 is not in the knowledge
base. It is not, and those citations are still sound, because they are quoted
from documents that are: the Dalhousie form says *"Consult TCPS2 Articles 9.1 and
9.2"* at 2.13 and *"see TCPS2 Article 3.13"* at 2.5, and the guidelines repeat
the second. **Quoting a source we hold is the opposite of inventing one.** The
test is whether a chunk in `kb_chunks` carries the number, which is one query,
not whether the number looks plausible.

**The AI-use disclosure is generated from what was actually drafted**, not
templated. Today it states plainly that no section was AI-generated, because none
was. A disclosure that overclaims or stays silent teaches a Board that
disclosures carry no information, which is worse than having none.

**Gap analysis has no score, no traffic light, and never blocks.** Each of those
reads as a verdict the tool is not entitled to give. Continuing is always
available with findings outstanding: they are observations to weigh, not
conditions to satisfy.

**The brevity check applies to required questions only.** Applied to optional
ones as well, it produced around nine findings on a reasonable application, which
is the fastest way to teach a researcher that findings are noise worth scrolling
past.

**Tombstone reuse is confirmed once per project, not per screen and not silently
at save.** Section 9 of the build plan settles the interaction. Both answers are
recorded, because a record that only ever says yes is not evidence of anything,
and the exact wording shown is stored verbatim rather than a version number, so
the decision can be reconstructed after the text changes.

---

## Interface

**Olive `#96A537` is not text.** It is 2.7:1 against white. Neither are the two
pale supplied colours. They are fills, with the dark green on top of them, which
is where the contrast comes from. Every pairing the interface uses is checked
against WCAG AA by test, so this cannot be undone by accident.

**Neutrals are tinted green rather than grey.** Five colours do not make an
interface, and pure grey next to a green palette reads as a different design.

**Red is kept for validation errors**, against the palette, because the
convention carries meaning a green palette cannot replace.

**Restraint is deliberate.** This is a long form researchers work through over
weeks. Brand presence is limited to the rule across the top, the wordmark, and
primary actions.

**Status is written in plain words, not coloured labels.** Until December 2026
every section, finding and document carried a coloured pill. Most rows on a
screen carried the same one, so the colour distinguished nothing. Findings are
now grouped under one heading per kind. The word "AI-assisted" stays on every
drafted section, because guardrails 5 and 8 depend on it being visible.

**An AI service failure is an outcome with a message, not an exception.**
`callModel` returns `model_unavailable` when the service cannot be reached or
answers with an error. At the method check the project stays in intake and the
checkpoint says so. The rule-derived summary is not substituted, because that
would weaken the check without telling the researcher.

**Section numbers link only from intake.** Answers can only be changed there. At
later stages the number is text.

**Drafting is a button per section, not one button that writes the
application.** Guardrail 3 is the reason, but the interface benefits either way:
a researcher who drafts 2.3, reads it, and rewrites half of it has learned what
the tool is for. One button producing eighteen sections invites a scroll and a
download.

**There is a checkpoint between every pair of stages, and it is the only place
a project moves forward.** Guardrail 3 already refused to advance a project
without a user action, but "Save and Continue" at the foot of a long form is an
action people take without reading what is above it. The checkpoint reads back
what the stage captured, says what confirming starts, and asks again.

The state machine did not grow five new states for this. A checkpoint is a view
of the state a project is already in, chosen by a query parameter and validated
against that state, so the six-step progress track a researcher sees never
becomes eleven. `lib/workflow/checkpoints.ts` holds the definitions and the
summary builder; `confirmCheckpoint` in the project actions is the single writer
of every forward transition, and `checkpoints.test.ts` asserts that every forward
move in the state machine has a checkpoint in front of it, so a stage added later
cannot quietly skip one.

Blockers on a checkpoint are recomputed on the server when the researcher
confirms, rather than trusted from the screen. A disabled button is an interface,
not a rule, and two tabs are enough to prove the difference.

**Intake sections have their own, smaller checkpoint.** The stage checkpoint at
the end of intake is nine sections and often three weeks after the first answer,
which is too late to be the only stop. Each section now ends with its own
read-back: the answers as given, what that section just turned on, and anything
the gap rules already know about it.

Those findings come from `analyseGaps`, filtered to the section, rather than from
a second copy of the same rules. One set of rules, surfaced early here and again
at gap analysis, is the only version of this that cannot drift. What is written
out in `checkpoints.ts` is only what gap analysis has no rule for: the
consequences of an answer, such as a third party meaning the Board needs their
letter appended before it will review anything.

A section checkpoint moves no state, because sections are a route within intake
rather than stages. It renders in the intake layout with the section list still
on the left, so it reads as a pause inside intake rather than as a different
screen, and the progress track draws the current step as paused rather than
growing a seventh marker.

**Building the method readings moved to the checkpoint, not the end of intake.**
It is the one model call the workflow makes on the researcher's behalf, and it
now happens after they have confirmed that intake says what they meant it to say.
A project sent back and returned still gets readings built from the answers as
they now stand.

**The drafting refusal reasons are written out in the interface, one message
each, and the action passes only a code in the URL.** Model text and gate output
never travel through a query string. The redaction refusal in particular has to
say what the researcher should remove and that nothing was sent, because it fires
on their own answers and reads as a failure otherwise.

---

## Drafting and the record of it

**The form structure was validated against the real document.** `lib/form/dalhousie-sections.ts`
was originally written from the build plan's description. It has since been
checked line by line against `application-human-ethics-prospective-research.docx`
(version April 2025), which found four errors: section 3 (Appendices) was missing
entirely, 2.8 is indefinite retention rather than ordinary retention, and four
section titles were wrong. Draft assembly, intake and gap findings all key off
those numbers, so this was the highest-value correction in the repo.

**Drafts are versioned, never overwritten.** `saveDraft` supersedes the previous
version per section rather than per project, so 2.4 reaching version 3 says
nothing about 2.9. Superseded versions are kept. The reason is guardrail 5: if an
edit replaced the row, a researcher rewriting an AI-drafted section would erase
the fact that a model wrote it, and the disclosure would quietly become false.

**A human edit carries the AI provenance forward.** `saveSectionEdit` copies
`aiGenerated` and `modelVersion` from the version it supersedes and sets
`editedByHuman`. A section a model drafted stays recorded as model-drafted after
a person rewrites a sentence in it. Editing is not a way to launder the
disclosure; `editedByHuman` is what separates the two cases for the Board.

**`modelVersion` records the model that answered, not the one requested.** With
server-side fallback enabled a request for `claude-opus-5` can be served by
another model. Storing what was asked for would be a plausible-looking record of
something that did not happen.

**Assembly withholds a draft for a section blocked at read time, not only at
write time.** A project flagged as community-engaged after 2.3 was drafted must
stop showing that draft. Checking only at generation would make guardrail 4 hold
for projects flagged during triage and quietly fail for projects flagged later.

**Method check readings are model-reasoned, and the fallback is honest.** A
rule-derived reading restates the researcher's answers, which makes it faithful
and therefore impossible to disagree with, which makes confirming it prove
nothing. Guardrail 3 is only a real check once the thing being checked can fail,
so the reading now asks what follows from the answers rather than what they said.
Where the model is unavailable, refuses, or returns something unusable, it falls
back to the rule-derived reading rather than stranding the researcher at the
step, and `modelVersion: null` marks which rounds were which.

**One call covers every methodology section, not one call each.** Half the
misreadings worth catching are between sections: a recruitment route that does
not reach the population described, consent that does not match how the data is
captured. Per-section calls cannot see those.

**A redaction refusal at method check is not shown at method check.** It falls
back silently and the researcher meets the message at drafting, where it names
what to remove and they can act on it. Stopping the workflow at a step with no
remedy would be a dead end.

**The app terms block the dashboard rather than sitting above it.** The
disclosure says what a researcher types is sent to a model outside Canada, and
some of it constrains what they should enter. Placed beside a "Start a New
Application" button it would be read after the fact, which is not disclosure.
There is no dismiss and no "later", and `createProject` re-checks the consent, so
the gate is a rule rather than a layout choice.

**Both consents store the wording verbatim, not a version number.** A record
saying "accepted placeholder-2026-08" is worthless once that text is replaced,
and it will be replaced: every disclosure string in the repo is a first draft
pending review.

**The participant disclosure is in the .docx, not only on screen.** The
participant is the only person in this chain who never sees the tool, so the
wording reaching them depends on the researcher carrying it into their own
consent form. That is a handoff, and it travels with the artefact they actually
work from. The on-screen copy records an acknowledgement per project, because a
researcher who ran a study two years ago has not thereby handled this one.

**The export route reads the drafts too.** The .docx is the copy that reaches the
Board. An export assembled without them would carry a disclosure stating nothing
was AI-generated, which is the one sentence in the document that must never be
wrong.

**Companion documents are suggested by rule, not by a model.** Section 3 of the form asks for appendices, and a Board sends
back an application whose consent form, instrument or permission letter is
missing. `lib/documents/companions.ts` works out which of those this study needs
from answers the researcher has already given, so every entry can say why it
appeared.

Rules rather than a model, for the reason gap analysis gives: a rule that always
notices a study is running interviews beats a model that usually does, and a
researcher who asks why a document is on their list gets an answer. Nothing is
sent anywhere to produce the list.

**Four of them are drafted on request, since 14 December 2026.** Until that date
drafting companion documents was recorded here as out of scope, on the ground
that a consent form generated from an application is how a limit on
confidentiality declared at 2.7 fails to appear in front of a participant. The
signed agreement of July 2026 lists "draft supporting materials, such as
recruitment scripts and consent form drafts, subject to the same human review
gates" among the deliverables, so the position was reversed and the risk is
handled in the design instead.

The four are the consent form, the consent form for the use of existing records,
the separate consent for keeping data for future research, and one recruitment
message (`lib/supporting/kinds.ts`). Whether one applies to a study is decided
by the rule that puts it on the companion list, so the list and the drafting
cannot disagree. Assent scripts, survey instruments, interview guides and
permission letters are not drafted.

- **A Dalhousie document is always in front of the model.** A consent draft
  follows the headings of the Dalhousie template for that kind of consent, read
  from the knowledge base. A recruitment message is written with Dalhousie's
  guidance on recruitment messages. Where that document cannot be read, nothing
  is drafted.
- **Gaps are marked, not filled.** The prompt requires a marker in square
  brackets wherever the template asks for something the researcher has not said,
  and for every name and contact detail of the research team, none of which is
  sent to the model.
- **The draft is checked against the application by rule.** `lib/supporting/crosscheck.ts`
  searches the draft for words about each commitment the application makes: a
  limit on confidentiality, recording, payment, withdrawal, storage outside
  Canada, retention and future use. It is a word search. It can show that wording
  is absent and it cannot show that wording is right, and the screen says so.
- **The review gate is a confirmation of one version.** A draft stays on its own
  page until the researcher confirms it. Only a confirmed draft is printed in the
  Word document, labelled as a draft, with the commitments the word search did
  not find printed above it. An edit or a redraft makes a new version, which is
  unconfirmed.
- **Guardrail 4 applies in code.** Nothing is drafted for a study flagged as
  research involving Indigenous Peoples or community-engaged research, and a
  draft confirmed before a study was flagged is not printed.
- **The record and the disclosures follow.** A supporting draft is stored in the
  drafts table under a key that is not a section number, so guardrail 5 covers
  it. The statement to the Board lists the supporting documents a model drafted,
  whether or not they were confirmed. Where a model drafted a consent document,
  the paragraph for participants says that an AI system helped to draft the
  consent form, in place of saying that the research team wrote it.

**A proposal is brought in by paste or upload, not by a folder connection.** The
signed agreement asks the tool to "offer the option to connect to relevant
folders or files for context". Since 14 December 2026 a researcher at the intake
step can paste the text of a proposal, or choose one Word, PDF or text file, and
receive suggested answers to the intake questions (`lib/proposal/`).

- **The file is read in the researcher's browser.** Only its text is sent, and
  the text is shown in an editable box first, so the researcher sees what will be
  sent and can remove anything. The tool does not store the file or the text.
- **The text passes the redaction gate like every other request.** The gate does
  not remove names, and the page says so before anything is sent.
- **A suggestion is not an answer.** Suggestions are returned to the screen and
  held there only. Each has its own button, which saves that one answer, and
  there is no button that accepts all of them. Accepting an answer does not move
  the application forward.
- **The model's reply is filtered in code.** A suggestion is dropped where its
  key is not an intake question, where a choice is not one of the question's
  options, or where it answers a follow-up question that does not apply. The
  opening questions that decide routing are never suggested.
- **The Board is told.** The questions answered this way are recorded, and the
  statement to the Board gives their number.
- **Not offered** for a study flagged as research involving Indigenous Peoples or
  community-engaged research.

A connection to a Google Drive or other folder was not built. It requires a
Google sign-in and a permission screen, and it gives the tool standing access to
a researcher's files, where an upload gives it one document the researcher chose.

**Answers from an earlier application are offered, never applied.** The agreement
asks the tool to identify an earlier project "with overlapping details" and to
"reference that earlier context for the user to validate rather than gathering it
again". Since 14 December 2026 the intake screen links to a page that lists the
researcher's other applications. The rules are in `lib/earlier/earlier.ts`.

- **Overlap is counted, not judged.** Each earlier application shows how many
  answers are already identical in both, how many it holds for questions not yet
  answered, and how many differ. The tool does not say that two studies are
  related. No model reads either application.
- **One answer at a time.** Each earlier answer is shown beside its question and
  is saved only when the researcher uses it. There is no button that copies an
  application. An answer that was true of one study and is carried unchanged into
  another is the kind of gap a Board finds, and the page says so.
- **The opening questions are never carried.** The kind of activity and the level
  of risk are answered afresh for every study.
- **Flagged studies are outside it in both directions.** The page is closed for a
  study flagged as research involving Indigenous Peoples or community-engaged
  research, and such an application is never a source.
- **Provenance travels.** Where the earlier answer was suggested from a proposal
  by the AI model, the new application records it the same way, so the number in
  the statement to the Board stays true.
- **No new consent record.** Each use is the researcher's own click on their own
  earlier words, inside one account. The questions answered this way and the
  applications they came from are stored with the answers.

**The version check compares headers and reports what it finds.** The build plan
asks for "a check that Dal's form and policy versions have not changed since last
ingested, flagging when the knowledge base needs a refresh". Since 14 December
2026 `lib/kb/source-check.ts` asks each publisher for the size and date of each
document and compares them with the record in `lib/kb/sources.ts`.

- **Headers only.** Nothing is downloaded, and the request carries the document's
  address and nothing about a researcher.
- **The researcher sees the result.** It is one of the "Before You Submit"
  reminders and is printed in the Word document, with the date of the comparison.
  A difference is named. Whether it matters to an application is left to the
  researcher and Dalhousie.
- **A publisher that does not answer is reported as not compared,** and is not
  called a difference. A download never fails because a website was slow.
- **The form is not compared.** Dalhousie publishes it behind a university
  sign-in. Every result says so.
- **Nothing reloads itself.** A changed document is read by a person before it
  replaces the copy the tool works from.

**A template is named even where it cannot be downloaded.** The source documents
are client material and are gitignored, so a deployment has the manifest and none
of the files. `lib/documents/templates.ts` tells the two apart: `known` comes
from the manifest, `downloadable` from the filesystem. A link that 404s is worse
than no link, and the name of the right template is the part a researcher cannot
work out alone.

---

## Sign-in

**Session refresh runs in `proxy.ts`, and the app is broken without it.** A
Supabase access token lasts an hour. Refreshing it rotates the refresh token, and
the new one has to be written back to the researcher's cookies. A Server
Component cannot write cookies, so `lib/supabase/server.ts` swallows those writes
with a comment saying middleware handles it instead. No such file existed. The
result was a session that worked for an hour and then could not be recovered,
which is what Shakara hit after signing in once.

In Next.js 16 the file is `proxy.ts`; `middleware.ts` is the same feature under
its old, deprecated name. Supabase's own documentation still says middleware, so
the two are worth reading together.

**A failed `getUser()` signs the researcher out rather than returning a 500.**
The token being unacceptable, or Supabase being briefly unreachable, used to
throw out of `getSession()` and take every page with it. No session is a state
the app already handles and it ends at the sign-in screen, which is where someone
in that position needs to be.

**Every sign-in failure gets its own sentence.** They used to collapse into "that
link has expired or has already been used", which is true of one case out of
three. The one worth separating is a link opened in a different browser from the
one that asked for it: the proof of the request is a cookie in the original
browser, so a link forwarded to a phone cannot complete, and telling that person
to request another link is a loop they cannot get out of. The reasons live in
`lib/auth/callback.ts` and the wording in `lib/auth/messages.ts`, with a test
that every reason has something to say.

**The email carried a six-digit code as well as a link, and no longer does.**
Superseded 22 September 2026, and the reasoning is worth keeping because it was
half right.

The code was added on 24 August for two stated reasons. **The first is real and
provable:** a `?code=` link carries its proof in a cookie in the browser that
asked for it, so opening it anywhere else cannot complete. **The second was
never observed here:** that Microsoft 365, which Dalhousie runs, follows links in
mail and spends them before the researcher clicks. That was offered as one of
four things that could produce the report being investigated that day, alongside
the cause actually found, which was the missing `proxy.ts` session refresh. It
then got repeated in eight files in a voice that reads as established.

**The emails now send a `token_hash` link instead of `{{ .ConfirmationURL }}`.**
It carries its own proof, so it completes on any device, which removes the real
failure at the source rather than working around it. With that gone, the only
thing the code still guarded against was the claim nobody had tested, so it went
too. **If a spent-on-arrival link is ever actually demonstrated, this is the
decision to reopen**, and the code is in the history.

**The callback accepts a token hash as well as a code.** That is the link form
that carries its own proof and therefore works on a second device. Accepting both
means the email template can be switched in the dashboard without a code change,
and switched back if it turns out worse.

**Signing out clears the cookies even when signing out fails**, and there is a
"clear sign-in data on this device" action on the sign-in screen. Signing out
needs a session to sign out of, which is exactly what someone stuck with a
session the server will not accept does not have.

---

## Known provisional things

**The Supabase project is on a plan that pauses itself, and this has already
taken the app down once.** On 26 August 2026 nobody could sign in. The screen
said the sign-in email could not be sent, which points at the mail configuration
and is a red herring: the project had paused after a stretch of inactivity, and a
paused project refuses every API call, including the one that sends the email.
Restoring it fixes it, and no data is lost.

It will happen again, and this product's usage pattern is the worst possible fit
for it. Researchers do not use an ethics application tool daily. They use it hard
for a week, submit, and come back months later for the next study. A tool that
dies after a week of quiet is a tool that is dead every single time somebody
returns to it, and the failure looks like a mail problem rather than a hosting
one, so the person debugging it starts in the wrong place. That is what happened
here.

**This must be resolved before Future Civics has real researchers on it**, by
moving the project to a paid Supabase plan. It is not a code change and there is
nothing to build; it is a billing decision, and it is the single cheapest
reliability improvement available to this project.

Until then, the symptom to recognise: sign-in fails with a send failure, and the
Supabase dashboard shows the project paused. Restore it and wait a few minutes.
Do not go looking at the Gmail App Password first, as this project did.

**The intake question set is a first draft** for the client's research ethics
expert to revise. Wording, ordering, and what is required versus optional are all
open. It is one file, so her feedback is cheap to apply.

**Similarity search over the knowledge base was deliberately not built. Here is
exactly what to look at if you want it.**

The scaffold assumed a vector search: text turned into numbers by an embedding
model, so the tool could ask "which passage of TCPS 2 is closest to what this
researcher wrote". Anthropic does not sell embeddings, so this needs a second
vendor. Voyage AI was the scaffold's default because Anthropic's documentation
recommends them, and `voyage-3.5` returns 1024 numbers per passage, which is
where `EMBEDDING_DIMENSION = 1024` came from. Nobody chose that; it was a
placeholder.

It was dropped for Phase 1 because the corpus is small, fixed, and maps onto the
form deterministically. Form section 2.13 is Indigenous research, which is TCPS 2
Chapter 9. Section 2.5 is consent, which is Chapter 3. That relationship is a
table a person can write down, read, and correct, and the research ethics expert
reviewing this build can audit a table. She cannot audit a similarity score. For
a tool whose entire design is that a human can see and correct what it did,
guessing that relationship from numbers is the wrong trade, and it matches what
`analyseGaps` already does: cite TCPS 2 at chapter level, never invent an article
number.

What we give up: a researcher writes something unusual and the relevant guidance
sits somewhere a fixed table would not predict. Similarity search would find it.
A table will not. If the August test users hit that, this is the thing to
revisit.

If you do revisit it, everything needed is still in place and nothing has to be
undone:

- `supabase/migrations/20260805000800_knowledge_base.sql` already creates
  `kb_documents`, `kb_chunks` with a `vector(1024)` column, and the
  `match_kb_chunks` function. Verified working against the live database: it
  accepts a 1024-dimension query vector.
- `lib/kb/retrieve.ts` already calls `match_kb_chunks`. It needs a query vector
  and nothing else.
- `lib/kb/chunk.ts` and `lib/kb/manifest.ts` are finished and are shared with the
  Phase 1 approach, so they stay in use either way.
- `lib/kb/ingest.ts` is the only unfinished piece. It throws deliberately rather
  than pretending to work.
- `EMBEDDING_DIMENSION` in `lib/kb/config.ts` and the `vector(...)` column in
  that migration must match. They are stated in those two places and nowhere
  else. Changing the number means a migration and a full re-ingest.
- `EMBEDDING_API_KEY` and `EMBEDDING_MODEL` already exist in `lib/env.ts`, and
  `isEmbeddingsConfigured` already reports whether they are set.

The vendor is not a commitment. If you pick a provider whose output is not 1024
numbers wide, change the migration and the config together and re-ingest. There
is no data to lose, because none has ever been written.

**The structured-output path has not been exercised against the live API.**
`interpretMethodology` is the only call that asks for a JSON schema. The unit
tests mock the client, and the machine this was built on has no API key, so the
schema itself is unverified. First walkthrough in production is the check.

**The embedding dimension is 1024, stated in exactly two places**: the knowledge
base migration and `lib/kb/config.ts`. Changing it means a migration and a full
re-ingest. The provider is not settled; Anthropic has no embeddings endpoint, so
this is a second vendor.
