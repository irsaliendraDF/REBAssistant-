# Research Ethics Board Assistant Handover

**Prepared for:** KJ and Shakara
**Prepared by:** Irene Saliendra, Founder and Principal Consultant, DigitalFlow Consulting Inc.
**Date:** 31 October 2026
**Production address:** https://reb-assistant.vercel.app

## 1. Executive summary

The Research Ethics Board Assistant is built, deployed and operating in production. A researcher at Dalhousie University answers questions about a study and receives a Word document laid out under the numbered questions of the Dalhousie Research Ethics Board application form. The tool does not make ethics determinations and does not submit anything. The researcher completes and submits the application.

**Status.** Account creation, email confirmation, password reset and AI-assisted drafting were each verified on the live system in October 2026. The tool asks every numbered question on the form, other than 2.11, which is completed on the form, and 2.13, which is routed to a person. Since 14 December 2026 the tool also drafts four supporting documents on request and suggests intake answers from a proposal the researcher supplies (Section 8.2). All 500 automated tests pass.

**What the recipients receive.** Control of the project mailbox, the project repository and the Supabase database and sign-in service, together with the steps for operating and transferring each (Sections 4 to 6). This document and the separate Logins document hold every step required, so no call with DigitalFlow is needed. This document contains no passwords, keys or recovery codes.

**Support.** DigitalFlow Consulting remains available as on-call support after the final invoice (Section 9).

**Two decisions are the recipients' to make.**

1. **Database plan.** The database project pauses itself when idle, which has interrupted service twice. A paid plan removes the behaviour (Section 7).
2. **Expert review of the wording.** The disclosure wording and the intake questions are first drafts that have not been read by a research ethics expert, and a read before researchers rely on the tool is recommended (Section 7).

## 2. Purpose and limits of the tool

The tool helps a researcher at Dalhousie University prepare a Research Ethics Board application. A researcher signs in, answers questions about the study, confirms that the tool has understood the method, and receives a Word document laid out under the form's own numbered questions. The researcher completes and submits the application.

The tool does not review research, approve or exempt it, or submit anything to Dalhousie. Every ethics determination is made by the Board.

## 3. The Word document

Each answer is printed under the form's own number (2.3.1, 2.3.2 and so on), so that content is transferred to the form question by question. Four conventions apply:

- **"Complete on the form."** Question 2.11 and the parts of Section 1 that concern other people (co-investigators, a contact person, the supervisor, other reviews and funding) are completed on the form by the research team.
- **"No answer captured yet."** The tool asks the question and the researcher has not answered it. A question that applies only to some studies, such as a consent exception or the use of deception, is introduced by a yes or no question, and its follow-up is asked only when the answer is yes. A yes or no question answered no prints as a ticked box, which is how the form's own "Not applicable" box is answered. Where one form number holds answers to several of the tool's questions, any that remain unanswered are listed beneath the answers.
- **"Not drafted by this tool. Prepare it directly."** Section 2.13, research involving Indigenous peoples, is routed to a person and is never written by the tool.
- **Section 1.** The project title and the preferred Board are always printed. Where the researcher agreed to carry saved details into the application, the researcher's own name, department, Banner number, email address, telephone number, affiliation and ROMEO registration are printed under 1.1, and the status of the TCPS 2 CORE tutorial under 1.5. A researcher who declined is given labelled blanks. The tool does not tick an attestation box, and it never asks for the details of a participant or of another member of the team.
- **Supporting document drafts.** A consent form or recruitment message drafted in the tool is printed after the application only once the researcher has confirmed that version. Each is headed as a draft and is not part of the application. Where the tool's word search did not find wording about a commitment made in the application, that commitment is listed above the draft.
- **"Before You Submit."** The document closes with reminders that are not part of the application: the form version the tool follows (April 2025) and the date it was loaded, ROMEO registration, submission deadlines and the absence of reviews in August, and the supervisor's review and copy. The reminders are taken from the Dalhousie form, its instructions and the Research Ethics web page. Deadline dates are not printed, because Dalhousie publishes a new list each year; the reminder links to the page that holds them.

