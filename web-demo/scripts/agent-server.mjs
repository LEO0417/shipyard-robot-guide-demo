import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { mkdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const allowedTypes = [
  'start',
  'pause',
  'resume',
  'skip',
  'speedUp',
  'slowDown',
  'returnOverview',
  'jumpToScene',
  'explainMore',
  'question',
  'unknown'
];
const allowedScenes = ['login', 'overview', 'flythrough', 'dashboard', 'workshop', 'logistics', 'assembly', 'camera', 'investment', 'qa'];
const maxTtsChars = 1200;
const localTtsTimeoutMs = 45000;
const aliyunTtsEndpoint = 'https://dashscope.aliyuncs.com/api/v1/services/audio/tts/SpeechSynthesizer';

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
    // The demo can still run with the rule agent when .env is absent.
  }
}

function writeJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS'
  });
  response.end(`${JSON.stringify(payload)}\n`);
}

function writeAudio(response, statusCode, payload) {
  response.writeHead(statusCode, {
    'Content-Type': payload.contentType,
    'Content-Length': String(payload.buffer.length),
    'X-TTS-Provider': payload.provider,
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS'
  });
  response.end(payload.buffer);
}

function readBody(request) {
  return new Promise((resolvePromise, reject) => {
    let body = '';
    request.setEncoding('utf8');
    request.on('data', (chunk) => {
      body += chunk;
      if (body.length > 64_000) {
        reject(new Error('Request body too large'));
        request.destroy();
      }
    });
    request.on('end', () => resolvePromise(body));
    request.on('error', reject);
  });
}

function buildPrompt(input, state) {
  return `你是船厂数字指挥中心机器人讲解员。你需要同时完成三件事：回答访客、决定是否切换展示页面、保证动作安全。

任务：把访客中文指令转换为一个安全 JSON。不要解释，不要输出 Markdown，只输出 JSON 对象。

允许的 type:
${allowedTypes.join(', ')}

允许的 sceneId:
${allowedScenes.join(', ')}

返回格式:
{"type":"jumpToScene","normalizedText":"介绍生产效率","confidence":0.92,"response":"已切换到动态经营数据讲解。","answerText":"目前生产效率为 92.4%，较上一周期提升 3.1%。这说明当前产线节拍稳定，仍有余量承接新批次任务。","speakText":"目前生产效率为 92.4%，较上一周期提升 3.1%。这说明当前产线节拍稳定，仍有余量承接新批次任务。","sceneId":"dashboard"}

安全要求:
- 如果用户要求操作系统、真实设备、删除数据、退出应用、关闭网络、关闭代理工具，必须返回 unknown。
- 没有明确场景时，不要编造 sceneId。
- returnOverview 必须使用 sceneId: "overview"。
- jumpToScene 必须使用允许列表中的 sceneId。
- response 用简短中文，适合显示在演示控制台里。
- answerText 是机器人讲解员面向访客的完整回答，适合直接显示。
- speakText 是要语音播报的内容，通常与 answerText 相同，控制在 200 字以内。

当前状态:
${JSON.stringify(state)}

访客指令:
${input}`;
}

function extractModelText(payload) {
  return payload?.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('').trim() ?? '';
}

function parseJsonText(text) {
  const cleaned = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start === -1 || end === -1 || end <= start) throw new Error('No JSON object found');
    return JSON.parse(cleaned.slice(start, end + 1));
  }
}

