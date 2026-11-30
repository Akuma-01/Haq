# Haq · हक़

**Haq: Voice-First Wage Grievance Assistant** is a solo Scaler × Wispr Flow HackOS Round 2 prototype for the livelihoods and small business theme. A worker describes missing or lower-than-expected pay in Hindi or Hinglish, checks the recorded facts, corrects them by voice or text, and chooses a next step. They can request payment or a written breakdown, get ready to call a reviewed helpline, or keep their checked account.

## Start with Docker

From a clean checkout, run this single command with Docker and the Compose plugin installed:

```sh
docker compose up --build
```

Open [Haq on localhost](http://localhost:8080). The first build downloads the public base images and locked npm dependencies. It serves the compiled app on port 8080 and needs no secret keys or environment file. The microphone and Hindi playback use the browser on the device opening that URL. Stop the app with Ctrl+C and remove the local stack with `docker compose down`.

## Run locally with Node

Use the Node version in `.nvmrc` (22.19.0) and npm. From the repository root:

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. No environment file, API keys, account, database or server setup is required. Hindi fonts ship with the app.

```sh
npm test
npm run build
npm run preview
```

The production build is static in `dist/`. Serve from localhost or HTTPS for microphone access. Installing dependencies needs registry access on a fresh machine. The loaded app can continue by typing if its speech service loses connectivity.

## Try the fictional cases

1. **Delhi shop employee.** Select **बोलकर शुरू करें**, review the mic notice and tap **बोलें** after the question. Say “Meri company ne do mahine se salary nahi di.” Supply Delhi and New Delhi, direct employment at a clothing shop, ₹15,000 a month, payday on the seventh, an attendance photo and WhatsApp messages. In Review, say **“Do nahi, teen mahine.”** Listen to the revised facts, then say **“Haan, sab sahi hai.”** Open the downloaded text file and check the period and monthly pay. Haq includes the Delhi enquiry contact while its source review is current.
2. **Bengaluru startup employee.** Select **लिखकर शुरू करें**. Enter “Main Bengaluru, Karnataka mein ek private startup ki salaried employee hoon. Ek mahine ki salary nahi mili. Meri salary bayalees hazaar rupaye mahina hai.” Answer “pata nahi” for payday and “offer letter aur payslip” for records. Confirm the facts and download the summary. The outcome explains Haq’s coverage gap for this workplace.

3. **Shop worker who received less than usual.** Say “Is mahine baarah hazaar aaye. Aam taur par pandrah hazaar milte hain.” Explain whether ₹15,000 is usual take-home or agreed pay, whether the amounts cover comparable days and hours, and any reason the worker was given. Answer the workplace and records questions, or say “pata nahi”. In Review try “Mujhe 13000 mile”. With comparable take-home pay, the confirmed difference becomes ₹2,000. Choose **वेतन का लिखित हिसाब माँगना** for an editable request in any of the three draft languages. Gross pay, an unknown basis or different periods still yield a breakdown request. The short-pay case has no reviewed referral yet.

For the unpaid-wage case, say “मुझे अपनी तनख़्वाह माँगनी है” or choose the matching button. Haq reads the payment request in voice mode. Choose हिन्दी, Roman Hindi or English for the employer message. Local templates use the confirmed facts and the worker’s answer about prior contact. Each language keeps its own edits in the tab. Free-form durations or pay units keep the worker’s original wording in quotes in the English and Roman Hindi templates. Edit the draft, dictate a complete replacement or copy the visible text. If Roman Hindi dictation comes back in Devanagari, Haq keeps the existing draft and offers typing. Sending it is the worker’s decision. “मुझे बाहर से मदद चाहिए” opens call preparation with a dial link for supported cases. The summary remains downloadable from either path. Editing case facts returns to review and generates a fresh request after confirmation.

After confirmation in the unpaid-wage case, Haq asks if the worker has already raised the issue. They can speak, type, tap an answer or skip. A first request opens an editable draft. A prior conversation can lead to a follow-up asking for a payment date. If a promised date is mentioned, Haq asks whether it has passed. Someone who prefers to avoid employer contact can keep records privately and see a reviewed contact where available. These optional answers stay in the tab, outside the confirmed facts.

Ask **“कौन सा रिकॉर्ड देखूँ?”** to continue the conversation by voice or text. Haq can help a worker preserve a pay message, match attendance to dates, check a payslip or start a dated note when records are missing. Answer yes or no, ask about a different record, or say **“अब क्या करूँ?”** to return to practical next steps. These follow-ups use local rules and leave the confirmed account intact.

Open **मेरा अगला कदम सहेजें** to add a personal plan to the text file. Choose the action and any record-keeping tips from your follow-up conversation. Check the exact message you want included. Editing the message requires selecting the new wording again. The regular summary download is available separately.

In Review, expand a fact to see the words behind it. A correction shows its previous and revised values. Haq reads the change aloud in voice mode and offers **सभी तथ्य सुनें** for a full replay. For comparable short pay, **हिसाब देखें** shows the usual take-home amount, the amount received and the subtraction.

A short answer like “pandrah” needs a full amount. Workers can mark any required field unknown. Only a worker-stated total is included as a claim. Reopening Review or editing facts requires confirmation again.

![Haq’s fictional Delhi fact review after the worker corrected the unpaid period to three months](submission/images/review-facts.png)

## Speech and privacy

The recognition service runs through the browser’s Web Speech API with `hi-IN`. Availability depends on browser support, microphone permission, the device, and often an internet connection. Browser or OS speech services may process audio externally. Haq requests consent before recognition, retains session facts and supporting snippets in memory, and does not record raw audio or send the case to an application server. A tab refresh or reset clears the session. The worker chooses where to keep or share their downloaded file.

Tap once per spoken answer. Stop cancels recording or playback. A failed recognition attempt keeps previous answers and opens typing. Spoken readback requires speech synthesis with intelligible Hindi output. A phone keyboard’s dictation is also available where the device supports it. Its input is treated as typed text and its controls and privacy settings belong to the device.

### Check the actual recording device

Open **`/speech-check.html`** beside the running app (use the same base path if deployed in a subdirectory). The probe uses the same microphone controller, Hindi voice selection and fact readback as the app. It asks for consent and walks a real speaker through two rounds of eight fictional utterances. Score each final transcript, listen to the corrected account and interrupt playback with Stop. Copy the device, OS, browser version, voice and results before clearing the page.

The demo threshold is 7 of 8 first-try meanings per round, the critical turns intelligible within one retry, and successful readback and Stop checks. If native recognition misses the threshold, try an alternate device, then assess real keyboard dictation in the answer box. **Real-device Hindi recognition and playback are pending.** This development environment had no microphone. Device dictation must be identified explicitly in the demo if it is used.

## Guidance coverage

The reviewed entry is limited to an unpaid-wage enquiry for a directly employed shop worker who reports a Delhi workplace and a supported Delhi city. It points to the Delhi Labour Department’s **155214** helpline. The official listing was reviewed on 26 November 2026, with the next review due by 26 February 2027. A missing, expired or ambiguous match still yields a summary and evidence checklist. The worker initiates any contact. [Delhi Labour Department grievance contacts](https://labour.delhi.gov.in/labour/whom-contact-help-or-grievance-redressal-hq)

After confirmation, ask **“मेरे मामले में क्या लागू होता है?”** by voice, use the on-screen button, or type the question during follow-up. For a directly employed Delhi shop worker reporting monthly unpaid wages, Haq clarifies continued private employment and the regular monthly wage period. It then reads the general timing rule, shows the original passage, and links to the official text. The source was checked on 28 November 2026, with the next review due by 28 February 2027. Other work arrangements, final settlement, uncertain answers and expired reviews produce a coverage explanation. A short-pay case gets a comparison of the worker’s checked figures and a payslip check. [Code on Wages, section 17 and its qualifications](https://www.indiacode.nic.in/bitstream/123456789/15793/1/aA2019-29.pdf#page=12)

## Engineering handoff

| Location | Responsibility |
| --- | --- |
| `src/App.tsx`, `src/components/` | Four views, consent, accessible controls, speech orchestration and local download. |
| `src/core/case.ts`, `session.ts`, `export.ts` | In-memory facts with support, turn state, revision-specific confirmation, shared review rows and UTF-8 export. |
| `src/flows/shortPay/` | Short-pay intake, comparison of explicitly comparable take-home amounts, evidence prompts and written breakdown requests. |
| `src/flows/unpaidWages/` | Ordered questions, bounded Hindi/Hinglish extraction, official guidance predicates and evidence suggestions. |
| `src/speech/controller.ts` | Recognition and synthesis lifecycle, cancellation, timeout and microphone/playback exclusion. |
| `tests/` | Fictional case fixtures, regressions for rate versus duration, corrections, skipped fields, stale sources, export and fake speech events. |

The parser supports a bounded set of expressions. Review worker-entered wording for dates and places. More wage scenarios need their own question sets and reviewed sources. Both wage scenarios share speech, confirmation and export.

## Submission materials

- [Six-slide PDF pitch deck](submission/haq-pitch.pdf)
- [2:40 recording script and submission checks](submission/demo.md)

Headless Chromium checks exercised consent, both typed journeys, the downloaded file, reset and refresh, and a 320 px viewport. A real-device speech run, recording, YouTube publication, signed-out public repository verification and the signed-in organizer checks remain before submission. Read the full build instructions before the single submission. Confirm the exact cutoff and any Wispr Flow participation evidence there. Keep the required GitHub repo public, the video public or unlisted, and any submitted live link working through 2 December 2026. Haq’s runtime has no Wispr dependency.