## 4. Operation and troubleshooting

### 4.1 Common conditions

| Condition | Usual meaning | Action |
|---|---|---|
| "Wrong email or password" | Either the password is incorrect or the address has no account. The tool cannot distinguish the two, by design | Try any other address that may have been used. Otherwise select **Forgot your password?** |
| The dashboard is empty and work appears lost | A different address was used. Work remains with the address under which it was started, and accounts cannot be merged | Sign out and sign in with the original address |
| No email arrives (confirmation or reset) | The message was sent and the receiving mail system is holding it, or the address has no account | Check the junk folder and wait two minutes. Request one further email only (one per minute is permitted). If it still does not arrive, use a different address. See 4.2 |
| "That link has expired or had already been used" | Links work once and last one hour. The link may already have been opened | Request a new email and select the button once |
| The link opens "page not found" (404) | The email template in Supabase is incorrect | See 4.3 |
| Nothing loads, or sign-in reports the service as unavailable | The Supabase project has paused itself | See 4.4 |
| Drafting returns "Not yet drafted", or the AI step never completes | The Anthropic key in Vercel is missing, expired or out of credit | See 4.5 |

### 4.2 Email that does not arrive

In October 2026 the tool's emails to one Dalhousie address did not arrive, although the Sent folder of the sending mailbox showed them leaving. A Gmail address worked. The cause was not established. Should this recur:

1. Open the sending mailbox, researchethicsboardassistant@gmail.com, and look in **Sent** for the message.
2. If the message is present, the tool has performed its function and the receiving system is holding it. The researcher should use a different address, such as a Gmail address.
3. If the message is absent, open Supabase, then **Logs**, then **Auth**, and examine the newest entries for a failure.

### 4.3 The two email templates

The tool sends two distinct emails. Each has its own entry in Supabase, under **Authentication**, then **Emails**:

- **Confirm signup.** Subject: "Confirm your email for Research Ethics Board Assistant". The button address ends `type=signup`.
- **Reset Password.** Subject: "Set a new password for Research Ethics Board Assistant". The button address ends `type=recovery`.

The wording of each is held in the repository under `supabase/templates/` (`confirm-signup.html` and `recovery.html`). The entire contents of the file are pasted into the matching entry, and the page is then reloaded to confirm that the change was saved.

This configuration failed once. On 16 October 2026 the Confirm signup entry contained the Reset Password wording, and every new account's confirmation link was reported as expired. Pasting the correct file into each entry resolved it.

### 4.4 Interruption of the whole service

The Supabase project pauses itself after a period without use. This occurred on 26 August and on 19 September 2026. No data was lost on either occasion.

1. **Check.** Open `https://reb-assistant.vercel.app/callback?token_hash=probe&type=email` and read the end of the address bar once the page has loaded. An address ending `error=link_expired` indicates that the database is answering and the fault lies elsewhere. An address ending `error=exchange_failed` indicates that the database is not answering.
2. **Restore.** Open Supabase, open the project, and select **Restore project**. Allow two to three minutes. A "web server is down" message during this period is expected.
3. **Prevent.** A paid Supabase plan does not pause. This is a billing decision and requires no development.

### 4.5 Interruption of drafting

Vercel is maintained by DigitalFlow, to whom a drafting fault is reported. The steps below apply to whoever operates the Vercel project.

1. In Vercel, open the project, then **Settings**, then **Environment Variables**, and confirm that `ANTHROPIC_API_KEY` is present.
2. Confirm that the Anthropic account holds credit, since billing follows the key.
3. When the key is replaced, the new value is entered in Vercel and the project is redeployed. A key is never placed in the repository or in an email.

Drafting was verified on the live system on 31 October 2026.

### 4.6 Assisting a researcher who cannot sign in

A password cannot be set on behalf of another person. The researcher selects **Forgot your password?** and the email is delivered to the researcher.

To review the existing accounts and the number of projects held by each, open Supabase, then **SQL Editor**, and run the following query. It reads data only.

