import type { Failure } from "@/lib/types";

// Dates are month precision (YYYY-MM), like the changelog. Pages read these through the helpers
// below, which sort newest first, so array order doesn't matter.
// TODO(jenil): dates marked "estimate" are guesses — confirm the months.
export const failures: Failure[] = [
  {
    slug: "n8n-sql-injection",
    title: "n8n SQL injection in workflow API",
    date: "2026-02", // estimate
    severity: "critical",
    category: "bug",
    description:
      "Apostrophes in job titles broke the n8n workflow API. Strings were interpolated directly into SQL.",
    postMortem: {
      whatHappened:
        'Job postings with apostrophes in their titles (e.g. "Engineer\'s role", "O\'Reilly Media") triggered SQL syntax errors mid-workflow, halting downstream resume generation. The first noticed failure was silent — the workflow logged the error but the dashboard kept showing the job as "queued".',
      rootCause:
        "A custom code node was assembling the insert statement with string concatenation. Apostrophes closed the quoted literal early; whatever followed parsed as identifier or keyword, depending on the title.",
      theFix:
        "Replaced the string-concatenated SQL with parameterized queries through the n8n Postgres node. Audited every other workflow for similar concatenation; found two more.",
      whatILearned:
        "Treat any LLM-touched user data as adversarial — even job postings scraped from public boards. The 'small' nodes between LLM calls are exactly where injection bugs hide because the attention is all on the model.",
    },
  },
  {
    slug: "resume-tailoring-template-unchanged",
    title: "Resume tailoring node returned the template unchanged",
    date: "2026-02", // estimate
    severity: "major",
    category: "architecture",
    description:
      "The resume tailoring step kept emitting the master LaTeX template with no edits. The merge code was looking for placeholders the template no longer had.",
    postMortem: {
      whatHappened:
        "For dozens of consecutive jobs, the tailored-resume artifact was byte-identical to the master template. The pipeline didn't fail, so it kept running.",
      rootCause:
        "The merge step, an n8n Code node, swapped tokens like `__EXPERIENCE_SECTION__` for the tailored sections. After a template change the tokens were gone, and JavaScript's `replace` returns the original string when nothing matches, so the model's output was dropped without an error. Fixing that exposed two more problems: the model was undersized for the rewrite, and the prompt's many 'must keep' rules left it little room to change anything.",
      theFix:
        "Replaced placeholder-token matching with regex \\section{} boundary detection, so the merge operates on real LaTeX structure and throws if it can't find the sections. Then switched to gemini-2.5-flash and loosened the constraint set.",
      whatILearned:
        "When output collapses to a no-op, suspect the plumbing before tuning prompts. The model's output was there all along; the merge code was quietly throwing it away.",
    },
  },
  {
    slug: "jina-reader-trailing-space",
    title: "Jina Reader credential header had a trailing space",
    date: "2026-02", // estimate
    severity: "minor",
    category: "bug",
    description:
      "Auth header was being rejected by Jina Reader. The token had a trailing space copied from the dashboard.",
    postMortem: {
      whatHappened:
        "Every Jina Reader call returned 401. The token worked on curl but not from the workflow.",
      rootCause:
        "When the token was pasted into the n8n credential field, a trailing space came along. The field accepted it; the API didn't.",
      theFix: "Trimmed the credential. Added a trim-on-save snippet to the credential helper.",
      whatILearned:
        "Whitespace in credentials is the dumbest possible bug and I will hit it again. Worth a one-line trim everywhere a token gets stored.",
    },
  },
  {
    slug: "wrong-model-size-resume-tailoring",
    title: "Picked the wrong model size for resume tailoring",
    date: "2026-02", // estimate
    severity: "major",
    category: "decision",
    description:
      "Optimized for cost over quality on the resume tailoring node. The rewrites weren't good enough to use, and the cost saving was meaningless.",
    postMortem: {
      whatHappened:
        "Chose a smaller, cheaper model for the resume rewrite step on the assumption that the task was 'simple structured editing'. It wasn't — the model didn't follow instructions well enough to handle a full LaTeX template plus a job description plus the rewrite rules.",
      rootCause:
        "Cost-first thinking before validating quality. The cheaper model's per-call savings were trivial against the cost of weak output and the time spent working around it.",
      theFix:
        "Moved up to gemini-2.5-flash. Re-ran the whole backlog. Established a rule: validate quality at the largest reasonable model first, then downsize if metrics hold.",
      whatILearned:
        "The cost of a bad output is almost never the per-token spend — it's the wasted downstream work and the time spent diagnosing the wrong layer. Choose the model that makes the task trivially solvable, then optimize.",
    },
  },
  {
    slug: "tailored-resume-one-page",
    title: "Tailored resumes wouldn't stay on one page",
    date: "2026-02",
    severity: "major",
    category: "architecture",
    description:
      "Tailored resumes could spill onto a second page. The model writing the LaTeX never sees the compiled PDF, so it can't tell when an edit overflows.",
    postMortem: {
      whatHappened:
        "Every job got its own rewritten LaTeX resume, and the PDF had to fit on one page. Some ran onto a second, and despite a lot of attempts I never got the limit to hold.",
      rootCause:
        "The model edits LaTeX source but never sees the rendered page, so it has no way to know when its edits push the resume past one page. Holding the limit meant checking the compiled PDF inside the pipeline, and I couldn't find a LaTeX-to-PDF converter consistent enough to build that check on, or get one working.",
      theFix:
        "No automated fix. Dropped the one-page requirement and exposed the LaTeX source next to the PDF, so the user can edit it by hand when a resume runs long or anything else breaks.",
      whatILearned:
        "A model can't hold a limit it can't see: page count only exists after rendering, so the check has to run on the PDF, not in the prompt. When I couldn't build that check, handing over the editable source was the honest fallback.",
    },
  },
  {
    slug: "recruitease-token-limit",
    title: "RecruitEase kept hitting GPT-3.5's token limit",
    date: "2023-05",
    severity: "major",
    category: "bug",
    description:
      "Our first app built on LLM APIs kept failing with token-limit errors. Long resumes and job descriptions didn't fit in GPT-3.5's 4,096-token window.",
    postMortem: {
      whatHappened:
        "RecruitEase sent a job description, a resume, and each feature's instructions to GPT-3.5 in a single request. Long inputs regularly came back with a token-limit error instead of an answer.",
      rootCause:
        "GPT-3.5's 4,096-token window is shared by the prompt and the response. A full resume, a full JD, and the instructions could fill most of it on their own, leaving too little room for the output.",
      theFix:
        "Designed each feature's prompt around that budget: pruned the context down to what the feature needed and tightened output formats so responses stayed short.",
      whatILearned:
        "A context window is a budget split between what you send and what you get back. Size the prompt for the longest real input, not the demo one.",
    },
  },
  {
    slug: "adapt-celery-missing-id",
    title: "Celery workers never picked up our jobs",
    date: "2024-09",
    severity: "major",
    category: "bug",
    description:
      "Jobs published to RabbitMQ never got processed. Celery expects an id on every task message, and ours didn't have one.",
    postMortem: {
      whatHappened:
        "At the start of Adapt, our services published jobs to RabbitMQ for the Celery workers, and the workers never processed them. Nothing in the docs we could find explained why.",
      rootCause:
        "Our services wrote messages straight to RabbitMQ instead of going through Celery's client, and Celery's task format expects an id field on every message. Without one, the workers never picked the job up.",
      theFix:
        "Checked the message structure by hand and reverse-engineered what the workers expected until we found the missing field, then added an id to every job we published.",
      whatILearned:
        "A message format shared over a queue is a contract, even when nobody wrote it down. Bypass a library's client and you inherit every field it used to fill in for you.",
    },
  },
  {
    slug: "adapt-stream-split-answers",
    title: "Long answers broke mid-stream",
    date: "2025-03",
    severity: "major",
    category: "bug",
    description:
      "Long streamed answers broke partway and users had to reload. The backend sent big answers in several parts; the frontend expected one stream.",
    postMortem: {
      whatHappened:
        "Once Adapt streamed its answers, long ones would break in the middle of streaming, and the user had to reload the page.",
      rootCause:
        "An answer bigger than the backend's per-request limit was sent in several parts, and the frontend assumed a single continuous stream, so it broke when an answer hit the limit.",
      theFix:
        "Rebuilt the frontend's stream handling to expect an answer in parts and stitch them back into one.",
      whatILearned:
        "Debug the parts you're sure are working. The stream handling looked fine because short answers never hit the limit, and that's exactly where the bug was.",
    },
  },
  {
    slug: "adapt-unusual-characters",
    title: "Files with unusual characters failed on every retry",
    date: "2025-01",
    severity: "major",
    category: "bug",
    description:
      "Some uploads broke text extraction, and every retry failed the same way. Checkpointed retries only help when the failure is transient.",
    postMortem: {
      whatHappened:
        "Some uploaded files contained characters that text extraction couldn't handle. The pipeline failed on them, and retrying failed again every time.",
      rootCause:
        "Text extraction choked on the characters themselves. A retry replays the same input, so a failure caused by the file can't succeed on retry.",
      theFix:
        "Made text extraction skip characters it couldn't handle and process the rest of the file.",
      whatILearned:
        "Retries fix transient failures, not bad input. When the input is the problem, degrade instead: drop what you can't read and keep the rest.",
    },
  },
  {
    slug: "adapt-email-templates",
    title: "Fixing an email template in one inbox broke it in the others",
    date: "2024-11",
    severity: "minor",
    category: "decision",
    description:
      "Adapt's outgoing emails were designed to look like the app. Gmail, Hotmail, Yahoo, and AOL each rendered them differently.",
    postMortem: {
      whatHappened:
        "We designed Adapt's email templates to match the app's UI. In practice each provider rendered them differently, and I was hand-editing the HTML to make them match: every fix for one provider broke the layout in another.",
      rootCause:
        "Email clients don't render HTML like browsers do. Each supports its own subset of HTML and CSS, so a template built like a web page breaks differently in each one.",
      theFix:
        "Moved the templates to an email service that previews how a template renders in each provider, so we could check them all before sending instead of fixing them one by one.",
      whatILearned:
        "Email HTML isn't web HTML. Design for what every client supports, and check every client before you ship, not just the one you use.",
    },
  },
  {
    slug: "vito-whisper-intermediate-files",
    title: "Whisper's leftover files filled the server's memory",
    date: "2023-08",
    severity: "major",
    category: "bug",
    description:
      "Vito's transcription backend would stall and then fail until it was restarted. Whisper never deleted its intermediate files.",
    postMortem: {
      whatHappened:
        "The transcription backend would pause: API calls waited a long time, then failed, and kept failing until the service was restarted.",
      rootCause:
        "Whisper wrote intermediate files while transcribing and never deleted them, so they piled up until the server ran out of memory.",
      theFix:
        "Cleaned up the intermediate files after each transcription, and added automatic crash recovery so a stuck service restarted on its own instead of waiting for someone to notice.",
      whatILearned:
        "A model can leak through what it writes, not just what it holds. And when a service can wedge, make recovery automatic, so a hang doesn't wait on a person.",
    },
  },
  {
    slug: "vito-cloudfront-invalidation",
    title: "Spent two days fixing a bug that was already fixed",
    date: "2023-06",
    severity: "minor",
    category: "bug",
    description:
      "A frontend fix worked locally but not in production. CloudFront was still serving the old build.",
    postMortem: {
      whatHappened:
        "Very early in my job, I fixed a frontend bug in Vito's React app. It worked locally, but after I uploaded the new build to S3, production still showed the bug. I spent two days debugging a fix that was already correct.",
      rootCause:
        "The app was served from S3 through CloudFront, which caches files at the edge. Until the cache was invalidated, CloudFront kept serving the old build.",
      theFix:
        "My team lead spotted it. Invalidating the CloudFront cache after the upload put the new build live.",
      whatILearned:
        "When a fix works locally and not in production, first prove production is running the new code. The kind of lesson you remember for life.",
    },
  },
  {
    slug: "cma-sharing-indentation",
    title: "One misindented line broke team sharing",
    date: "2023-02",
    severity: "major",
    category: "bug",
    description:
      "Sharing a document with a team or group only reached one member. The cause was a single line of Python at the wrong indentation.",
    postMortem: {
      whatHappened:
        "In CMA DocShare, sharing a document with a team or a group of users gave access to only one of them. The code was inherited from earlier interns, and the whole team was hunting for the cause.",
      rootCause:
        "An indentation error: one line sat at the wrong level, so the sharing step ran for one member instead of every member. Python doesn't flag that, because the code is still valid; it just means something else.",
      theFix: "I found the misindented line in the inherited code and fixed it.",
      whatILearned:
        "In Python, indentation is logic. A line one level off is still valid code that does something else, so in inherited code, read the structure, not just the statements.",
    },
  },
  {
    slug: "adapt-video-skip-back",
    title: "Skipping back 10 seconds broke the video player",
    date: "2025-03",
    severity: "minor",
    category: "bug",
    description:
      "The custom video player broke when someone skipped back just as the button became available at the 10-second mark.",
    postMortem: {
      whatHappened:
        "Adapt's video player had 10-second skip-back and skip-forward buttons, with skip-back disabled for the first 10 seconds. Pressing it right after it switched on, at or just past the 10-second mark, broke playback and the video stuttered.",
      rootCause:
        "An edge case at the boundary the disabled state was meant to guard. A skip back from right around 10 seconds could land at or before the start of the video, and the player didn't handle that position.",
      theFix: "Clamped the skip target so it can never land before the start of the video.",
      whatILearned:
        "Disabling a button isn't validation. Guard the value where it's used, because the edge you disabled your way around sits right next to the one you didn't.",
    },
  },
  {
    slug: "early-prod-db-credentials",
    title: "Weak credentials on an early production database",
    date: "2024-10", // estimate
    severity: "critical",
    category: "architecture",
    description:
      "An early production database was protected by a weak password and reachable from outside the team. An unrecognized login in the logs surfaced it.",
    postMortem: {
      whatHappened:
        "Early on, while a handful of users were testing the platform, the database logs showed a login from an IP we didn't recognize. The database held only test data at that point.",
      rootCause:
        "The database relied on a single weak password, and nothing at the network level limited who could reach it.",
      theFix:
        "Moved to long, randomly generated passwords and restricted database access to the team's IPs.",
      whatILearned:
        "A weak password and an open network are two separate mistakes, and either one alone is enough. 'It's only test data' is the reason to fix it now, while the data is still cheap.",
    },
  },
  {
    slug: "cma-uuid-encryption-keys",
    title: "Encrypted documents with keys made from user IDs",
    date: "2023-01", // estimate
    severity: "major",
    category: "decision",
    description:
      "CMA DocShare encrypted documents with keys based on each user's UUID. A UUID identifies a user; it isn't a secret, so the encryption protected less than it appeared to.",
    postMortem: {
      whatHappened:
        "As an intern on CMA DocShare, I implemented document encryption using keys based on each user's UUID. Files were encrypted at rest, and it looked like a secure design.",
      rootCause:
        "A UUID is an identifier, not a secret. It travels through URLs, API responses, and logs, and it lived in the same database as the files it was protecting, so anyone who could read that database could rebuild the keys. A key tied to an ID can never be rotated, either.",
      theFix:
        "What I'd do now: envelope encryption. Each document gets a random key, that key is stored encrypted under a master key in a key service like AWS KMS, and access is decided by the permissions table, not by the key. Sharing becomes a new permission row instead of re-encryption.",
      whatILearned:
        "Tying a key to a user is fine; making the key out of their ID isn't. A key has to be secret and replaceable, and an identifier is neither.",
    },
  },
  {
    slug: "voice-reschedule-cancelled-appointment",
    title: "A reschedule cancelled the caller's only appointment",
    date: "2026-08",
    severity: "critical",
    category: "bug",
    description:
      'A "move me to a sooner exam" flow booked the new visit, then cancelled the caller\'s only appointment. The cancel also flagged the account for walk-in.',
    postMortem: {
      whatHappened:
        "The model ran a book-then-cancel sequence from prompt instructions and cancelled the wrong appointment.",
      rootCause:
        "A destructive multi-step action lived in the prompt instead of in one server operation.",
      theFix:
        "Replaced it with one in-place server reschedule that changes the visit type, moved the cancellation rule into the tool result, and reversed the account flag by hand.",
      whatILearned:
        "Destructive multi-step actions belong in one atomic server operation, never in a prompt.",
    },
  },
  {
    slug: "voice-holiday-script",
    title: "The holiday closure script never ran",
    date: "2026-09",
    severity: "major",
    category: "architecture",
    description:
      "A date-gated holiday block went out in the system prompt without a test on a real call. The platform passed it to the model as literal text, so holiday callers were forwarded to closed desks.",
    postMortem: {
      whatHappened: "The holiday logic never ran; the model just saw the raw template text.",
      rootCause: "The voice platform doesn't evaluate control tags in system prompts.",
      theFix:
        'Closures became a slot the server fills at call start from the holidays table, plus a closure script staff can edit, then sudden and partial closures with a "close phones now" control.',
      whatILearned: "Verify any template or config construct with a real call before production.",
    },
  },
  {
    slug: "voice-dropped-model-calls",
    title: "Dropped calls with nothing in our logs",
    date: "2026-11",
    severity: "major",
    category: "bug",
    description:
      "Eleven production calls ended with a model failure after the voice platform waited the full timeout for our model endpoint. Our server logged nothing for those requests.",
    postMortem: {
      whatHappened:
        "Every drop I could check was on one provider leg, and a load-balancer sweep found a small share of requests hanging. Several confident explanations, including the AI assistant's, turned out to be wrong.",
      rootCause: "Still open. The requests died before our code ever saw them.",
      theFix:
        "A first-output deadline that starts a second provider in parallel and takes whichever replies first, plus logging the moment a request arrives. After deploy: no error endings in the next 43 calls, and two calls rescued.",
      whatILearned:
        "Prove where a request dies before naming a cause, and log arrival before doing any work.",
    },
  },
  {
    slug: "voice-memory-leak-sort-order",
    title: "A memory leak hidden in a sort order",
    date: "2026-12",
    severity: "major",
    category: "bug",
    description:
      "Production tasks hit their memory limit and returned bad-gateway errors, ending a few live calls, in three episodes before the cause was found.",
    postMortem: {
      whatHappened:
        "Memory climbed on every five-minute call-sync tick until the tasks were killed.",
      rootCause:
        "The sync's cursor query sorted rows with no start time first, so each tick fell back to the start date and re-listed every call since early November, about 273 MB a tick.",
      theFix:
        "A watcher that logs in-flight requests on memory spikes found it. I excluded unstarted rows and made a failed read throw; task memory went from 96–99% daily peaks to about 4%.",
      whatILearned:
        "Instrument before guessing. And in Postgres, nulls sort first in descending order.",
    },
  },
  {
    slug: "voice-transfer-argument",
    title: "A one-line transfer change broke transfers",
    date: "2026-10",
    severity: "major",
    category: "bug",
    description:
      'I added a "reason" argument to the transfer tool so staff would see why a call came in. The platform then failed the transfer or tried to dial the text as a phone number.',
    postMortem: {
      whatHappened:
        "Callers couldn't be transferred on dev and on at least one production test call.",
      rootCause:
        "The platform's transfer tools must take no arguments, and I had removed the contract test that guarded that without knowing why it existed.",
      theFix:
        "Reverted the same evening. The reason is now labelled on the server by a fast model, and the contract test is back.",
      whatILearned: "Never remove a guard test until you know why it's there.",
    },
  },
  {
    slug: "voice-flags-lost-on-redeploy",
    title: "Feature flags vanished on redeploy",
    date: "2026-10",
    severity: "major",
    category: "architecture",
    description:
      "Re-registering the server's task definition silently reset flags that had been set by hand. Call memory was switched off in production for about three days.",
    postMortem: {
      whatHappened:
        "Each new task revision started from the registration script's defaults, not from the values that were running.",
      rootCause:
        "The real defaults lived outside the script, and registering a task isn't the same as rolling out a setting.",
      theFix:
        "Declared defaults in the registration script, added a set-flag command, and built a drift check.",
      whatILearned: "Compare against the environment that is running, not the one you intended.",
    },
  },
  {
    slug: "voice-robocalls-counted-as-wins",
    title: "Robocalls counted as wins",
    date: "2026-09",
    severity: "major",
    category: "bug",
    description:
      'The headline share of calls the agent resolved read 41% when the real figure was 33.5%. Robocalls the bot "finished" were counted as successes.',
    postMortem: {
      whatHappened: "Every report and the weekly summary overstated how well the agent was doing.",
      rootCause: "The call classifier had no concept of spam.",
      theFix:
        "Excluded robocalls from reports, later refined to cover silent calls with no caller ID, and eventually replaced keyword labels with model-assigned intent labels; reports now refuse to run while any call is unlabelled.",
      whatILearned: "Be most suspicious of good news. Check what's in the numerator.",
    },
  },
  {
    slug: "voice-invented-office-policy",
    title: "The agent invented an office policy",
    date: "2026-07",
    severity: "major",
    category: "bug",
    description:
      'With a "never transfer" rule and no knowledge-base answer, the model made up a generic receptionist policy and refused transfers, with full confidence.',
    postMortem: {
      whatHappened: "Callers heard invented policy instead of reaching a person.",
      rootCause:
        "The escape hatch was forbidden, and there was no grounded answer to give instead.",
      theFix: "A never-invent rule, and a branch to a human whenever there's no grounded answer.",
      whatILearned:
        "Forbid the escape hatch without giving the model a grounded answer, and it will fabricate one.",
    },
  },
  {
    slug: "voice-silent-deploys",
    title: "Two weeks of deploys that failed silently",
    date: "2026-12",
    severity: "major",
    category: "bug",
    description:
      "Every bot-server merge for about two weeks failed its dev deploy without writing a log. Nobody noticed, because main looked merged.",
    postMortem: {
      whatHappened: "Builds stopped before logging anything, and dev stayed on an old version.",
      rootCause:
        "A shell on my machine rewrote a path in the CI setup script, so the log group and the deploy role's permission didn't match.",
      theFix:
        "Stopped the path rewrite, made every early stop print its reason (with tests), and corrected the role.",
      whatILearned:
        "A pipeline that fails silently is worse than none. Make every stop explain itself.",
    },
  },
  {
    slug: "serverless-frozen-background-work",
    title: "13,500 errors a day from work a function never awaited",
    date: "2026-12",
    severity: "major",
    category: "architecture",
    description:
      "Scheduled serverless jobs on a multi-tenant platform logged about 13,500 connection timeouts a day. It looked like a database problem.",
    postMortem: {
      whatHappened: "Each error surfaced on the next invocation, not on the one that caused it.",
      rootCause:
        "The handler answered before its background refreshes finished. The runtime froze them, and their timers ran out in wall-clock time while frozen.",
      theFix: "Awaited all in-flight work before returning. Errors went to zero.",
      whatILearned: "Never leave async work running after a serverless function returns.",
    },
  },
  {
    slug: "voice-watchdog-shelved",
    title: "Built a watchdog the data said not to ship",
    date: "2026-08",
    severity: "minor",
    category: "decision",
    description:
      "I built a watchdog to rescue calls stuck in silence, then tested it on real calls before switching it on. The data said no.",
    postMortem: {
      whatHappened:
        "On 5,741 production calls, 118 ended in silence timeouts, and only about 4 would have been real saves.",
      rootCause:
        "I designed the detector before sizing the problem. Against those 4 saves it would have broken 8 valid insurance checks and sent up to 90 transfers to callers who had already hung up.",
      theFix: "Shelved it behind its flag.",
      whatILearned:
        "Size the win on real data before shipping a detector, even one you've already built.",
    },
  },
];

/** Newest first. Same-month entries keep their array order (the sort is stable). */
export function getFailuresByDate(): Failure[] {
  return [...failures].sort((a, b) => b.date.localeCompare(a.date));
}

export function getFailureBySlug(slug: string): Failure | undefined {
  return failures.find((f) => f.slug === slug);
}
