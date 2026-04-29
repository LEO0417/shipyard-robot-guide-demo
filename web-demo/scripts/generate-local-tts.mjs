import { execFile } from 'node:child_process';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import ts from 'typescript';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const dataPath = join(projectRoot, 'src', 'data.ts');
const outDir = join(projectRoot, 'public', 'narration');
const defaultAliyunEndpoint = 'https://dashscope.aliyuncs.com/api/v1/services/audio/tts/SpeechSynthesizer';

async function loadEnvFile(filePath) {
  try {
    const content = await readFile(filePath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim().replace(/^export\s+/, '');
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
    // Optional env files are expected during first-run setup.
  }
}

async function loadEnvFiles() {
  await loadEnvFile(resolve(projectRoot, '..', '.env'));
  await loadEnvFile(resolve(projectRoot, '..', '.env.local'));
  await loadEnvFile(join(projectRoot, '.env'));
  await loadEnvFile(join(projectRoot, '.env.local'));
}

function run(command, args) {
  return new Promise((resolvePromise, reject) => {
    execFile(command, args, { cwd: projectRoot }, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`${command} failed: ${stderr || error.message}`));
        return;
      }
      resolvePromise(stdout);
    });
  });
}

function sleep(ms) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

function parseNumber(value, fallback, minimum, maximum) {
  const numberValue = Number(value);
  if (!Number.isFinite(numberValue)) return fallback;
  return Math.min(Math.max(numberValue, minimum), maximum);
}

function parseInteger(value, fallback, validValues) {
  const numberValue = Number(value);
  if (!Number.isInteger(numberValue)) return fallback;
  if (validValues && !validValues.includes(numberValue)) return fallback;
  return numberValue;
}

function normalizeProvider(value) {
  const provider = (value || 'mlx-audio').trim().toLowerCase();
  if (['mlx-audio', 'mlx', 'qwen'].includes(provider)) return 'mlx-audio';
  if (['aliyun', 'ali', 'dashscope'].includes(provider)) return 'aliyun';
  if (['macos', 'say', 'local'].includes(provider)) return 'macos';
  throw new Error(`Unsupported CACHE_TTS_PROVIDER: ${value}`);
}

function normalizeFormat(value) {
  const format = (value || 'mp3').trim().toLowerCase();
  if (['mp3', 'wav', 'opus', 'pcm'].includes(format)) return format;
  throw new Error(`Unsupported ALIYUN_TTS_FORMAT: ${value}`);
}

function getDashScopeApiKey() {
  const apiKey = process.env.DASHSCOPE_API_KEY || process.env.ALIYUN_DASHSCOPE_API_KEY || process.env.ALIYUN_API_KEY || '';
  if (/^your_.*api_key_here$/i.test(apiKey.trim())) return '';
  return apiKey;
}

function getLanguageHints() {
  return (process.env.ALIYUN_TTS_LANGUAGE_HINT || 'zh')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
    .slice(0, 1);
}

function getConfig() {
  const provider = normalizeProvider(process.env.CACHE_TTS_PROVIDER);

  if (provider === 'macos') {
    return {
      provider,
      voice: process.env.TTS_VOICE || 'Tingting',
      rate: process.env.TTS_RATE || '185',
      format: 'm4a'
    };
  }

  if (provider === 'mlx-audio') {
    return {
      provider,
      endpoint: process.env.CACHE_TTS_ENDPOINT || process.env.LOCAL_TTS_ENDPOINT || 'http://127.0.0.1:8001/v1/audio/speech',
      model: process.env.CACHE_TTS_MODEL || process.env.LOCAL_TTS_MODEL || 'mlx-community/Qwen3-TTS-12Hz-0.6B-CustomVoice-6bit',
      voice: process.env.CACHE_TTS_VOICE || process.env.LOCAL_TTS_VOICE || 'Vivian',
      language: process.env.CACHE_TTS_LANGUAGE || process.env.LOCAL_TTS_LANGUAGE || 'Chinese',
      format: normalizeFormat(process.env.CACHE_TTS_FORMAT || 'wav'),
      rate: parseNumber(process.env.CACHE_TTS_SPEED || process.env.LOCAL_TTS_SPEED, 1, 0.5, 2),
      timeoutMs: Math.round(parseNumber(process.env.CACHE_TTS_TIMEOUT_MS || process.env.LOCAL_TTS_TIMEOUT_MS, 90000, 5000, 300000))
    };
  }

  const apiKey = getDashScopeApiKey();
  if (!apiKey) {
    throw new Error(
      'Missing DASHSCOPE_API_KEY. Cached narration is configured for Aliyun TTS; add it to ../.env or web-demo/.env, then run npm run tts:generate again.'
    );
  }

  return {
    provider,
    apiKey,
    endpoint: process.env.ALIYUN_TTS_ENDPOINT || defaultAliyunEndpoint,
    model: process.env.ALIYUN_TTS_MODEL || 'cosyvoice-v3-flash',
    voice: process.env.ALIYUN_TTS_VOICE || 'longxiaoxia_v3',
    format: normalizeFormat(process.env.ALIYUN_TTS_FORMAT),
    sampleRate: parseInteger(process.env.ALIYUN_TTS_SAMPLE_RATE, 24000, [8000, 16000, 22050, 24000, 44100, 48000]),
    rate: parseNumber(process.env.ALIYUN_TTS_RATE ?? process.env.ALIYUN_TTS_SPEECH_RATE, 1, 0.5, 2),
    pitch: parseNumber(process.env.ALIYUN_TTS_PITCH, 1, 0.5, 2),
    volume: Math.round(parseNumber(process.env.ALIYUN_TTS_VOLUME, 50, 0, 100)),
    languageHints: getLanguageHints(),
    timeoutMs: Math.round(parseNumber(process.env.ALIYUN_TTS_TIMEOUT_MS, 90000, 5000, 300000))
  };
}