```
select u.email, count(p.id) as projects
from auth.users u
left join projects p on p.owner_id = u.id
group by u.email
order by projects desc, u.email;
```

To remove an empty account, select **Authentication**, then **Users**, then the row's menu, then **Delete user**. The count above is checked first, because deleting an account deletes its work.

## 5. Accounts, repositories and credentials

### 5.1 Accounts

Section 5.4 shows how these accounts connect to one another. This document and the separate Logins document hold every step needed to operate and transfer them, so no call with DigitalFlow is required.

| Account | Held by | Transfer method |
|---|---|---|
| Project mailbox, researchethicsboardassistant@gmail.com | DigitalFlow | Ownership transfer using the Logins document (Section 6, step 1) |
| Supabase (database and sign-in) | The project's own organisation, signed in to through the project GitHub account | Follows the project mailbox. The recipients are added as owners of the organisation, and the service key is rotated |
| Anthropic key (AI drafting) | DigitalFlow key, held in Vercel | Remains in place while DigitalFlow maintains the hosting. If the recipients take over hosting, they issue their own key and the existing key is revoked (Section 6, step 4) |
| Vercel (hosting) | DigitalFlow account | Remains with DigitalFlow, which maintains it. The recipients may create their own account if they choose (Section 5.2 and Section 6, step 6) |
| GitHub repository | DigitalFlow account, and the project repository | The code resides in the project repository. The recipients are added as its owners (Section 6, step 5) |

### 5.2 Repositories

Two repositories exist, and on 31 October 2026 the complete code and history were copied from the DigitalFlow repository to the project repository.

| Repository | Content | Visibility |
|---|---|---|
| `researchethicsboardassistant-commits/REBassistant` | **The project repository.** The complete code and history, including the final changes of 31 October 2026. It is not connected to production unless the recipients take over hosting | Public |
| `irsaliendraDF/REBAssistant-` | The DigitalFlow repository. Vercel deploys production from it. A change pushed to only one of the two repositories leaves the other behind | Public |

DigitalFlow maintains both repositories and the Vercel hosting for as long as the tool remains a side project, and keeps the project repository in step with the DigitalFlow repository. The recipients may instead create their own Vercel account and link it to the project repository, which is the appropriate course if the tool becomes a commercial product. Vercel asks for a telephone number to verify a new account. That decision is the recipients' to make, and it changes nothing about how the tool runs.

The project repository belongs to a GitHub account registered through Google sign-in with the project mailbox. Control of that mailbox therefore carries control of that GitHub account, and the repository follows the mailbox to the recipients in step 1 of Section 6.

Both repositories contain no credentials, which was verified across the full history on 31 October 2026. The file `.env.local` is excluded from version control, and only `.env.local.example` is tracked. The repository does contain the Supabase project identifier and the mailbox address, which are not secrets. The repository is public, and the recommended course is to set it to private when it is transferred, unless public release of the code is intended.

### 5.3 Credentials

No password, key or recovery code is recorded in this document, because a document of this kind is forwarded, copied and retained, and a credential recorded in it remains available to every holder of any copy.

The one password that must be transferred, that of the project mailbox, is supplied in a separate document titled "Logins", shared with the recipients by name. Two-step verification on that mailbox sends its code to the telephone of Irene Saliendra, so the password alone does not grant access. The recipients' first sign-in needs one verification code from that telephone, which Irene Saliendra supplies on request, and the recipients then move two-step verification to their own telephone. The Logins document is deleted once step 1 of Section 6 is complete.

All other accounts are transferred by invitation, by ownership transfer or by the issue of new keys, and require no password from DigitalFlow. The mailbox's backup codes are never shared. The recipients regenerate them in step 1, which voids every code held by DigitalFlow.

### 5.4 How the accounts connect

Two views follow. The first shows who must sign in to what, which decides who can reach each account once the mailbox is transferred. The second shows how the running tool uses each service, which decides what stops when one of them fails.

**Figure 1. Who signs in to what**

