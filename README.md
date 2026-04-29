# Shipyard Robot Guide Demo

An open-source web demo for a shipyard digital command center robot guide.

The app simulates a reception and narration workflow for a digital twin command center: guided tour steps, scene switching, text and voice commands, safe rule-based agent behavior, and optional local or cloud text-to-speech integration.

## Features

- Single-screen command-center demo built with Vite, React, and TypeScript.
- Guided tour for overview, flythrough, operations dashboard, workshop, logistics, assembly, camera, investment, and Q&A scenes.
- Safe command parser for actions such as start, pause, resume, skip, speed up, slow down, return to overview, and jump to a scene.
- Browser speech synthesis fallback with optional generated narration cache.
- Optional local proxy for Gemini command parsing.
- Optional local MLX-Audio or DashScope/Alibaba Cloud TTS for higher-quality narration.

## What Is Not Included

This repository is a sanitized demo. It does not include private requirement documents, customer material, real shipyard integrations, API keys, generated local model caches, virtual environments, build output, or generated narration audio.

## Quick Start

```bash
cd web-demo
npm install
npm run dev -- --port 5173
```

Open:

```text
http://localhost:5173/
```

Build check:

```bash
npm run build
```

## Optional Agent And TTS

Copy the example environment file:

```bash
cd web-demo
cp .env.example .env
```

Run the local agent/TTS proxy:

```bash
npm run agent:server
```

To use Gemini command parsing, set `GEMINI_API_KEY` in `web-demo/.env` and set `VITE_AGENT_PROVIDER=gemini`.

To use local MLX-Audio TTS:

```bash
npm run tts:mlx:install
npm run tts:mlx:server
```

To generate fixed narration cache files:

```bash
npm run tts:generate
```

Secrets must stay in `.env` or server-side environment variables. Do not prefix secret keys with `VITE_`, because Vite exposes `VITE_*` values to browser code.

## Repository Layout

```text
web-demo/
  src/                 React app, data, rule agent, speech hooks
  scripts/             Optional local agent and TTS helper servers
  public/narration/    Placeholder for generated narration cache
```

## License

MIT