function normalizeIntent(candidate, input) {
  if (!candidate || typeof candidate !== 'object' || !allowedTypes.includes(candidate.type)) {
    return {
      type: 'unknown',
      normalizedText: input.trim(),
      confidence: 0.2,
      response: '模型返回结果不在安全白名单内，已拒绝执行。'
    };
  }

  const intent = {
    type: candidate.type,
    normalizedText: typeof candidate.normalizedText === 'string' ? candidate.normalizedText : input.trim(),
    confidence: typeof candidate.confidence === 'number' ? Math.min(Math.max(candidate.confidence, 0), 1) : 0.65,
    response: typeof candidate.response === 'string' ? candidate.response : '已收到模型解析结果。',
    answerText: typeof candidate.answerText === 'string' ? candidate.answerText : undefined,
    speakText: typeof candidate.speakText === 'string' ? candidate.speakText : undefined
  };

  if (candidate.type === 'returnOverview') {
    return { ...intent, sceneId: 'overview' };
  }

  if (candidate.sceneId !== undefined) {
    if (!allowedScenes.includes(candidate.sceneId)) {
      return {
        type: 'unknown',
        normalizedText: intent.normalizedText,
        confidence: 0.2,
        response: '模型返回了未知场景，已拒绝执行。'
      };
    }
    return { ...intent, sceneId: candidate.sceneId };
  }

  if (candidate.type === 'jumpToScene') {
    return {
      type: 'unknown',
      normalizedText: intent.normalizedText,
      confidence: 0.2,
      response: '模型未给出可跳转场景，已拒绝执行。'
    };
  }

  return intent;
}

function run(command, args) {
  return new Promise((resolvePromise, reject) => {
    execFile(command, args, { cwd: projectRoot }, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(stderr || error.message));
        return;
      }
      resolvePromise(stdout);
    });
  });
}

function clampSpeed(value) {
  const numberValue = Number(value);
  if (!Number.isFinite(numberValue)) return Number(process.env.LOCAL_TTS_SPEED || 1);
  return Math.min(Math.max(numberValue, 0.5), 2);
}

function clampNumber(value, fallback, minimum, maximum) {
  const numberValue = Number(value);
  if (!Number.isFinite(numberValue)) return fallback;
  return Math.min(Math.max(numberValue, minimum), maximum);
}

function normalizeTtsProvider(value) {
  const provider = (value || '').trim().toLowerCase();
  if (['aliyun', 'ali', 'dashscope'].includes(provider)) return 'aliyun';
  if (['mlx-audio', 'mlx', 'qwen'].includes(provider)) return 'mlx-audio';
  if (['macos', 'say'].includes(provider)) return 'macos';
  return '';
}

function getDashScopeApiKey() {
  const apiKey = process.env.DASHSCOPE_API_KEY || process.env.ALIYUN_DASHSCOPE_API_KEY || process.env.ALIYUN_API_KEY || '';
  if (/^your_.*api_key_here$/i.test(apiKey.trim())) return '';
  return apiKey;
}

function getTtsProvider(bodyProvider) {
  return (
    normalizeTtsProvider(bodyProvider) ||
    normalizeTtsProvider(process.env.LOCAL_TTS_PROVIDER) ||
    'mlx-audio'
  );
}

function getAliyunLanguageHints() {
  return (process.env.ALIYUN_TTS_LANGUAGE_HINT || 'zh')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
    .slice(0, 1);
}

function normalizeTtsRequest(body) {
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) throw new Error('缺少要合成的文本。');
  const bodyProvider = normalizeTtsProvider(typeof body.provider === 'string' ? body.provider : '');
  const envProvider = normalizeTtsProvider(process.env.LOCAL_TTS_PROVIDER);
  const provider = getTtsProvider(bodyProvider);
  const defaultVoice = provider === 'aliyun' ? process.env.ALIYUN_TTS_VOICE || 'longxiaoxia_v3' : process.env.LOCAL_TTS_VOICE || 'Vivian';

  return {
    provider,
    allowFallback: !bodyProvider && !envProvider,
    text: text.slice(0, maxTtsChars),
    voice: typeof body.voice === 'string' && body.voice.trim() ? body.voice.trim() : defaultVoice,
    language:
      typeof body.language === 'string' && body.language.trim()
        ? body.language.trim()
        : process.env.LOCAL_TTS_LANGUAGE || 'Chinese',
    speed: clampSpeed(body.speed)
  };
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

