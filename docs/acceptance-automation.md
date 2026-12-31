# Automated acceptance

The Mr. Chairman acceptance workflow runs on updates to the migration branch, pull requests to main, and manual dispatch. It uses read-only repository permissions and no production secrets. Jobs have 15-minute limits and obsolete runs cancel when the same branch advances.

## Frontend and browser

Builds the frontend, runs the complete frontend and causal/DOM suites, installs Chromium, and serves the repository's static player locally on the runner. The browser check covers participant selection, keyboard focus, replay, zoom retention and page overflow at 390, 768 and 1440 pixels. Its synthetic decision fixture is appended to the page so the player and its visibility observer remain mounted.

These are browser-engine acceptance checks, not a visual-design approval or screen-reader audit. The fixture uses fictional decisions, requires no real accounts, and does not call production APIs.

## Backend and database

Checks out backend commit 281ed68f40b83bf2970c08c0690f94c037a606c4 from PR #1. .NET 10 runs DecisionScenarioTests and ChairmanPracticeTests. The latter exercises professor/student authorization and practice/official-ballot separation against disposable databases on a runner-local PostgreSQL 17 service. Credentials are the existing local-only test fixture values. No deployment database or secret is used.

The backend pin makes the tested pairing explicit. Update it deliberately when backend PR #1 changes. This job compiles the referenced test projects, but only executes the named episode tests; it does not claim a full legacy integration run.

## Remaining release gates

Passing CI does not substitute for visual design review, assistive-technology review, or the full two-account browser classroom lifecycle on a deployment. Those remain separate until observed. Workflow execution results must be checked before claiming any automated gate has passed.