async function loadTourSteps() {
  const source = await readFile(dataPath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      importsNotUsedAsValues: ts.ImportsNotUsedAsValues.Remove
    }
  });

  const sandbox = {
    exports: {},
    require: () => ({})
  };

  vm.runInNewContext(transpiled.outputText, sandbox, { filename: dataPath });
  return sandbox.exports.tourSteps;
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

async function withRetry(label, operation, attempts = 2) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt < attempts) {
        console.warn(`${label} failed on attempt ${attempt}; retrying...`);
        await sleep(1200 * attempt);
      }
    }
  }
  throw lastError;
}

async function synthesizeWithMacos(config, text, outputBase) {
  const tempAiff = join(outDir, `${outputBase}.aiff`);
  const outputFile = join(outDir, `${outputBase}.${config.format}`);

  await run('say', ['-v', config.voice, '-r', config.rate, '-o', tempAiff, text]);
  await run('afconvert', ['-f', 'm4af', '-d', 'aac', tempAiff, outputFile]);
  await rm(tempAiff, { force: true });

  return `/narration/${outputBase}.${config.format}`;
}

function getAliyunPayload(config, text) {
  const input = {
    text,
    voice: config.voice,
    format: config.format,
    sample_rate: config.sampleRate,
    rate: config.rate,
    pitch: config.pitch,
    volume: config.volume
  };

  if (config.languageHints.length) input.language_hints = config.languageHints;
  if (process.env.ALIYUN_TTS_INSTRUCTION) input.instruction = process.env.ALIYUN_TTS_INSTRUCTION;

  return {
    model: config.model,
    input
  };
}

async function synthesizeWithAliyun(config, text, outputBase) {
  const outputFile = join(outDir, `${outputBase}.${config.format}`);
  const payload = getAliyunPayload(config, text);

  const apiResponse = await fetchWithTimeout(
    config.endpoint,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    },
    config.timeoutMs
  );

  const responseText = await apiResponse.text();
  let responsePayload;
  try {
    responsePayload = responseText ? JSON.parse(responseText) : {};
  } catch {
    throw new Error(`Aliyun TTS returned non-JSON response: HTTP ${apiResponse.status}`);
  }

  if (!apiResponse.ok) {
    const message = responsePayload.message || responsePayload.code || `HTTP ${apiResponse.status}`;
    throw new Error(`Aliyun TTS request failed: ${message}`);
  }

  const audioUrl = responsePayload?.output?.audio?.url;
  const audioData = responsePayload?.output?.audio?.data;

  if (typeof audioUrl === 'string' && audioUrl) {
    const audioResponse = await fetchWithTimeout(audioUrl, {}, config.timeoutMs);
    if (!audioResponse.ok) throw new Error(`Aliyun audio download failed: HTTP ${audioResponse.status}`);
    const buffer = Buffer.from(await audioResponse.arrayBuffer());
    await writeFile(outputFile, buffer);
    return `/narration/${outputBase}.${config.format}`;
  }

  if (typeof audioData === 'string' && audioData) {
    await writeFile(outputFile, Buffer.from(audioData, 'base64'));
    return `/narration/${outputBase}.${config.format}`;
  }

  throw new Error('Aliyun TTS response did not include audio.url or audio.data.');
}

async function synthesizeWithMlxAudio(config, text, outputBase) {
  const outputFile = join(outDir, `${outputBase}.${config.format}`);
  const response = await fetchWithTimeout(
    config.endpoint,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: config.model,
        input: text,
        voice: config.voice,
        speed: config.rate,
        lang_code: config.language,
        response_format: config.format
      })
    },
    config.timeoutMs
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`MLX-Audio TTS request failed: HTTP ${response.status} ${errorText}`);
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  if (!buffer.length) throw new Error('MLX-Audio returned empty audio.');
  await writeFile(outputFile, buffer);
  return `/narration/${outputBase}.${config.format}`;
}

async function synthesize(config, text, outputBase) {
  if (config.provider === 'macos') return synthesizeWithMacos(config, text, outputBase);
  if (config.provider === 'mlx-audio') return withRetry(outputBase, () => synthesizeWithMlxAudio(config, text, outputBase));
  return withRetry(outputBase, () => synthesizeWithAliyun(config, text, outputBase));
}

async function main() {
  await loadEnvFiles();
  await mkdir(outDir, { recursive: true });

  const config = getConfig();
  const tourSteps = await loadTourSteps();
  const items = {};

  console.log(`Generating ${tourSteps.length * 2} cached narration files with ${config.provider} (${config.voice})...`);

  for (const step of tourSteps) {
    const mainPath = await synthesize(config, step.narration, step.id);
    const detailPath = await synthesize(config, step.detailNarration, `${step.id}-detail`);
    items[step.id] = {
      main: mainPath,
      detail: detailPath
    };
    console.log(`Generated ${step.id}`);
  }

  await writeFile(
    join(outDir, 'manifest.json'),
    `${JSON.stringify(
      {
        version: 1,
        generatedAt: new Date().toISOString(),
        provider: config.provider,
        model: config.provider === 'aliyun' || config.provider === 'mlx-audio' ? config.model : undefined,
        voice: config.voice,
        rate: String(config.rate),
        format: config.format,
        items
      },
      null,
      2
    )}\n`
  );
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
