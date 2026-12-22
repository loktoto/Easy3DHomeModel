const fs = require('node:fs');
const path = require('node:path');

function safeBlock(value, limit = 7000) {
  return String(value || '未提供').slice(0, limit).replace(/```/g, '` ` `');
}

function safeSpecFile(value) {
  const normalized = String(value || '').split(String.fromCharCode(92)).join('/');
  const marker = 'tests/e2e/';
  const index = normalized.lastIndexOf(marker);
  const relative = index < 0 ? normalized : normalized.slice(index + marker.length);
  if (!/^[a-z0-9_./-]+\.spec\.(?:mjs|cjs|js|ts)$/i.test(relative) || relative.split('/').some((part) => !part || part === '.' || part === '..')) {
    return `${marker}scheduled-unique.spec.mjs`;
  }
  return `${marker}${relative}`;
}

function causeSummary(failure) {
  const text = `${failure.error || ''}\n${failure.stack || ''}`;
  if (/Timeout .*exceeded|Timed out .*waiting|timeout/i.test(text)) {
    return '直接觀察到嘅原因係 Playwright 喺限定時間內未等到預期頁面狀態或控制項。可能係 UI／保存流程回歸，亦可能係 runner 載入延遲；要對照下方錯誤及截圖確認。';
  }
  if (/Expected:|Received:|toBe\(|toEqual\(|toHaveValue\(/i.test(text)) {
    return '直接觀察到嘅原因係實際值或狀態同 E2E 預期唔一致。以下保留咗 assertion 訊息、執行環境及場景輸入；根本成因要再核對 app 狀態更新／持久化邏輯。';
  }
  if (/TypeError|ReferenceError|Uncaught|pageerror/i.test(text)) {
    return '直接觀察到嘅原因係瀏覽器執行期間有 JavaScript exception，或者 E2E runner 出現 runtime error。堆疊可協助分辨係產品程式碼定測試 harness；未經源碼核實前唔會將推測當成已確認根因。';
  }
  return '直接觀察到嘅原因係指定 E2E 步驟未能完成或斷言失敗。現有自動化證據可以確定失敗步驟同瀏覽器結果，但根本成因仍需按堆疊、截圖及 app 源碼進一步核實。';
}

function analysisText(failure) {
  const projects = (failure.projectFailures || []).map((entry) => `${entry.project}（${entry.status}）`).join('、') || '未知';
  const testLocation = `${safeSpecFile(failure.specFile)}${failure.line ? `:${failure.line}` : ''}`;
  const scenario = failure.scenario ? JSON.stringify(failure.scenario) : `run=${failure.scenarioId || 'unknown'}, attempt=${failure.scenarioAttempt || 'unknown'}`;
  return [
    `測試喺以下 project 失敗：${projects}。`,
    `測試位置：\`${testLocation}\`；Playwright case：\`${failure.title}\`。`,
    `場景資料：\`${scenario}\`。`,
    '每五分鐘 core run 跑桌面 Chromium、模擬 iPhone WebKit 同 320px compact Chromium；整點 full run 會跑全套 E2E，使用相同三個 project。若只喺一個 project 失敗，優先比較該 project 專屬嘅 viewport／互動支援；若多個 project 同樣失敗，優先檢查共用 UI 或資料儲存路徑。手機瀏覽器均為模擬，並非實體手機。',
    '自動化只報告可重現證據，唔會將推測描述成已證實根因。',
  ].join('\n');
}

function screenshotSection(failure, urls) {
  const lines = [];
  for (const entry of failure.projectFailures || []) {
    const projectUrls = urls.filter((item) => item.project === entry.project);
    if (!projectUrls.length) continue;
    for (const item of projectUrls) {
      lines.push(`**${entry.project}**\n\n![${entry.project} E2E failure screenshot](${item.url})`);
    }
  }
  return lines.length ? lines.join('\n\n') : '截圖未能發布；請查看本次 Actions run 嘅 Playwright artifact。';
}

function occurrenceSection(failure, urls, runUrl, runId, sha) {
  return [
    '<!-- latest-e2e-occurrence -->',
    '### 最近一次重現',
    `- 時間（UTC）：${new Date().toISOString()}`,
    `- Run：${runUrl}`,
    `- Run ID / attempt：${runId} / ${process.env.GITHUB_RUN_ATTEMPT || '1'}`,
    `- 測試 commit：\`${sha}\``,
    `- 場景：\`${failure.scenario ? JSON.stringify(failure.scenario) : `run=${failure.scenarioId || 'unknown'}`}\``,
    '',
    screenshotSection(failure, urls),
  ].join('\n');
}

function initialBody(failure, urls, runUrl, runId, sha, artifactUrl, owner, repo) {
  const specFile = safeSpecFile(failure.specFile);
  const titleLink = `https://github.com/${owner}/${repo}/blob/${sha}/${specFile}${failure.line ? `#L${failure.line}` : ''}`;
  const projects = (failure.projectFailures || []).map((entry) => `${entry.project}: ${entry.status}`).join('\n') || '未能讀取 browser project';
  const rerunProjects = [...new Set((failure.projectFailures || []).map((entry) => entry.project))]
    .filter((project) => /^[a-z0-9_-]+$/i.test(project))
    .map((project) => `--project=${project}`)
    .join(' ') || '--project=desktop-chromium';
  const compactEnv = rerunProjects.includes('--project=mobile-compact-chromium') ? 'E2E_INCLUDE_COMPACT=1 ' : '';
  const rerunCommand = `${compactEnv}E2E_SCENARIO_ID=${safeBlock(failure.scenarioId || 'run-id', 100)} E2E_SCENARIO_ATTEMPT=${safeBlock(failure.scenarioAttempt || '1', 20)} npx playwright test ${specFile} ${rerunProjects}`;
  return [
    `<!-- easy3d-e2e-fingerprint:${failure.fingerprint} -->`,
    '## 自動化 E2E 發現',
    '',
    `**測試案例：** [${failure.title}](${titleLink})`,
    `**測試檔／行號：** \`${specFile}${failure.line ? `:${failure.line}` : ''}\``,
    `**Git commit：** \`${sha}\``,
    `**GitHub Actions：** ${runUrl}`,
    `**完整報告、trace 及原始截圖 artifact（保留 14 日）：** ${artifactUrl}`,
    `**瀏覽器結果：**\n${projects}`,
    '',
    '### 發生原因（直接觀察到嘅結果）',
    causeSummary(failure),
    '',
    '#### Playwright 錯誤與堆疊',
    '```text',
    safeBlock(failure.error),
    '',
    safeBlock(failure.stack),
    '```',
    '',
    '### 分析',
    analysisText(failure),
    '',
    '### 建議解決方法',
    '1. 先按上面嘅測試行號、錯誤訊息同 screenshot 定位失敗步驟，檢查 `app.js`／相關 UI component 嘅狀態更新、互動或本機保存流程。',
    '2. 對照桌面、模擬手機同 compact project 嘅結果；確認係產品回歸、viewport／裝置差異，定 runner／測試 harness 問題，並喺 Issue 留下已確認嘅根因。',
    '3. 若確認係 app 缺陷，修正產品邏輯並保留／補充最小 regression test；若係測試或 CI 問題，修正測試基建而唔好誤改產品程式碼。',
    `4. 修正後用同一場景重跑失敗測試檔及 project：\`${rerunCommand}\`，再確認相關 project 都通過。`,
    '',
    '**修復狀態：未修復／未核實。** 此 Issue 係自動化發現；除非有人按證據完成源碼分析及回歸驗證，否則唔會聲稱根因或修復已確認。',
    '',
    occurrenceSection(failure, urls, runUrl, runId, sha),
  ].join('\n');
}

async function publishEvidence({ github, owner, repo, context, failures }) {
  const branch = 'qa/scheduled-e2e-evidence';
  const entries = [];
  const urlsByFingerprint = new Map();
  for (const failure of failures) {
    const urls = [];
    for (const entry of failure.projectFailures || []) {
      if (!entry.screenshots?.length) {
        throw new Error(`No PNG screenshot is available for ${failure.title} on ${entry.project}; refusing to create an Issue without the requested screenshot.`);
      }
      for (let index = 0; index < entry.screenshots.length; index += 1) {
        const localPath = path.resolve(entry.screenshots[index]);
        if (!fs.existsSync(localPath)) throw new Error(`Screenshot file does not exist: ${localPath}`);
        const relativePath = `evidence/scheduled-e2e/${context.runId}/${failure.fingerprint}/${entry.project}-${index + 1}.png`;
        const blob = await github.rest.git.createBlob({
          owner,
          repo,
          content: fs.readFileSync(localPath).toString('base64'),
          encoding: 'base64',
        });
        entries.push({ path: relativePath, mode: '100644', type: 'blob', sha: blob.data.sha });
        urls.push({ project: entry.project, relativePath });
      }
    }
    urlsByFingerprint.set(failure.fingerprint, urls);
  }

  if (!entries.length) throw new Error('No failure screenshots were available to publish.');
  let commitSha;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    let parentSha = context.sha;
    let refExists = false;
    try {
      const ref = await github.rest.git.getRef({ owner, repo, ref: `heads/${branch}` });
      parentSha = ref.data.object.sha;
      refExists = true;
    } catch (error) {
      if (error.status !== 404) throw error;
    }
    const baseCommit = await github.rest.git.getCommit({ owner, repo, commit_sha: parentSha });
    const tree = await github.rest.git.createTree({ owner, repo, base_tree: baseCommit.data.tree.sha, tree: entries });
    const commit = await github.rest.git.createCommit({
      owner,
      repo,
      message: `Publish scheduled E2E screenshot evidence for run ${context.runId}`,
      tree: tree.data.sha,
      parents: [parentSha],
    });
    try {
      if (refExists) {
        await github.rest.git.updateRef({ owner, repo, ref: `heads/${branch}`, sha: commit.data.sha, force: false });
      } else {
        await github.rest.git.createRef({ owner, repo, ref: `refs/heads/${branch}`, sha: commit.data.sha });
      }
      commitSha = commit.data.sha;
      break;
    } catch (error) {
      if (![409, 422].includes(error.status) || attempt === 4) throw error;
    }
  }

  const urlsByFingerprintWithPublicUrl = new Map();
  for (const [fingerprint, urls] of urlsByFingerprint.entries()) {
    urlsByFingerprintWithPublicUrl.set(fingerprint, urls.map((item) => ({
      project: item.project,
      url: `https://github.com/${owner}/${repo}/blob/${commitSha}/${item.relativePath}?raw=true`,
    })));
  }
  return { commitSha, urlsByFingerprint: urlsByFingerprintWithPublicUrl };
}

module.exports = async function publishScheduledE2eIssues({ github, context, core }) {
  const owner = context.repo.owner;
  const repo = context.repo.repo;
  const inputPath = path.resolve('scheduled-results/issue-failures.json');
  if (!fs.existsSync(inputPath)) throw new Error(`Failure data is missing: ${inputPath}`);
  const parsed = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
  if (parsed.reportUnavailable) throw new Error('Playwright failed before producing its JSON report; no verified screenshot-backed defect Issue can be created.');
  const failures = (parsed.failures || []).filter((failure) => {
    const supported = failure.projectFailures?.length && failure.projectFailures.every((entry) => entry.screenshots?.length && entry.screenshots.every((file) => fs.existsSync(path.resolve(file))));
    if (!supported) core.warning(`Cannot publish screenshot-backed issue for ${failure.title}: at least one failing project has no screenshot. See the Actions log and artifact.`);
    return supported;
  });
  if (!failures.length) {
    core.info('No screenshot-backed Playwright failures to publish; no Issue was created.');
    return;
  }

  const evidence = await publishEvidence({ github, owner, repo, context, failures });
  const runUrl = `${context.serverUrl}/${owner}/${repo}/actions/runs/${context.runId}`;
  const artifactUrl = `${runUrl}#artifacts`;
  const allIssues = await github.paginate(github.rest.issues.listForRepo, { owner, repo, state: 'all', per_page: 100 });
  const published = [];

  for (const failure of failures) {
    const marker = `<!-- easy3d-e2e-fingerprint:${failure.fingerprint} -->`;
    const urls = evidence.urlsByFingerprint.get(failure.fingerprint) || [];
    const titleText = `${failure.title} — ${(failure.error || 'Playwright failure').split('\n')[0]}`.replace(/\s+/g, ' ').slice(0, 180);
    const title = `[Scheduled E2E] ${titleText}`;
    const body = initialBody(failure, urls, runUrl, context.runId, context.sha, artifactUrl, owner, repo);
    const existing = allIssues.find((issue) => !issue.pull_request && (issue.body || '').includes(marker));

    if (existing) {
      const latestMarker = '<!-- latest-e2e-occurrence -->';
      const latest = occurrenceSection(failure, urls, runUrl, context.runId, context.sha);
      const currentBody = existing.body || '';
      const markerIndex = currentBody.indexOf(latestMarker);
      const updatedBody = markerIndex >= 0
        ? `${currentBody.slice(0, markerIndex)}${latest}`
        : `${currentBody}\n\n${latest}`;
      if (existing.state === 'closed') {
        await github.rest.issues.update({ owner, repo, issue_number: existing.number, state: 'open', body: updatedBody });
      } else {
        await github.rest.issues.update({ owner, repo, issue_number: existing.number, body: updatedBody });
      }
      published.push({ number: existing.number, url: existing.html_url, action: existing.state === 'closed' ? 'reopened' : 'updated' });
    } else {
      const created = await github.rest.issues.create({ owner, repo, title, body });
      published.push({ number: created.data.number, url: created.data.html_url, action: 'created' });
    }
  }

  core.notice(`Published ${published.length} failure Issue(s); screenshot evidence commit ${evidence.commitSha}.`);
  await core.summary
    .addHeading('Scheduled E2E failure Issues')
    .addTable([
      [{ data: 'Issue', header: true }, { data: 'Action', header: true }],
      ...published.map((item) => [`[#${item.number}](${item.url})`, item.action]),
    ])
    .addLink('Immutable screenshot evidence commit', `${context.serverUrl}/${owner}/${repo}/commit/${evidence.commitSha}`)
    .write();
};
