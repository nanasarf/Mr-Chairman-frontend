# Automated acceptance

The Mr. Chairman acceptance workflow runs on updates to the migration branch, pull requests to main, and manual dispatch. It uses read-only repository permissions and no production secrets. Jobs have 15-minute limits and obsolete runs cancel when the same branch advances.

## Frontend and browser

Builds the frontend, runs the complete frontend and causal/DOM suites, installs Chromium, and serves the repository's static player locally on the runner. The browser check covers participant selection, keyboard focus, replay, zoom retention and page overflow at 390, 768 and 1440 pixels. Its synthetic decision fixture is appended to the page so the player and its visibility observer remain mounted.

These are browser-engine acceptance checks, not a visual-design approval or screen-reader audit. The fixture uses fictional decisions, requires no real accounts, and does not call production APIs.

## Backend and database

Checks out backend commit 281ed68f40b83bf2970c08c0690f94c037a606c4 from PR #1. .NET 10 runs DecisionScenarioTests and ChairmanPracticeTests. The latter exercises professor/student authorization and practice/official-ballot separation against disposable databases on a runner-local PostgreSQL 17 service. Credentials are the existing local-only test fixture values. No deployment database or secret is used.

The backend pin makes the tested pairing explicit. Update it deliberately when backend PR #1 changes. This job compiles the referenced test projects, but only executes the named episode tests; it does not claim a full legacy integration run.

## Full classroom browser lifecycle

The separate `classroom-browser` job hosts the actual API and Vite frontend on loopback with a disposable PostgreSQL database named `chairman_browser`. It uses real registration, JWT sign-in and two isolated Chromium contexts for professor and student. A third synthetic account checks enrollment isolation. The professor role is provisioned directly in this disposable fixture database; production self-service role elevation is not added.

`checks/classroom-lifecycle.cjs` is restricted to CI and the fixed local database. It sets up a synthetic course and enrollment, assigns meetings 8–9 through the professor interface, casts student votes, reloads saved progress, pauses and resumes voting, verifies the completed forecast score and individual consequence analytics, and finishes the assignment. API checks also reject an unenrolled account, student access to professor results, and voting while paused or finished. No network routes are mocked and no browser state is injected. Account passwords are generated for the run and are not printed.

This tests the real frontend/API/database pairing on an isolated runner. External hosting configuration, human visual review and assistive-technology behavior remain separate checks. The backend commit is the same explicit pin as the model/database job.

## Remaining release gates

Passing CI does not substitute for visual design review, assistive-technology review, or verification of an externally hosted deployment. Those remain separate until observed. Workflow execution results must be checked before claiming any automated gate has passed.

## Rendered accessibility review

The classroom lifecycle now runs axe-core 4.14.1 against six real rendered states: sign-in, the assignment dialog, the student trailer, the ballot, the first vote's consequences, and individual professor analytics. Each state is checked at 390, 768 and 1440 pixels with reduced motion enabled. The scan includes the same-origin episode iframe and WCAG 2 A/AA, 2.1 A/AA and 2.2 AA rule tags. It fails on detected violations or document overflow. It does not suppress individual accessibility rules.

The runner saves full-page PNG screenshots and `accessibility.json`, including checks that require human review, in the `classroom-accessibility-<run id>` artifact for seven days. These screenshots are review evidence, not approved visual baselines. No real student data or account passwords are included.

The review exposed a professor loading race: the assignment action could appear before its data arrived, so an early click did nothing. The professor player now waits for assignment data and displays a loading status. A regression test holds the result request pending and verifies that actions become available only after it resolves. Student preview and saved-progress behavior remain covered by the existing lifecycle.

Run 52904525147 passed all 18 scans and the real classroom lifecycle after this fix. A green scan is limited to those states and rules; it does not certify the entire application or substitute for a screen reader. Human review still needs to check keyboard order and modal return focus, announcement clarity as meetings and students change, chart and scene comprehension without sight, zoomed text, and video text alternatives. Visual approval and external hosting verification remain open.
