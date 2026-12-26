import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const settingsPath = path.join(os.homedir(), '.gemini', 'antigravity-cli', 'settings.json');
const bridgeOut = path.join(repoRoot, 'data', 'bridges', 'antigravity.json');
const backupPath = `${settingsPath}.pd-backup.json`;

async function atomicWrite(file, content) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, content, 'utf8');
  await fs.rename(tmp, file);
}

async function runBridge() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');

  try {
    const parsed = JSON.parse(raw);
    await atomicWrite(
      bridgeOut,
      JSON.stringify({ updatedAt: new Date().toISOString(), payload: parsed }, null, 2),
    );
  } catch {
    // Pass through silently
  }

  // Chain existing user statusline command if saved in backup
  try {
    const prev = JSON.parse(await fs.readFile(backupPath, 'utf8'));
    if (typeof prev.originalCommand === 'string' && prev.originalCommand.trim()) {
      const child = execFile(
        prev.originalCommand,
        [],
        { shell: true, timeout: 3000, windowsHide: true },
        (_err, stdout) => {
          if (stdout) process.stdout.write(stdout);
        },
      );
      child.stdin?.end(raw);
    }
  } catch {
    // No chained command
  }
}

async function install() {
  let settings = {};
  try {
    settings = JSON.parse(await fs.readFile(settingsPath, 'utf8'));
  } catch {
    settings = {};
  }
  const existing = settings.statusLine?.command || settings.statusline?.command || null;
  const selfCmd = `node "${fileURLToPath(import.meta.url)}"`;
  if (existing && existing !== selfCmd) {
    await atomicWrite(backupPath, JSON.stringify({ originalCommand: existing }, null, 2));
  }
  settings.statusLine = { ...(settings.statusLine || {}), type: 'command', command: selfCmd };
  await atomicWrite(settingsPath, JSON.stringify(settings, null, 2));
  console.log(`[agy-bridge] Installed non-destructively in ${settingsPath}`);
}

async function uninstall() {
  try {
    const settings = JSON.parse(await fs.readFile(settingsPath, 'utf8'));
    let original = null;
    try {
      original = JSON.parse(await fs.readFile(backupPath, 'utf8')).originalCommand ?? null;
    } catch {
      original = null;
    }
    if (original) {
      settings.statusLine = { type: 'command', command: original };
    } else {
      delete settings.statusLine;
    }
    await atomicWrite(settingsPath, JSON.stringify(settings, null, 2));
    console.log('[agy-bridge] Uninstalled and restored previous statusLine.');
  } catch {
    console.log('[agy-bridge] Nothing to uninstall.');
  }
}

const arg = process.argv[2];
if (arg === '--install') {
  await install();
} else if (arg === '--uninstall') {
  await uninstall();
} else {
  await runBridge();
}