```
  Project mailbox (Gmail)
  researchethicsboardassistant@gmail.com
            |
            |  signs in with Google
            v
  GitHub account
  researchethicsboardassistant-commits
            |
      +-----+--------------------+
      |                          |
      | owns                     | signs in with GitHub
      v                          v
  Project repository       Supabase organisation
  REBassistant             (the project's own)
                                 |
                                 | holds
                                 v
                           Database, sign-in, email
                           templates and the service key

  Separate accounts, held by DigitalFlow and transferred only if the recipients take over hosting (steps 4 and 6 of Section 6):

  Vercel (hosting)         deploys from  irsaliendraDF/REBAssistant-
  Vercel (hosting)         holds         the Supabase keys and the Anthropic key
  Anthropic account        issues        the Anthropic key
```

**Figure 2. How the running tool uses each service**

```
  Researcher's browser
            |
            |  signs in with email and password
            v
  The tool, hosted on Vercel
            |
      +-----+------------------------------+
      |                                    |
      | stores and reads answers,          | sends drafting requests,
      | checks sign-in                     | after the redaction check
      v                                    v
  Supabase                           Anthropic (the AI model)
  (database and sign-in)
      |
      | sends confirmation and reset emails
      | through the project mailbox
      | (an App Password held in Supabase)
      v
  Researcher's inbox
```

**What stops when one piece is lost**

| If this is lost | What stops |
|---|---|
| Access to the project mailbox | Nobody can sign in to the GitHub account, and so not to the project repository or the Supabase dashboard. The tool itself keeps running, and emails keep sending until the App Password is revoked |
| Access to the GitHub account | The project repository and the Supabase dashboard cannot be reached. The tool itself keeps running |
| The Supabase project | Sign-in, saved answers and drafts stop. Section 4.4 applies if it has only paused |
| The App Password held in Supabase | Confirmation and reset emails stop sending. People who are already signed in are not affected |
| The Anthropic key held in Vercel | Drafting stops. Everything else continues |
| Vercel | The site goes offline and nothing can be deployed |

## 6. Transfer procedure

Until every step is complete, DigitalFlow retains working access. This reflects the nature of shared accounts and is not a deficiency of any party. The only remedy is to complete steps 1 to 5, in this order. Step 6 is at the recipients' option.

1. **Mailbox.** Take ownership, change the password, regenerate the backup codes and move two-step verification to the recipients' own telephone. This step is the one most often omitted. Until the backup codes are regenerated, DigitalFlow holds ten working bypasses of two-step verification, regardless of the password.
2. **Mail credential in Supabase.** In the Google account, revoke the existing App Password and issue a new one. Enter it in Supabase under **Authentication**, then **Emails**, then the SMTP settings.
3. **Supabase.** The project belongs to the project's own organisation, and its dashboard is signed in to through the project GitHub account, so control of the mailbox in step 1 carries control of it. Add the recipients' own accounts as owners of that organisation, rotate the service role key and update it in Vercel, which DigitalFlow does while it maintains the hosting.
4. **Anthropic.** While DigitalFlow maintains the hosting, drafting runs on the DigitalFlow key. If the recipients take over hosting (step 6), they issue a new key in their own Anthropic account, enter it in their Vercel project and revoke the existing key.
5. **GitHub.** The code already resides in the project repository, which is controlled through the project mailbox. Add the recipients' own GitHub accounts as owners of that repository, and set it to private unless public release of the code is intended.
6. **Vercel (optional).** Hosting remains with DigitalFlow, which maintains it. Should the recipients decide to operate the tool as a commercial product, they create their own Vercel account, link the project to the project repository and verify every environment variable. The two variables beginning `NEXT_PUBLIC_` must retain that prefix, because omitting it fails silently and completely. Step 4 then applies.

## 7. Open items and known limitations

