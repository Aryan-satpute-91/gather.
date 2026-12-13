# Assessment chat history

These excerpts show how I prompted ChatGPT and OpenAI Codex while building Gather. I used ChatGPT to interpret the brief and prepare a handoff, then used OpenAI Codex to work in the repository, revise the interface, and collect test evidence.

## How my prompts shaped Gather

### 1. Give the AI context before asking for code

> If a repo is open or attached, inspect its tree, README, dependencies, git status, recent commits, and tests before suggesting changes. Report what is done, partial, missing, or unverified.

The handoff included the assessment brief, my Python and pytest background, the required routes, and the booking rules. It asked the AI to inspect the existing work first and explain decisions in simple English so I could discuss them in an interview. [Project architecture](../docs/architecture.md)

### 2. Ask for a failure that proves the rule

> If we’re coding, start with one small failing test and explain what it proves before writing implementation.

The handoff asked for a failing test, the smallest fix, and a rerun. The later assessment checklist added a concrete case where booking two tickets takes an event from five seats to three and cancelling restores availability to five. The test report records the expected failures before the fixes and the results from a clean checkout. [Acceptance tests](../api/tests/test_assessment.py) · [Test report](../test-report.md)

### 3. Turn subjective feedback into a specific constraint

I first asked for a smoother sign-in transition. When the whole page moved, I narrowed the request to the part that should animate.

> make the transition between sign in and sign up a little smoother, only animate the form and keep the ticket preview in place

That gave the AI a visible check for the change. Switching tabs should animate the form while the ticket preview stays in place. [Authentication screen](../web/src/features/auth/AuthPage.jsx)

### 4. Pair a visual reference with the behavior to preserve

> add this design for bright mode and same download option and cancle option same as of dark mode

I supplied a screenshot reference for the lighter ticket design and named the actions I wanted to carry over. In a separate round, I shared screenshots of a scrollbar floating inside the page and specified both affected screens, **My bookings** and **Manage events**. The browser checks covered both screens at 375, 768, and 1440 pixels. [My bookings screenshot](../docs/screenshots/my-bookings.png) · [Manage events screenshot](../docs/screenshots/manage-events.png) · [Browser checks](../test-report.md#local-browser-flow)

## Conversation records

The excerpts above are a reading guide. The assessment also asks for the complete records of every AI session used for the project, including handoffs.

| Tool | Conversation | What to look for | Record status |
| --- | --- | --- | --- |
| ChatGPT | *Prioritize Incubyte Internship* | Assessment planning and preparation that carried into Gather | Export or share link pending review |
| ChatGPT | *Incubyte* | Assessment handoff, stack decisions, and booking flow planning | Export or share link pending review |
| OpenAI Codex | *Gather implementation* | Repository changes, screenshot-led feedback, debugging, and verification | Transcript and attachments pending review |

Save each original export or add its share link here. If the tool offers neither, supply the complete visible conversation in chronological order and label it with the tool and conversation title. Retain the original wording, review attachments and any additional handoff sessions, and limit redactions to credentials, personal information, and local paths. Check that an evaluator can open each shared record.