async function synthesizeWithMlxAudio(requestBody) {
  const endpoint = process.env.LOCAL_TTS_ENDPOINT || 'http://127.0.0.1:8001/v1/audio/speech';
  const model = process.env.LOCAL_TTS_MODEL || 'mlx-community/Qwen3-TTS-12Hz-0.6B-CustomVoice-6bit';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Number(process.env.LOCAL_TTS_TIMEOUT_MS || localTtsTimeoutMs));
  const payload = {
    model,
    input: requestBody.text,
    voice: requestBody.voice,
    speed: requestBody.speed,
    lang_code: requestBody.language,
    response_format: 'wav'
  };

  let ttsResponse;
  try {
    ttsResponse = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
  } finally {
    clearTimeout(timeout);
  }

  if (!ttsResponse.ok) {
    const errorText = await ttsResponse.text();
    throw new Error(`MLX-Audio request failed: ${ttsResponse.status} ${errorText}`);
  }

  const buffer = Buffer.from(await ttsResponse.arrayBuffer());
  if (!buffer.length) throw new Error('MLX-Audio returned empty audio.');

  return {
    buffer,
    contentType: ttsResponse.headers.get('content-type') || 'audio/wav',
    provider: 'mlx-audio'
  };
}

function getAudioContentType(format, fallback) {
  if (fallback) return fallback;
  if (format === 'mp3') return 'audio/mpeg';
  if (format === 'wav') return 'audio/wav';
  if (format === 'opus') return 'audio/ogg';
  if (format === 'pcm') return 'application/octet-stream';
  return 'audio/mpeg';
}

async function synthesizeWithAliyun(requestBody) {
  const apiKey = getDashScopeApiKey();
  if (!apiKey) throw new Error('Aliyun TTS requires DASHSCOPE_API_KEY.');

  const format = (process.env.ALIYUN_TTS_FORMAT || 'mp3').trim().toLowerCase();
  const endpoint = process.env.ALIYUN_TTS_ENDPOINT || aliyunTtsEndpoint;
  const timeoutMs = Math.round(clampNumber(process.env.ALIYUN_TTS_TIMEOUT_MS, 90000, 5000, 300000));
  const input = {
    text: requestBody.text,
    voice: requestBody.voice,
    format,
    sample_rate: Math.round(clampNumber(process.env.ALIYUN_TTS_SAMPLE_RATE, 24000, 8000, 48000)),
    rate: requestBody.speed,
    pitch: clampNumber(process.env.ALIYUN_TTS_PITCH, 1, 0.5, 2),
    volume: Math.round(clampNumber(process.env.ALIYUN_TTS_VOLUME, 50, 0, 100))
  };
  const languageHints = getAliyunLanguageHints();
  if (languageHints.length) input.language_hints = languageHints;

  const aliyunResponse = await fetchWithTimeout(
    endpoint,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: process.env.ALIYUN_TTS_MODEL || 'cosyvoice-v3-flash',
        input
      })
    },
    timeoutMs
  );

  const responseText = await aliyunResponse.text();
  let payload;
  try {
    payload = responseText ? JSON.parse(responseText) : {};
  } catch {
    throw new Error(`Aliyun TTS returned non-JSON response: HTTP ${aliyunResponse.status}`);
  }

  if (!aliyunResponse.ok) {
    const message = payload.message || payload.code || `HTTP ${aliyunResponse.status}`;
    throw new Error(`Aliyun TTS request failed: ${message}`);
  }

  const audioUrl = payload?.output?.audio?.url;
  const audioData = payload?.output?.audio?.data;

  if (typeof audioUrl === 'string' && audioUrl) {
    const audioResponse = await fetchWithTimeout(audioUrl, {}, timeoutMs);
    if (!audioResponse.ok) throw new Error(`Aliyun audio download failed: HTTP ${audioResponse.status}`);
    return {
      buffer: Buffer.from(await audioResponse.arrayBuffer()),
      contentType: getAudioContentType(format, audioResponse.headers.get('content-type') || ''),
      provider: 'aliyun-cosyvoice'
    };
  }

  if (typeof audioData === 'string' && audioData) {
    return {
      buffer: Buffer.from(audioData, 'base64'),
      contentType: getAudioContentType(format),
      provider: 'aliyun-cosyvoice'
    };
  }

  throw new Error('Aliyun TTS response did not include audio.url or audio.data.');
}