1. **Database plan.** The Supabase project pauses itself when idle and has interrupted service twice. The usage pattern of the tool, intensive use for a week followed by months of inactivity, is the least suited to this behaviour. A paid plan is recommended before researchers rely on the tool.
2. **Repository ownership and visibility.** The project repository is public, and the recipients are added as its owners in step 5 of Section 6. Production deploys from the DigitalFlow repository, which DigitalFlow keeps in step with the project repository, so a change must be pushed to both to reach production and remain in the project repository.
3. **Disclosure wording** in `lib/disclosure/text.ts` was settled on 31 October 2026. The paragraph for the participant consent form was corrected on 11 December 2026, and a second wording of that paragraph, used where the tool drafted a consent form, was added on 14 December 2026. The wording now carries version `v3-2026-12`. It has not been read by a research ethics expert, and a read by one before the tool is relied on is recommended. The wording avoids statements the tool cannot verify, such as that the research team reviewed the text.
4. **Drafting prompt and intake questions** are first drafts. The 57 intake questions were written to cover every numbered question on the form, and their wording would benefit from review by the same expert. The drafting prompt enforces the guardrail against ethics determinations and should be read by a person who knows what a Board will not accept.
5. **Supporting document and proposal prompts** in `lib/supporting/draft.ts` and `lib/proposal/suggest.ts` are first drafts and would benefit from the same review. The check of a supporting draft against the application is a word search: it shows that wording is absent and cannot show that wording is correct.
6. **Participant paragraph acknowledgement.** A researcher who acknowledged the paragraph for the participant consent form before drafting a consent form in the tool is not asked to acknowledge the second wording. The Word document always prints the wording that applies.
7. **Folder connection.** Context is supplied by pasting text or choosing one file. A connection to a Google Drive or other folder was not built (see `docs/decisions.md`).
8. **The Dalhousie policy differs from the loaded copy.** On 14 December 2026 the version check reported one difference. The policy file that Dalhousie's Research Ethics page links to is 220,987 bytes and dated 4 August 2026. The copy in the knowledge base is 216,201 bytes and came from a second Dalhousie address, where the file is dated 16 April 2024. The newer file has not been read or loaded. Until it is, the reminder to researchers names the policy as different.
9. **Limits of the version check.** The application form cannot be compared, because Dalhousie publishes it behind a university sign-in. The form is the document the tool follows most closely, and its version is checked by a person. A document republished at exactly the same size and date would not be detected.
10. **Not built.** The following appear in the agreement or its build plan and were not built: a folder connection (item 7); submission deadlines and CORE requirements loaded as documents, in place of which the tool links to Dalhousie's deadlines page and records and flags the researcher's CORE status; a zero-data-retention setting on the AI model; and a provision in the data model for independent researchers. No further list of documents was loaded beyond those named in Section 8.6.
11. **Gap analysis** is rule-based. A model-assisted pass would identify more omissions.
12. **Email is sent from a Gmail account.** This is suitable for a test group and unsuitable for a cohort, because the account is limited to roughly 500 messages a day. A domain controlled by the recipients, with SPF and DKIM records, is the replacement.
13. **Residency.** Since 11 December 2026 the application's server functions run in the hosting provider's Montréal region (`yul1`, set in `vercel.json`), alongside the database, which is also in Montréal. Two things still leave Canada: requests to the Anthropic model, which is why the redaction check exists, and static files served from the hosting provider's delivery network. No participant data is stored anywhere in the system. If a later phase stores participant data, residency must be reviewed beforehand.

## 8. Technical reference

### 8.1 Guardrails

The following eight guardrails derive from Section 11 of the signed agreement and determine several design decisions.

| # | Guardrail | Enforced in |
|---|---|---|
| 1 | Redaction gate before every model call | `lib/anthropic/redaction.ts`, applied at the single chokepoint in `lib/anthropic/client.ts` |
| 2 | No participant data at rest | The schema. There is no participant table and no field for a participant's name or contact details |
| 3 | A human gate at every reasoning step | `lib/workflow/states.ts`. Nothing advances automatically and every transition is logged with an actor |
| 4 | Indigenous and community-engaged research is routed to a person, never generated | `isGenerationBlocked()`, evaluated in code before a prompt is constructed |
| 5 | AI involvement remains disclosable | `drafts.ai_generated` is not null. Drafts are versioned and a human edit carries the AI provenance forward |
| 6 | The tool never makes the ethics determination | The drafting and method-check system prompts, and the absence of any code path that scores or approves |
| 7 | Automated, logged consent wherever information is collected or reused | `consent_events`, append-only, recording the exact wording shown |
| 8 | AI-use disclosure on three surfaces | The terms gate, the participant consent wording and the disclosure within the application |

