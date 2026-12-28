# Mr. Chairman

Principia College classroom pilot. Pair this branch with [the backend migration](https://github.com/nanasarf/Mr-Chairman-backend/pull/1) and apply its PostgreSQL migration to a test database first. Existing accounts and classroom codes carry over. The professor workspace uses the existing Instructor policy.

## Run

Use Node 22 or 24. Run `npm ci`, set `API_PROXY_TARGET` to the local backend (default http://localhost:5070), then run `npm run dev`. Serve the built site from the origin root and route /api and /hubs to the backend. Serve public media as static files. Use HTTPS outside localhost. No credentials belong in the frontend.

## Before the Vote

1. As a professor, create a classroom, approve a student and select the class under Episodes. Choose **Assign Before the Vote**.
2. As the student, preview the trailer and chair the September, October and December 2007 meetings. The app records one rate and loan forecast per meeting. The October ballot includes the response to revised employment data.
3. Reload after a vote to verify recovery. Compare your target rate with the historical Fed series. The printer and saver examples are classroom models. Practice from October stays in memory and never replaces the first run.
4. Check the professor roster, then pause the assignment. Confirm that further writes fail and another class has no access. Pausing keeps existing results.

## Verification

Run `npm run test:episode` for all 64 rate paths and the frame message tests. Run `npm run build` and `npm test` before release. Legacy world and session sources and tests remain for migration work. They are no longer routed by the application. Phaser is a development dependency for those files. Older UI tests that assert retired routes need revision. This pilot has one episode and records decisions without assigning grades.
