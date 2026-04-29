import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');

async function loadEnvFile(fileName) {
  try {
    const content = await readFile(join(projectRoot, fileName), 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;

      const separatorIndex = line.indexOf('=');
      if (separatorIndex === -1) continue;

      const key = line.slice(0, separatorIndex).trim();
      let value = line.slice(separatorIndex + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      if (key && process.env[key] === undefined) process.env[key] = value;
    }
  } catch {
    // .env is optional for local experiments.
  }
}

await loadEnvFile('.env');
await loadEnvFile('.env.local');

const port = new URL(process.env.LOCAL_TTS_ENDPOINT || 'http://127.0.0.1:8001/v1/audio/speech').port || '8001';
const localBinary = join(projectRoot, '.venv-tts', 'bin', 'mlx_audio.server');
const command = existsSync(localBinary) ? localBinary : 'mlx_audio.server';
const child = spawn(command, ['--host', '127.0.0.1', '--port', port], {
  cwd: projectRoot,
  env: process.env,
  stdio: 'inherit'
});

child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 0);
});