Guardrail 1 redacts email addresses, telephone numbers, postal codes and street addresses before a request is sent. Social Insurance Numbers, health card numbers and dates of birth cause the request to be refused outright, and the researcher is told what to remove. Guardrail 5 is the reason drafts are versioned and not overwritten: replacing a row would erase the record that a model wrote a section, and the disclosure to the Board would become inaccurate. The disclosure within the application is generated from the database and lists the sections a model actually drafted, the supporting documents a model drafted, and the number of intake answers accepted from suggestions made from a proposal. Guardrail 3 applies to supporting documents as a confirmation of one version: an edit or a redraft is unconfirmed until confirmed again. Guardrail 4 applies to supporting documents and to proposals: neither is offered for a flagged study.

### 8.2 Researcher workflow

```
triage → intake → method check → draft → gap analysis → complete
```

- **Triage** establishes the shape of the study and sets the routing flags. Since 11 December 2026 it also asks whether the work is research or program evaluation, and how the researcher describes the risk to participants. Neither answer produces a decision. An answer other than "research", or other than "minimal risk", produces advice and a pointer to Dalhousie Research Ethics (ethics@dal.ca). The answer "I am not sure" to the Indigenous and community-engaged questions counts as yes, because routing a study to a person unnecessarily costs a conversation, and failing to route it costs considerably more.
- **Intake** asks the substantive questions. Each question declares the form section it feeds. A researcher who has already written a proposal can paste its text or choose one Word, PDF or text file on the "Bring In a Proposal" page. The file is read in the browser, the text is shown before it is sent, and the tool returns suggested answers. Each suggestion is saved only when the researcher presses its own button, and the proposal is not stored. Since 14 December 2026 a researcher with another application in the same account can also open "Use Answers From an Earlier Application". The page lists the researcher's other applications, with the number of answers each holds that the current application does not, and the number already identical in both. The researcher opens one, reads each earlier answer beside its question, and uses the answers that apply, one at a time. No AI model is involved and nothing leaves the account. The opening questions on the kind of activity and the level of risk are never carried over. The page is not offered for a study flagged as research involving Indigenous Peoples or community-engaged research, and such an application is never a source of answers.
- **Method check** states back the methodology as the tool understood it. The researcher confirms, alters or rejects it, and a rejection returns the project to intake.
- **Draft** produces the application section by section, by one button per section.
- **Gap analysis** reports what is missing or thin, citing TCPS 2 at chapter level only. Each finding that touches one of the three core principles of TCPS 2 (Respect for Persons, Concern for Welfare, Justice) names it. That mapping is a first draft written by DigitalFlow and has not been reviewed by a research ethics specialist. Where saved details are in use and do not show the TCPS 2 CORE tutorial as completed, a finding says so.
- **Supporting documents** are drafted from the draft step onward, each on its own page reached from the list of documents to prepare: the consent form, the consent form for existing records, the consent for keeping data for future research, and one recruitment message. A consent draft follows the Dalhousie template for that kind of consent, and a recruitment message is written with Dalhousie's guidance. The researcher edits the draft, reads the result of the check against the application, and confirms the version to be printed. Assent scripts, instruments and permission letters are not drafted.
- **Complete** offers the Word document.

Nothing in this sequence advances automatically.

### 8.3 The Word document and the form's numbered questions

`lib/form/dalhousie-questions.ts` lists the form's 54 numbered questions and states under which of them each of the tool's questions prints. Where a section covers two or more questions, the AI draft is requested as numbered answers (`[[2.3.1]]` on its own line before each answer), and `splitDraft()` in `lib/draft/assemble.ts` reads them back. If the model disregards the format, the text prints whole under its section and nothing is lost.

