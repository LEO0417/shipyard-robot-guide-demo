# Narration Cache

Generated narration files are intentionally ignored in the open-source repo.

The app works without this cache by falling back to browser speech synthesis. If you need fixed narration audio for a demo, copy `web-demo/.env.example` to `web-demo/.env`, choose a TTS provider, and run:

```bash
npm run tts:generate
```
