import { createHash } from 'node:crypto';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve('scheduled-results');
const reportPath = path.join(root, 'playwright-report.json');
const outputPath = path.join(root, 'issue-failures.json');
const scenarioId = process.env.E2E_SCENARIO_ID || 'unknown';
const scenarioAttempt = process.env.E2E_SCENARIO_ATTEMPT || '1';
mkdirSync(root, { recursive: true });

function saveResult(result) {
  writeFileSync(outputPath, JSON.stringify(result, null, 2));
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `has_failures=${result.failures?.length ? 'true' : 'false'}\n`);
  }
  console.log(`Collected ${result.failures?.length || 0} unique failure(s) for issue publication.`);
  console.log(`Issue data: ${outputPath}`);
}

if (!existsSync(reportPath)) {
  saveResult({ failures: [], reportUnavailable: true });
  console.log('No Playwright JSON report was produced; the Actions artifact will retain the runner logs.');
  process.exit(0);
}

const report = JSON.parse(readFileSync(reportPath, 'utf8'));
const groups = new Map();
const clean = (value) => String(value || '').replace(/\u001b\[[0-9;]*m/g, '').trim();

function walk(suite, parents = []) {
  const suiteTitles = [...parents, ...(suite.title ? [suite.title] : [])];
  for (const spec of suite.specs || []) {
    const fullTitle = [...suiteTitles, spec.title].filter(Boolean).join(' › ');
    for (const test of spec.tests || []) {
      const attempts = test.results || [];
      const result = [...attempts].reverse().find((item) => !['skipped', 'interrupted'].includes(item.status));
      if (!result || ['passed', 'skipped'].includes(result.status)) continue;
      const status = result.status || 'failed';
      const error = clean(result.error?.message || result.errors?.map((item) => item.message).filter(Boolean).join('\n') || `Playwright test ended with status: ${status}`);
      const stack = clean(result.error?.stack || result.errors?.map((item) => item.stack).filter(Boolean).join('\n') || 'No stack trace was included in the JSON report.');
      const stableFirstLine = error.split('\n')[0].replaceAll(scenarioId, '[scenario]').replaceAll(scenarioAttempt, '[attempt]');
      const relevantFrame = stack.split('\n').find((line) => line.includes(spec.file) || line.includes('scheduled-unique.spec.mjs')) || '';
      const fingerprint = createHash('sha256').update(`${fullTitle}\n${stableFirstLine}\n${relevantFrame}`).digest('hex');
      let group = groups.get(fingerprint);
      if (!group) {
        const scenarioAnnotation = (test.annotations || result.annotations || []).find((item) => item.type === 'scenario');
        let scenario = null;
        try { scenario = scenarioAnnotation ? JSON.parse(scenarioAnnotation.description) : null; } catch {}
        group = {
          fingerprint,
          title: fullTitle,
          specFile: spec.file,
          line: spec.line,
          status,
          error,
          stack,
          scenario,
          scenarioId,
          scenarioAttempt,
          projectFailures: [],
        };
        groups.set(fingerprint, group);
      }

      const project = test.projectName || 'unknown-project';
      const screenshots = [];
      for (const attachment of result.attachments || []) {
        if (!attachment.path || !(attachment.contentType || '').startsWith('image/png')) continue;
        const source = path.isAbsolute(attachment.path) ? attachment.path : path.resolve(attachment.path);
        if (!existsSync(source)) continue;
        const destination = path.join(root, 'issue-evidence', fingerprint, `${project.replace(/[^a-z0-9_-]/gi, '-')}-${screenshots.length + 1}.png`);
        mkdirSync(path.dirname(destination), { recursive: true });
        copyFileSync(source, destination);
        screenshots.push(destination);
      }
      group.projectFailures.push({ project, status, error, stack, screenshots });
    }
  }
  for (const child of suite.suites || []) walk(child, suiteTitles);
}

for (const suite of report.suites || []) walk(suite);
saveResult({ scenarioId, scenarioAttempt, failures: [...groups.values()] });