Two answers print in a section other than the one in which they are asked: dependence on the researcher (asked at 2.3, printed at 2.5.1) and incentives (asked at 2.4, printed at 2.6.5). A test in `lib/form/dalhousie-questions.test.ts` fixes that every numbered question is asked, other than 2.11 and 2.13. Five yes or no questions (phased review, a consent exception, deception, incidental findings and genetic counselling) gate their follow-ups through a `showWhen` function on the question. A follow-up that is not shown is not required, counted, printed or drafted, and an answer kept from before its gate was changed back to no does not print. The numbers 2.7.2 and 2.8.2 are generated by Word's list numbering and were read through Word.

### 8.4 Sign-in

Sign-in uses an email address and a password, on four screens: sign in, create an account, forgot password and set a new password. Email is involved twice in the life of an account, once to confirm it and once if the password is forgotten. Ordinary sign-in involves no inbox.

- **Confirmation remains enabled.** Without it, any person could register an address they do not control.
- **Signing in never creates an account.** Until 21 September 2026 any address typed into the sign-in box created an account silently, and one researcher reached the product under three addresses with work under two of them.
- **Supabase does not disclose whether an address has an account.** A wrong password and an unregistered address return the same `invalid_credentials`, so that the sign-in box cannot be used to discover which addresses are registered. The only two places that can prevent a second account are the sign-up screen and the empty dashboard, which names the signed-in address.
- **Applications belong to the address under which they were started.** There is no merging or linking of accounts.
- **Both emails carry a `token_hash` link**, which holds its own proof and does not depend on a cookie in the browser that requested it. The link's address is written into each template (`https://reb-assistant.vercel.app/callback?token_hash=…&type=signup` or `type=recovery`), because Supabase's own redirect value resolved incorrectly while the Redirect URLs list was incomplete and produced a link with no question mark. The list now holds `https://reb-assistant.vercel.app/**`, added on 31 October 2026, and the links remain hardcoded, so they do not depend on it. If the domain changes, both template files change with it. See `supabase/templates/README.md`.
- **Removed mechanisms.** The magic link, the six-digit code and the browser reset were each a remedy for a way in which a sign-in link can fail. A password fails in none of those ways.

### 8.5 Technology

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS v4 |
| Database and authentication | Supabase (Postgres with pgvector), region `ca-central-1` |
| Model | Anthropic, `claude-opus-5`, set in `lib/env.ts` and overridable by `ANTHROPIC_MODEL` |
| Export | `docx` |
| Hosting | Vercel, function region `yul1` (Montréal) |
| Tests | Vitest, 421 passing |

The data layer sits behind an interface, `DataStore` (`lib/data/types.ts`), with an in-memory implementation used when no database is configured and a Supabase implementation. Both are held to the same behaviour, which is what makes the ownership rules testable.

### 8.6 Knowledge base

The knowledge base holds eighteen documents. Eleven were loaded on 6 August 2026: Dalhousie's form, its application instructions, its consent and confidentiality templates, its recruitment guidance and two test documents. On 14 December 2026 the following were added: the full text of TCPS 2 (2022), from the PDF published by the Panel on Research Ethics (file dated 11 January 2023; the Panel states that its online version is the official one); Dalhousie's Policy on Ethical Conduct for Research Involving Humans (amended 8 April 2024); and five Dalhousie guides, on differentiating research from program evaluation and quality improvement, the role of the supervisor, protecting electronically stored personally identifiable research data, unit-level review, and participant misrepresentation. On the same date the five consent form templates were replaced with the versions Dalhousie published in September 2026, and the application instructions with version 2026-12, whose text differs from the earlier copy only in its version date and one web address. The application form is held by Dalhousie behind a university login and its current version could not be checked; the loaded copy is version April 2025.

**Version check.** Since 14 December 2026 the tool compares the fifteen guidance documents and templates it holds with the copies their publishers have online, by file size and date. The comparison reads file headers only, runs when a researcher opens the last screen or downloads the Word document, and is kept for six hours. The result is printed among the "Before You Submit" reminders and at the end of the Word document: how many matched, the name of any document that differs, and a statement that the application form was not compared. The list of documents and their published addresses is `lib/kb/sources.ts`. The same comparison runs from the command line as `npm run kb:check`. When a document is reported as different, it is downloaded and loaded again with `npm run ingest`, and its size and date in `lib/kb/sources.ts` are updated in the same change.

