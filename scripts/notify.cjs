#!/usr/bin/env node
/**
 * Mattermost 알림 발송.
 *
 * 팀원마다 알림 형식이 달라지면 채널이 지저분해지므로, 이 스크립트 하나로 통일한다.
 * 웹훅 URL 은 저장소 루트 .env 의 MM_WEBHOOK_URL 에서 읽는다. 코드에 넣지 않는다.
 *
 *   node scripts/notify.cjs mr \
 *     --title "✨ feat: 이메일 인증 요청 API 구현 (S15P31A104-15)" \
 *     --author "김태정" \
 *     --reviewers "윤다인, 채원찬" \
 *     --url "https://lab.ssafy.com/.../merge_requests/5"
 *
 *   node scripts/notify.cjs jira \
 *     --key "S15P31A104-15" \
 *     --title "이메일 인증 요청 API 구현" \
 *     --assignee "채원찬"
 *
 * 옵션
 *   --dry-run   보낼 내용만 출력하고 실제로 보내지 않는다
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const JIRA_BROWSE = 'https://ssafy.atlassian.net/browse/';

function loadEnv() {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return {};
  const env = {};
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m) continue;
    env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
  }
  return env;
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) continue;
    const key = argv[i].slice(2);
    if (key === 'dry-run') { args.dryRun = true; continue; }
    args[key] = argv[i + 1] ?? '';
    i++;
  }
  return args;
}

function buildMessage(kind, a) {
  if (kind === 'mr') {
    if (!a.title || !a.author) {
      throw new Error('mr 알림에는 --title 과 --author 가 필요합니다');
    }
    const lines = [
      '#### :git: MR 올라왔습니다',
      `**${a.title}**`,
      `작성 ${a.author}`,
    ];
    if (a.reviewers && a.reviewers.trim()) lines.push(`리뷰어 ${a.reviewers}`);
    if (a.url) lines.push(a.url);
    return lines.join('\n');
  }

  if (kind === 'jira') {
    if (!a.key || !a.title) {
      throw new Error('jira 알림에는 --key 와 --title 이 필요합니다');
    }
    const url = a.url || JIRA_BROWSE + a.key;
    const lines = [
      '#### :white_check_mark: 일감 완료',
      `**${a.key}** ${a.title}`,
    ];
    if (a.assignee) lines.push(`담당 ${a.assignee}`);
    lines.push(url);
    return lines.join('\n');
  }

  throw new Error(`알 수 없는 종류: ${kind} (mr 또는 jira)`);
}

async function main() {
  const [kind, ...rest] = process.argv.slice(2);
  if (!kind) {
    console.error('사용법: node scripts/notify.cjs <mr|jira> [옵션]');
    process.exit(1);
  }

  const args = parseArgs(rest);
  const text = buildMessage(kind, args);

  if (args.dryRun) {
    console.log('[dry-run] 보낼 내용:\n' + text);
    return;
  }

  const url = process.env.MM_WEBHOOK_URL || loadEnv().MM_WEBHOOK_URL;
  if (!url) {
    console.error('MM_WEBHOOK_URL 이 없습니다. .env.example 을 복사해 .env 에 채우세요.');
    process.exit(1);
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });

  if (!res.ok) {
    console.error(`알림 실패 HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
    process.exit(1);
  }
  console.log('알림 전송 완료');
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
