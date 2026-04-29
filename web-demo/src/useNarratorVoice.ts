import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TourStep } from './types';

type AudioVariant = 'main' | 'detail';

interface NarrationManifest {
  version: number;
  generatedAt: string;
  provider?: string;
  model?: string;
  voice: string;
  rate: string;
  format: string;
  items: Record<string, Partial<Record<AudioVariant, string>>>;
}

function pickChineseVoice(voices: SpeechSynthesisVoice[]) {
  return (
    voices.find((voice) => voice.lang.toLowerCase().startsWith('zh-cn')) ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith('zh')) ??
    voices.find((voice) => /chinese|mandarin|普通话|中文/i.test(voice.name)) ??
    null
  );
}

function clampSpeechRate(speed: number) {
  return Math.min(Math.max(0.78 + speed * 0.18, 0.82), 1.22);
}

function clampAudioRate(speed: number) {
  return Math.min(Math.max(speed, 0.5), 2);
}

function normalizeProviderName(value: string | undefined) {
  const provider = (value || '').trim().toLowerCase();
  if (['aliyun', 'ali', 'dashscope'].includes(provider)) return 'aliyun';
  if (['mlx-audio', 'mlx', 'qwen'].includes(provider)) return 'mlx-audio';
  if (['macos', 'say', 'browser'].includes(provider)) return provider;
  return '';
}