TCPS 2 is stored one article to a row, 142 articles, each cited by its number, with the text between articles stored by chapter. When a section is drafted, the articles and guides listed for that section in `lib/kb/supporting.ts` are given to the model after the researcher's answers, with an instruction not to state that the study meets them. Sections 2.3, 2.4, 2.5, 2.7, 2.8, 2.9, 2.10, 2.12, 2.14 and 2.15 have entries. Section 2.13 has none, because it is not drafted. That list is a first draft written by DigitalFlow from the statement of each article. It has not been reviewed by a research ethics specialist, and it is the file to correct if an article is missing or misplaced. The guides on program evaluation and on the role of the supervisor are named and linked in the "Before You Submit" reminders. The policy and the guide on unit-level review are held in the knowledge base and are not used by a screen.

Similarity search was scaffolded and deliberately not built. The guidelines are written against the form's own numbering, so the guidance that applies to a section is identified by the section number, in a table that a research ethics expert can read and correct. A similarity score cannot be audited in that way.

The cost is that unusual wording may fall outside a fixed mapping. If test users encounter this, `docs/decisions.md` records what to change: the vector column and `match_kb_chunks` already exist, and only an embedding step in `lib/kb/ingest.ts` is required. Ingestion is a local script (`npm run ingest`, with `npm run ingest:plan` as a dry run) and requires the Supabase service role key. `npm run ingest:preview` lists every row a load would write without connecting to the database. A file placed in `knowledge-base/source` under the name of a document already loaded, with different contents, replaces that document when the load is run.

### 8.7 Running the project

```
npm install
npm run dev          # http://localhost:3000
npm test             # 500 tests
npm run build
npm run ingest:plan  # shows what ingestion would do, changes nothing
npm run ingest:preview  # lists every row a load would write, changes nothing
npm run ingest       # loads the knowledge base, needs the service role key
npm run kb:check     # compares the knowledge base with the published documents, changes nothing
```

The application runs without credentials. With no database it uses the in-memory store and says so on screen. With no model key it produces the document structure from the researcher's own answers and says so. Environment variables are documented in `.env.local.example`. The reasoning behind the design decisions is recorded in `docs/decisions.md`, which should be read before any structural change.

### 8.8 Recorded history

1. **Exposed API key.** An Anthropic key was exposed in a chat transcript during the build. It was rotated the same day and the exposed key was verified as revoked.
2. **First-click error.** The first click of a sign-in link once returned a server error that disappeared on refresh. The cause was clock skew between Supabase and the validating server, and `lib/data/clock-skew.ts` accommodates it.
3. **Three addresses.** One researcher reached the product under three addresses, discovered on 21 September 2026 by counting the accounts after a sign-in complaint whose cause was the paused project. Two of the three accounts were deleted after a full snapshot of the database was written to disk. The finding is that a sign-in which cannot fail cannot be diagnosed. Sign-in was reported as faulty repeatedly between 26 August and 21 September and three fixes were applied to it before the accounts were counted. See `docs/sign-in-spec.md` and `docs/sign-in-spec-2.md`.
4. **Confirmation emails reported as expired.** On 16 October 2026 the Confirm signup template held the Reset Password wording (Section 4.3). The application converts any "expired", "invalid", "used" or "not found" error into one message (`lib/auth/callback.ts`), so the screen could not state the cause, and the actual error was found by printing it temporarily. Should it recur, the Supabase Auth log is read first and the template in each entry is then checked.

## 9. Support

DigitalFlow Consulting Inc. maintains the hosting and the DigitalFlow repository, and remains available to the recipients as on-call support after the final invoice, for any issue with the tool.

Irene Saliendra
Founder and Principal Consultant, DigitalFlow Consulting Inc.
irene@digitalflowconsulting.ca
