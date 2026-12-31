// Real browser + JWT + PostgreSQL acceptance. Run only in the disposable CI job.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {randomUUID} = require('node:crypto');
const {chromium, expect} = require('@playwright/test');
const review = require('./accessibility.cjs').accessibilityReview();

const api = 'http://127.0.0.1:5070';
const ui = 'http://127.0.0.1:5175';
assert.equal(process.env.CI, 'true', 'This fixture is restricted to CI');
assert.equal(process.env.PGDATABASE, 'chairman_browser');
assert.equal(process.env.PGHOST, '127.0.0.1');
assert.equal(process.env.PGPORT, '5432');

async function request(path, {token, method = 'GET', body, status = 200} = {}) {
  const response = await fetch(api + '/api/v1' + path, {
    method, headers: {'Content-Type': 'application/json', ...(token ? {Authorization: 'Bearer ' + token} : {})},
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  assert.equal(response.status, status, method + ' ' + path);
  const text = await response.text();
  return text ? JSON.parse(text) : undefined;
}

(async () => {
  const nonce = randomUUID();
  const password = 'Ci!' + randomUUID() + '9aA';
  const professor = {email: 'professor-' + nonce + '@acceptance.invalid', password};
  const student = {email: 'student-' + nonce + '@acceptance.invalid', password};
  const outsider = {email: 'outsider-' + nonce + '@acceptance.invalid', password};
  const [prof, pupil] = await Promise.all([professor, student, outsider].map(body =>
    request('/auth/register', {method: 'POST', body, status: 201})));
  // Account elevation is fixture setup in this isolated database, never an app route.
  execFileSync('psql', ['-X', '-v', 'ON_ERROR_STOP=1', '-v', 'professor_id=' + prof.id], {
    input: `INSERT INTO identity.user_roles ("UserId", "RoleId")
      SELECT u."Id", r."Id" FROM identity.users u CROSS JOIN identity.roles r
      WHERE u."Id" = :'professor_id'::uuid AND r."Name" = 'Instructor'
      ON CONFLICT DO NOTHING;
      DELETE FROM identity.user_roles ur USING identity.roles r
      WHERE ur."UserId" = :'professor_id'::uuid AND ur."RoleId" = r."Id" AND r."Name" = 'Student';`,
    stdio: ['pipe', 'pipe', 'pipe']
  });
  const login = async body => (await request('/auth/login', {method: 'POST', body})).accessToken;
  const [teacherToken, studentToken, outsiderToken] = await Promise.all([professor, student, outsider].map(login));
  await request('/chairman/profile', {token: studentToken, method: 'PUT', body: {displayName: 'CI Student'}});
  const course = await request('/courses', {token: teacherToken, method: 'POST', body: {code: 'CI', name: 'Acceptance economics'}, status: 201});
  const room = await request('/courses/' + course.id + '/classrooms', {token: teacherToken, method: 'POST', body: {name: 'Disposable classroom'}, status: 201});
  await request('/classrooms/' + room.id + '/enrollments', {token: teacherToken, method: 'POST', body: {userId: pupil.id}, status: 204});
  const root = '/chairman/2007/' + room.id;
  const mine = () => request(root + '/mine', {token: studentToken});
  await request(root + '/mine', {token: outsiderToken, status: 404});
  await request(root + '/results', {token: studentToken, status: 403});

  const browser = await chromium.launch();
  const errors = [];
  const pages = [];
  try {
    const teacherContext = await browser.newContext({reducedMotion: 'reduce'});
    const studentContext = await browser.newContext({reducedMotion: 'reduce'});
    const teacher = await teacherContext.newPage(), learner = await studentContext.newPage();
    pages.push(teacher, learner);
    for (const page of [teacher, learner]) page.on('pageerror', error => errors.push(error.message));
    async function signIn(page, account, route) {
      await page.goto(ui + '/auth');
      if (account === professor) await review.capture(page, 'sign-in');
      await page.getByLabel('Email address', {exact: true}).fill(account.email);
      await page.getByLabel('Password', {exact: true}).fill(account.password);
      await page.getByRole('button', {name: 'Sign in', exact: true}).click();
      await expect(page).not.toHaveURL(/\/auth/);
      await page.goto(ui + route);
    }
    const classroom = '?room=' + room.id + '&scenario=2007';
    await signIn(teacher, professor, '/instructor' + classroom);
    const teacherFrame = teacher.frameLocator('iframe[title="The Financial Crisis"]');
    await expect(teacherFrame.locator('#launch')).toHaveText('Assign simulation');
    await teacherFrame.locator('#launch').click();
    const assignment = teacher.getByRole('dialog', {name: 'Assign simulation', exact: true});
    await expect(assignment).toBeVisible();
    await assignment.getByRole('combobox', {name: /^Start/}).selectOption('8');
    await assignment.getByRole('combobox', {name: /^End/}).selectOption('9');
    await assignment.getByRole('combobox', {name: /^Rate decisions/}).selectOption('31');
    await review.capture(teacher, 'assignment');
    await assignment.getByRole('button', {name: 'Assign simulation', exact: true}).click();
    await expect(assignment).not.toBeVisible();
    assert.equal((await mine()).enabled, true);

    await signIn(learner, student, '/student' + classroom);
    const frame = learner.frameLocator('iframe[title="The Financial Crisis"]');
    await expect(learner.getByText('0 / 2 votes saved', {exact: true})).toBeVisible();
    await review.capture(learner, 'student-trailer');
    await frame.locator('#launch').click();
    await frame.getByRole('button', {name: 'Enter the meeting', exact: true}).click();
    await review.capture(learner, 'student-ballot');
    async function vote() {
      await frame.locator('[data-group="0"] button').filter({hasText: 'Hold'}).click();
      await frame.locator('[data-group="1"]').getByRole('button', {name: 'Rise', exact: true}).click();
      const saved = learner.waitForResponse(r => r.url().endsWith(root + '/votes') && r.request().method() === 'POST');
      await frame.locator('#cast').click();
      assert.equal((await saved).status(), 200, 'UI vote must be acknowledged by API');
    }
    await vote();
    await expect(learner.getByText('1 / 2 votes saved', {exact: true})).toBeVisible();
    await review.capture(learner, 'student-consequences');
    const savedFirst = (await mine()).votes;
    assert.equal(savedFirst.length, 1);
    await learner.reload();
    await expect(learner.getByText('1 / 2 votes saved', {exact: true})).toBeVisible();
    assert.deepEqual((await mine()).votes, savedFirst);

    await teacher.goto(ui + '/instructor/assignments?room=' + room.id);
    async function manage(button, dialogName) {
      await teacher.getByRole('button', {name: button, exact: true}).click();
      const dialog = teacher.getByRole('dialog', {name: dialogName, exact: true});
      await dialog.getByRole('button', {name: dialogName, exact: true}).click();
      await expect(dialog).not.toBeVisible();
    }
    await manage('Pause', 'Pause assignment');
    await learner.reload();
    await expect(learner.getByText('Paused', {exact: true})).toBeVisible();
    const state = await mine();
    await request(root + '/votes', {token: studentToken, method: 'POST', status: 403,
      body: {meeting: 2, move: 0, forecast: 2, concern: null, rules: state.rules, liveBp: 0, macroShock: null}});
    assert.deepEqual((await mine()).votes, savedFirst);
    await manage('Resume', 'Resume assignment');
    await learner.reload();
    await expect(learner.getByText('1 / 2 votes saved', {exact: true})).toBeVisible();
    await frame.locator('#launch').click();
    await frame.getByRole('button', {name: /^Next meeting/}).click();
    await vote();
    await expect(learner.getByText('Submitted', {exact: true})).toBeVisible();
    await frame.getByRole('button', {name: 'Reveal history', exact: true}).click();
    const completed = await mine();
    assert.equal(completed.votes.length, 2);
    assert.equal(completed.score, 2);

    await teacher.reload();
    await teacher.getByRole('combobox', {name: /^Review participant outcomes/}).selectOption(pupil.id);
    await expect(teacher.getByRole('region', {name: 'Individual participant consequences'})).toContainText('Forecast score 2 / 2');
    await review.capture(teacher, 'professor-analytics');
    const results = await request(root + '/results', {token: teacherToken});
    assert.equal(results.scores[pupil.id], 2);
    await manage('Mark as finished', 'Mark as finished');
    await learner.reload();
    await expect(learner.getByText('Submitted', {exact: true})).toBeVisible();
    const closed = await mine();
    assert.equal(closed.finished, true);
    assert.equal(closed.score, 2);
    assert.deepEqual(closed.votes, completed.votes);
    await request(root + '/votes', {token: studentToken, method: 'POST', status: 403,
      body: {meeting: 2, move: 0, forecast: 2, concern: null, rules: closed.rules, liveBp: 0, macroShock: null}});
    assert.deepEqual(errors, [], 'No browser runtime errors');
    review.verify();
    console.log('PASS real classroom lifecycle: JWT sign-in, assignment, two votes, reload recovery, pause/resume, completed score, participant analytics, finish, and access isolation.');
  } catch (error) {
    for (const [index, page] of pages.entries()) {
      console.error('Browser ' + index + ' visible state: ' + (await page.locator('body').innerText()).slice(0, 4500));
      for (const frame of page.frames().slice(1)) {
        console.error('Episode visible state: ' + (await frame.locator('body').innerText()).slice(0, 2500));
      }
    }
    throw error;
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode = 1;});