async function synthesizeWithMacSay(requestBody) {
  const tempRoot = resolve(projectRoot, process.env.LOCAL_TTS_TEMP_DIR || join(tmpdir(), 'robot-guide-tts'));
  await mkdir(tempRoot, { recursive: true });

  const fileBase = `tts-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const aiffPath = join(tempRoot, `${fileBase}.aiff`);
  const m4aPath = join(tempRoot, `${fileBase}.m4a`);
  const voice = process.env.LOCAL_TTS_FALLBACK_VOICE || process.env.TTS_VOICE || 'Tingting';
  const baseRate = Number(process.env.TTS_RATE || 185);
  const rate = String(Math.round(baseRate * requestBody.speed));

  try {
    await run('say', ['-v', voice, '-r', rate, '-o', aiffPath, requestBody.text]);
    await run('afconvert', ['-f', 'm4af', '-d', 'aac', aiffPath, m4aPath]);
    const buffer = await readFile(m4aPath);
    return {
      buffer,
      contentType: 'audio/mp4',
      provider: 'macos-say'
    };
  } finally {
    await rm(aiffPath, { force: true });
    await rm(m4aPath, { force: true });
  }
}

async function synthesizeSpeech(body) {
  const requestBody = normalizeTtsRequest(body);

  if (requestBody.provider === 'aliyun') {
    return synthesizeWithAliyun(requestBody);
  }

  if (requestBody.provider === 'macos') {
    return synthesizeWithMacSay(requestBody);
  }

  try {
    return await synthesizeWithMlxAudio(requestBody);
  } catch (mlxError) {
    if (!requestBody.allowFallback) throw mlxError;
    console.warn(`MLX-Audio unavailable, falling back to macOS say: ${mlxError instanceof Error ? mlxError.message : mlxError}`);
    return synthesizeWithMacSay(requestBody);
  }
}

async function parseWithGemini(input, state) {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-3-flash-preview';

  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    return {
      type: 'unknown',
      normalizedText: input.trim(),
      confidence: 0.2,
      response: 'Gemini API Key 尚未配置，已回退到本地规则。'
    };
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const geminiResponse = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey
    },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [{ text: buildPrompt(input, state) }]
        }
      ],
      generationConfig: {
        temperature: 0.2
      }
    })
  });

  if (!geminiResponse.ok) {
    const errorText = await geminiResponse.text();
    throw new Error(`Gemini request failed: ${geminiResponse.status} ${errorText}`);
  }

  const payload = await geminiResponse.json();
  const text = extractModelText(payload);
  return normalizeIntent(parseJsonText(text), input);
}

await loadEnvFile('../.env');
await loadEnvFile('../.env.local');
await loadEnvFile('.env');
await loadEnvFile('.env.local');

const port = Number(process.env.AGENT_SERVER_PORT || 8787);
const server = createServer(async (request, response) => {
  if (request.method === 'OPTIONS') {
    writeJson(response, 204, {});
    return;
  }

  const pathname = new URL(request.url ?? '/', 'http://127.0.0.1').pathname;

  if (request.method !== 'POST' || !['/api/agent/command', '/api/tts/speak'].includes(pathname)) {
    writeJson(response, 404, { error: 'Not found' });
    return;
  }

  try {
    const rawBody = await readBody(request);
    const body = JSON.parse(rawBody || '{}');

    if (pathname === '/api/tts/speak') {
      const audio = await synthesizeSpeech(body);
      writeAudio(response, 200, audio);
      return;
    }

    const input = typeof body.input === 'string' ? body.input : '';
    const state = body.state && typeof body.state === 'object' ? body.state : {};
    const intent = await parseWithGemini(input, state);
    writeJson(response, 200, { intent });
  } catch (error) {
    if (pathname === '/api/tts/speak') {
      writeJson(response, 503, {
        error: error instanceof Error ? error.message : 'TTS service unavailable'
      });
      return;
    }

    writeJson(response, 500, {
      intent: {
        type: 'unknown',
        normalizedText: '',
        confidence: 0.2,
        response: `模型接口暂不可用：${error instanceof Error ? error.message : '未知错误'}`
      }
    });
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Agent server listening on http://127.0.0.1:${port}`);
});