export function useNarratorVoice(speed: number) {
  const [isEnabled, setIsEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [manifest, setManifest] = useState<NarrationManifest | null>(null);
  const [manifestStatus, setManifestStatus] = useState<'loading' | 'ready' | 'missing'>('loading');
  const [sourceLabel, setSourceLabel] = useState('预生成音频优先');
  const [lastError, setLastError] = useState('');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioResolveRef = useRef<((played: boolean) => void) | null>(null);
  const generatedAudioUrlRef = useRef<string | null>(null);
  const runIdRef = useRef(0);

  const speechSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  const audioSupported = typeof window !== 'undefined' && 'Audio' in window;
  const isSupported = speechSupported || audioSupported;
  const voice = useMemo(() => pickChineseVoice(voices), [voices]);
  const requiredTtsProvider = useMemo(() => normalizeProviderName(import.meta.env.VITE_TTS_PROVIDER), []);
  const requiresLockedTts = Boolean(requiredTtsProvider);
  const requiredTtsLabel = requiredTtsProvider === 'mlx-audio' ? 'Qwen本地TTS' : requiredTtsProvider === 'aliyun' ? '阿里云TTS' : '';
  const cachedAudioCount = useMemo(() => {
    if (!manifest) return 0;
    return Object.values(manifest.items).reduce((count, item) => count + Number(Boolean(item.main)) + Number(Boolean(item.detail)), 0);
  }, [manifest]);
  const cachedAudioLabel = useMemo(() => {
    if (manifest?.provider === 'mlx-audio') return 'Qwen本地TTS缓存';
    if (manifest?.provider === 'aliyun') return '阿里云TTS缓存';
    if (manifest?.provider === 'macos') return '本机缓存音频';
    return '旧缓存音频';
  }, [manifest?.provider]);

  useEffect(() => {
    if (!speechSupported) return undefined;

    const loadVoices = () => {
      setVoices(window.speechSynthesis.getVoices());
    };

    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
  }, [speechSupported]);

  useEffect(() => {
    let ignore = false;

    fetch('/narration/manifest.json', { cache: 'no-cache' })
      .then((response) => {
        if (!response.ok) throw new Error('manifest missing');
        return response.json() as Promise<NarrationManifest>;
      })
      .then((data) => {
        if (ignore) return;
        setManifest(data);
        setManifestStatus('ready');
      })
      .catch(() => {
        if (ignore) return;
        setManifestStatus('missing');
      });

    return () => {
      ignore = true;
    };
  }, []);

  const stopCurrentPlayback = useCallback(() => {
    if (audioResolveRef.current) {
      audioResolveRef.current(false);
      audioResolveRef.current = null;
    }

    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }

    if (generatedAudioUrlRef.current) {
      URL.revokeObjectURL(generatedAudioUrlRef.current);
      generatedAudioUrlRef.current = null;
    }

    if (speechSupported) {
      window.speechSynthesis.cancel();
    }
  }, [speechSupported]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = clampAudioRate(speed);
    }
  }, [speed]);

  const cancel = useCallback(() => {
    runIdRef.current += 1;
    stopCurrentPlayback();
    setIsSpeaking(false);
    setSourceLabel('已静音');
  }, [stopCurrentPlayback]);

  const startRun = useCallback(() => {
    runIdRef.current += 1;
    stopCurrentPlayback();
    setLastError('');
    return runIdRef.current;
  }, [stopCurrentPlayback]);

  const playAudioSource = useCallback(
    (path: string | undefined, runId: number, label: string, shouldRevoke = false) =>
      new Promise<boolean>((resolve) => {
        if (!audioSupported || !path) {
          resolve(false);
          return;
        }

        let settled = false;
        const resolvePlayback = (played: boolean) => {
          if (settled) return;
          settled = true;
          if (audioResolveRef.current === resolvePlayback) audioResolveRef.current = null;
          resolve(played);
        };

        const audio = new Audio(path);
        audio.preload = 'auto';
        audio.playbackRate = clampAudioRate(speed);
        audioRef.current = audio;
        audioResolveRef.current = resolvePlayback;

        audio.onplay = () => {
          if (runId !== runIdRef.current) {
            resolvePlayback(false);
            return;
          }
          setIsSpeaking(true);
          setSourceLabel(label);
        };

        audio.onended = () => {
          if (runId !== runIdRef.current) {
            resolvePlayback(false);
            return;
          }
          setIsSpeaking(false);
          audioRef.current = null;
          if (shouldRevoke && generatedAudioUrlRef.current === path) {
            URL.revokeObjectURL(path);
            generatedAudioUrlRef.current = null;
          }
          resolvePlayback(true);
        };

        audio.onerror = () => {
          if (runId !== runIdRef.current) {
            resolvePlayback(false);
            return;
          }
          setIsSpeaking(false);
          audioRef.current = null;
          if (shouldRevoke && generatedAudioUrlRef.current === path) {
            URL.revokeObjectURL(path);
            generatedAudioUrlRef.current = null;
          }
          setLastError('预生成音频不可用，已回退到本机语音。');
          resolvePlayback(false);
        };

        audio.play().catch(() => {
          if (runId !== runIdRef.current) {
            resolvePlayback(false);
            return;
          }
          setIsSpeaking(false);
          audioRef.current = null;
          if (shouldRevoke && generatedAudioUrlRef.current === path) {
            URL.revokeObjectURL(path);
            generatedAudioUrlRef.current = null;
          }
          setLastError('浏览器阻止自动播放，请点击播报按钮。');
          resolvePlayback(false);
        });
      }),
    [audioSupported, speed]
  );

  const playCachedAudio = useCallback(
    (path: string | undefined, runId: number) => {
      if (requiresLockedTts && manifest?.provider !== requiredTtsProvider) {
        setLastError(`${requiredTtsLabel}缓存未生成，已停止播放旧缓存音频。`);
        return Promise.resolve(false);
      }
      return playAudioSource(path, runId, cachedAudioLabel);
    },
    [cachedAudioLabel, manifest?.provider, playAudioSource, requiredTtsLabel, requiredTtsProvider, requiresLockedTts]
  );

  const playLocalTts = useCallback(
    async (text: string, force: boolean, runId: number) => {
      if (!audioSupported || (!isEnabled && !force) || !text.trim()) return false;

      setSourceLabel('本地TTS生成中');
      const response = await fetch('/api/tts/speak', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          text,
          speed,
          provider: requiredTtsProvider || undefined
        })
      });

      if (!response.ok) return false;

      const blob = await response.blob();
      if (!blob.size || runId !== runIdRef.current) return false;

      const objectUrl = URL.createObjectURL(blob);
      generatedAudioUrlRef.current = objectUrl;
      return playAudioSource(objectUrl, runId, response.headers.get('x-tts-provider') || '本地TTS', true);
    },
    [audioSupported, isEnabled, playAudioSource, requiredTtsProvider, speed]
  );

  const speakBrowserText = useCallback(
    (text: string, force = false, existingRunId?: number) => {
      if (!speechSupported || (!isEnabled && !force) || !text.trim()) return false;

      const runId = existingRunId ?? startRun();
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = voice?.lang ?? 'zh-CN';
      utterance.voice = voice;
      utterance.rate = clampSpeechRate(speed);
      utterance.pitch = 1;
      utterance.volume = 1;
      utterance.onstart = () => {
        if (runId !== runIdRef.current) return;
        setIsSpeaking(true);
        setSourceLabel('本机语音');
      };
      utterance.onend = () => {
        if (runId !== runIdRef.current) return;
        setIsSpeaking(false);
      };
      utterance.onerror = () => {
        if (runId !== runIdRef.current) return;
        setIsSpeaking(false);
        setLastError('本机语音播报暂不可用。');
      };
      window.speechSynthesis.speak(utterance);
      return true;
    },
    [isEnabled, speechSupported, speed, startRun, voice]
  );

  const speakText = useCallback(
    async (text: string, force = false, existingRunId?: number) => {
      if (!isSupported || (!isEnabled && !force) || !text.trim()) return false;

      const runId = existingRunId ?? startRun();

      try {
        const played = await playLocalTts(text, force, runId);
        if (played || runId !== runIdRef.current) return played;
        if (requiresLockedTts) {
          setLastError(`${requiredTtsLabel}暂不可用，请确认本地 TTS 服务已启动。`);
          return false;
        }
        setLastError('本地TTS暂不可用，已回退到浏览器语音。');
      } catch {
        if (runId !== runIdRef.current) return false;
        if (requiresLockedTts) {
          setLastError(`${requiredTtsLabel}暂不可用，请确认本地 TTS 服务已启动。`);
          return false;
        }
        setLastError('本地TTS暂不可用，已回退到浏览器语音。');
      }

      return speakBrowserText(text, force, runId);
    },
    [isEnabled, isSupported, playLocalTts, requiredTtsLabel, requiresLockedTts, speakBrowserText, startRun]
  );

  const speakStep = useCallback(
    async (step: TourStep, options: { force?: boolean; includeDetail?: boolean; variant?: AudioVariant } = {}) => {
      const force = options.force ?? false;
      if (!isSupported || (!isEnabled && !force)) return false;

      const runId = startRun();
      const variant = options.variant ?? 'main';
      const cached = manifest?.items[step.id];

      if (cached) {
        if (variant === 'detail') {
          const played = await playCachedAudio(cached.detail, runId);
          if (!played && runId === runIdRef.current) return speakText(step.detailNarration, force, runId);
          return played;
        }

        const playedMain = await playCachedAudio(cached.main, runId);
        if (!playedMain && runId === runIdRef.current) {
          return speakText(options.includeDetail ? `${step.narration} ${step.detailNarration}` : step.narration, force, runId);
        }

        if (options.includeDetail && runId === runIdRef.current) {
          const playedDetail = await playCachedAudio(cached.detail, runId);
          if (!playedDetail && runId === runIdRef.current) return speakText(step.detailNarration, force, runId);
          return playedDetail;
        }
        return playedMain;
      }

      const text =
        variant === 'detail'
          ? step.detailNarration
          : options.includeDetail
            ? `${step.narration} ${step.detailNarration}`
            : step.narration;
      return speakText(text, force, runId);
    },
    [isEnabled, isSupported, manifest, playCachedAudio, speakText, startRun]
  );

  const toggleEnabled = useCallback(() => {
    setIsEnabled((value) => {
      if (value) cancel();
      return !value;
    });
  }, [cancel]);

  const voiceName = voice?.name ?? '浏览器默认中文语音';
  const statusText = useMemo(() => {
    if (!isSupported) return '当前浏览器不支持语音播报';
    if (lastError) return lastError;
    if (requiresLockedTts && manifestStatus === 'ready' && manifest?.provider !== requiredTtsProvider) return `${requiredTtsLabel}缓存未生成 · 当前旧缓存已停用`;
    if (manifestStatus === 'ready') return `${cachedAudioCount} 段${cachedAudioLabel} · ${manifest?.voice ?? voiceName}`;
    if (manifestStatus === 'missing') return `未找到缓存音频 · ${voiceName}`;
    return `正在检查缓存音频 · ${voiceName}`;
  }, [cachedAudioCount, cachedAudioLabel, isSupported, lastError, manifest?.provider, manifest?.voice, manifestStatus, requiredTtsLabel, requiredTtsProvider, requiresLockedTts, voiceName]);

  return {
    isSupported,
    isEnabled,
    isSpeaking,
    isCachedAudioReady: manifestStatus === 'ready',
    sourceLabel,
    voiceName,
    statusText,
    speak: speakText,
    speakStep,
    cancel,
    toggleEnabled
  };
}
