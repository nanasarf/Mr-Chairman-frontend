const {mkdir, writeFile} = require('node:fs/promises');
const assert = require('node:assert/strict');

// Scan the actual rendered classroom, including its same-origin episode frame.
// These automated rules do not replace human screen-reader or visual review.
function accessibilityReview() {
  const reports = [];
  const directory = 'acceptance-artifacts';
  async function capture(page, stage, widths = [390, 768, 1440]) {
    await mkdir(directory, {recursive: true});
    for (const width of widths) {
      await page.setViewportSize({width, height: 900});
      await page.evaluate(() => document.fonts.ready);
      for (const frame of page.frames()) {
        await frame.addScriptTag({path: require.resolve('axe-core/axe.min.js')});
      }
      const report = await page.evaluate(async () => {
        const result = await window.axe.run(document, {
          runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']}
        });
        const details = rules => rules.map(({id, impact, help, helpUrl, nodes}) => ({
          id, impact, help, helpUrl,
          nodes: nodes.map(({target, html, failureSummary}) => ({target, html, failureSummary}))
        }));
        return {violations: details(result.violations), incomplete: details(result.incomplete)};
      });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      reports.push({stage, width, overflow, ...report});
      await page.screenshot({path: `${directory}/${stage}-${width}.png`, fullPage: true, animations: 'disabled'});
      await writeFile(`${directory}/accessibility.json`, JSON.stringify(reports, null, 2) + '\n');
      console.log('ACCESSIBILITY ' + JSON.stringify({stage, width, overflow, violations: report.violations}));
    }
    await page.setViewportSize({width: 1440, height: 900});
  }
  function verify() {
    assert.deepEqual(reports.filter(r => r.overflow).map(({stage, width}) => ({stage, width})), [], 'No page overflow');
    assert.deepEqual(reports.filter(r => r.violations.length).map(({stage, width, violations}) => ({
      stage, width, rules: violations.map(v => v.id)
    })), [], 'No detected WCAG A/AA violations in reviewed states');
    console.log('PASS automated accessibility: ' + reports.length + ' rendered state/viewport scans. Incomplete checks remain in the report for human review.');
  }
  return {capture, verify};
}
module.exports = {accessibilityReview};
