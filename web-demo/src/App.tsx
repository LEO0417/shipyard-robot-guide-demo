import {
  Bot,
  Camera,
  LayoutDashboard,
  MapPinned,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Send,
  SkipForward,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
  Warehouse
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createAgentProvider } from './agent';
import { getScene, tourSteps } from './data';
import { getScreenProfile, type ScreenProfile } from './screenProfiles';
import type { CommandIntent, HistoryItem, Scene, SceneId, TourStep } from './types';
import { useNarratorVoice } from './useNarratorVoice';
import { useSpeechRecognition } from './useSpeechRecognition';

const speedOptions = [0.5, 1, 1.5, 2];

function getStepStatus(index: number, currentStepIndex: number) {
  if (index < currentStepIndex) return { label: '已讲解', className: 'done' };
  if (index === currentStepIndex) return { label: '当前', className: 'active' };
  return { label: '待执行', className: 'queued' };
}

function findStepIndexByScene(sceneId: SceneId) {
  const stepIndex = tourSteps.findIndex((step) => step.sceneId === sceneId);
  return stepIndex === -1 ? 0 : stepIndex;
}

function clampSpeed(speed: number) {
  if (speed < speedOptions[0]) return speedOptions[0];
  if (speed > speedOptions[speedOptions.length - 1]) return speedOptions[speedOptions.length - 1];
  return speed;
}

function ProgressRail({
  currentStepIndex,
  onSelectStep
}: {
  currentStepIndex: number;
  onSelectStep: (index: number) => void;
}) {
  return (
    <aside className="left-panel" aria-label="讲解流程">
      <div className="panel-heading">
        <div>
          <span className="panel-kicker">运行路线</span>
          <strong>接待任务编排</strong>
        </div>
        <strong>{currentStepIndex + 1}/{tourSteps.length}</strong>
      </div>

      <div className="step-list">
        {tourSteps.map((step, index) => {
          const status = getStepStatus(index, currentStepIndex);
          return (
            <button
              type="button"
              className={`step-item ${status.className}`}
              key={step.id}
              onClick={() => onSelectStep(index)}
            >
              <span className="step-index">{String(index + 1).padStart(2, '0')}</span>
              <span className="step-copy">
                <span>{step.phase}</span>
                <strong>{step.title}</strong>
              </span>
              <span className={`step-status ${status.className}`}>{status.label}</span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}

function MetricGrid({ metrics }: { metrics: Scene['metrics'] }) {
  return (
    <div className="metric-grid">
      {metrics.map((metric) => (
        <div className={`metric-card ${metric.tone}`} key={metric.label}>
          <span>{metric.label}</span>
          <strong>{metric.value}</strong>
          <small>{metric.trend}</small>
        </div>
      ))}
    </div>
  );
}

function ReadinessCanvas({ profile }: { profile: ScreenProfile }) {
  return (
    <div className="readiness-canvas">
      {profile.focus.map((item, index) => (
        <div className="readiness-step" key={item}>
          <span className="pulse-dot" />
          <div>
            <strong>{item}</strong>
            <small>{index === 0 ? '演示账号已授权' : index === 1 ? '场景资源已加载' : index === 2 ? '本地语音链路正常' : '标准接待路线'}</small>
          </div>
          <em>正常</em>
        </div>
      ))}
    </div>
  );
}

function BusinessCanvas({ profile }: { profile: ScreenProfile }) {
  return (
    <div className="business-canvas">
      <div className="business-hero">
        <span>{profile.primaryLabel}</span>
        <strong>{profile.primaryValue}</strong>
        <small>{profile.primaryHint}</small>
      </div>
      <div className="business-bars">
        {profile.lanes.map((lane) => (
          <div className="business-row" key={lane.label}>
            <span>{lane.label}</span>
            <div className="ops-progress">
              <i className={lane.tone} style={{ width: `${lane.progress}%` }} />
            </div>
            <strong>{lane.value}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function CameraCanvas({ profile }: { profile: ScreenProfile }) {
  return (
    <div className="monitor-canvas">
      {profile.focus.map((label, index) => (
        <div className={`monitor-tile monitor-${index + 1}`} key={label}>
          <div>
            <Camera size={16} />
            <strong>{label}</strong>
          </div>
          <span>{index === 0 ? 'LIVE' : index === 1 ? '待切换' : index === 2 ? '在线' : '巡航'}</span>
        </div>
      ))}
      <div className="monitor-focus">
        <strong>{profile.primaryValue}</strong>
        <small>{profile.primaryHint}</small>
      </div>
    </div>
  );
}

function PolicyCanvas({ profile }: { profile: ScreenProfile }) {
  return (
    <div className="policy-canvas">
      <div className="policy-core">
        <span>{profile.primaryLabel}</span>
        <strong>{profile.primaryValue}</strong>
        <small>{profile.primaryHint}</small>
      </div>
      <div className="policy-list">
        {profile.focus.map((item) => (
          <div className="policy-item" key={item}>
            <span />
            <strong>{item}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function SiteCanvas({
  scene,
  profile,
  onJump
}: {
  scene: Scene;
  profile: ScreenProfile;
  onJump: (sceneId: SceneId) => void;
}) {
  return (
    <div className="site-canvas">
      <div className="site-route route-main" />
      <div className="site-route route-secondary" />
      <div className="site-zone zone-dock">
        <strong>一号船坞</strong>
        <small>建造 / 总装</small>
      </div>
      <div className="site-zone zone-workshop">
        <strong>联合加工</strong>
        <small>切割 / 焊接</small>
      </div>
      <div className="site-zone zone-logistics">
        <strong>物流廊道</strong>
        <small>分段转运</small>
      </div>
      <div className="site-primary">
        <span>{profile.primaryLabel}</span>
        <strong>{profile.primaryValue}</strong>
        <small>{profile.primaryHint}</small>
      </div>
      {scene.hotspots.map((hotspot) => (
        <button
          type="button"
          className={`screen-node node-${hotspot.status}`}
          style={{ left: `${hotspot.x}%`, top: `${hotspot.y}%` }}
          key={hotspot.label}
          onClick={() => hotspot.target && onJump(hotspot.target)}
          disabled={!hotspot.target}
          title={hotspot.target ? `进入${hotspot.label}` : hotspot.label}
        >
          <span />
          <strong>{hotspot.label}</strong>
          <small>{hotspot.status}</small>
        </button>
      ))}
    </div>
  );
}

function ScreenCanvas({
  scene,
  profile,
  onJump
}: {
  scene: Scene;
  profile: ScreenProfile;
  onJump: (sceneId: SceneId) => void;
}) {
  if (scene.id === 'login') return <ReadinessCanvas profile={profile} />;
  if (scene.id === 'dashboard') return <BusinessCanvas profile={profile} />;
  if (scene.id === 'camera') return <CameraCanvas profile={profile} />;
  if (scene.id === 'qa') return <PolicyCanvas profile={profile} />;
  return <SiteCanvas scene={scene} profile={profile} onJump={onJump} />;
}

function OperationsScreen({ scene, onJump }: { scene: Scene; onJump: (sceneId: SceneId) => void }) {
  const profile = getScreenProfile(scene.id);

  return (
    <div className={`ops-screen ops-${scene.id}`}>
      <div className="ops-topline">
        <div>
          <span>{profile.mode}</span>
          <strong>{profile.headline}</strong>
        </div>
        <em>{profile.status}</em>
      </div>

      <div className="ops-body">
        <div className="ops-canvas">
          <ScreenCanvas scene={scene} profile={profile} onJump={onJump} />
        </div>

        <div className="ops-side">
          <div className="ops-summary">
            <span>{profile.primaryLabel}</span>
            <strong>{profile.primaryValue}</strong>
            <small>{profile.primaryHint}</small>
          </div>
          <div className="ops-events">
            {profile.events.map((event) => (
              <div className={`ops-event ${event.tone}`} key={`${event.time}-${event.title}`}>
                <span>{event.time}</span>
                <strong>{event.title}</strong>
                <small>{event.detail}</small>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="ops-lanes">
        {profile.lanes.map((lane) => (
          <div className="ops-lane" key={lane.label}>
            <div>
              <span>{lane.label}</span>
              <strong>{lane.value}</strong>
            </div>
            <div className="ops-progress">
              <i className={lane.tone} style={{ width: `${lane.progress}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function LoginVisual() {
  return (
    <div className="login-visual" aria-hidden="true">
      {['账号权限', '数字孪生连接', '话筒链路', '讲解脚本'].map((item, index) => (
        <div className="check-row" key={item}>
          <span className="pulse-dot" />
          <strong>{item}</strong>
          <small>{index === 3 ? 'Demo' : '正常'}</small>
        </div>
      ))}
    </div>
  );
}

function DashboardVisual({ scene }: { scene: Scene }) {
  return (
    <div className="dashboard-visual" aria-hidden="true">
      <div className="bar-panel">
        {scene.metrics.map((metric, index) => (
          <div className="bar-row" key={metric.label}>
            <span>{metric.label}</span>
            <div className="bar-track">
              <i style={{ width: `${72 + index * 8}%` }} />
            </div>
            <strong>{metric.value}</strong>
          </div>
        ))}
      </div>
      <div className="dial-panel">
        <div className="dial">
          <span>92.4%</span>
        </div>
        <small>生产效率</small>
      </div>
    </div>
  );
}

function CameraVisual() {
  return (
    <div className="camera-visual" aria-hidden="true">
      {['船坞北侧', '总装平台', '车间入口', '物流主线'].map((label, index) => (
        <div className={`camera-tile tile-${index + 1}`} key={label}>
          <Camera size={18} />
          <span>{label}</span>
        </div>
      ))}
      <div className="camera-focus" />
    </div>
  );
}

function FacilityMap({ scene }: { scene: Scene }) {
  return (
    <svg className="facility-svg" viewBox="0 0 900 520" role="img" aria-label={`${scene.title}模拟画面`}>
      <defs>
        <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
          <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#e5e7eb" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="900" height="520" rx="16" fill="#f8fafc" stroke="#e5e7eb" />
      <rect width="900" height="520" rx="16" fill="url(#grid)" />
      <path d="M70 398 C180 330 255 390 356 324 C462 254 570 295 812 198" fill="none" stroke="#2563eb" strokeWidth="16" strokeLinecap="round" opacity="0.18" />
      <path d="M88 410 C200 344 263 397 367 337 C478 272 585 306 825 212" fill="none" stroke="#2563eb" strokeWidth="4" strokeDasharray="14 14" strokeLinecap="round" />
      <rect x="90" y="255" width="180" height="88" rx="8" fill="#ffffff" stroke="#cbd5e1" />
      <rect x="120" y="282" width="122" height="36" rx="18" fill="#eff6ff" stroke="#93c5fd" />
      <rect x="350" y="160" width="190" height="132" rx="8" fill="#ffffff" stroke="#cbd5e1" />
      <path d="M370 280 L530 168" stroke="#94a3b8" strokeWidth="3" opacity="0.8" />
      <rect x="592" y="292" width="180" height="90" rx="8" fill="#ffffff" stroke="#cbd5e1" />
      <rect x="620" y="318" width="124" height="38" rx="6" fill="#fff7ed" stroke="#fed7aa" />
      <path d="M675 155 h110 l45 80 h-110 z" fill="#ffffff" stroke="#cbd5e1" />
      <path d="M693 172 h74 l26 46 h-74 z" fill="#f1f5f9" stroke="#cbd5e1" />
      <circle cx="458" cy="226" r="66" fill="none" stroke="#10b981" strokeWidth="2" strokeDasharray="8 10" />
      <path d="M135 180 l46 -46 h92 l42 46 -42 48 h-92 z" fill="#fffbeb" stroke="#f59e0b" />
      <text x="156" y="192" fill="#111827" fontSize="22" fontWeight="700">总控大厅</text>
      <text x="105" y="244" fill="#475569" fontSize="18">一号船坞</text>
      <text x="378" y="145" fill="#475569" fontSize="18">联合加工车间</text>
      <text x="615" y="410" fill="#475569" fontSize="18">物流 / 搭载区</text>
      <text x="680" y="145" fill="#475569" fontSize="18">摄像头矩阵</text>
    </svg>
  );
}

function SceneVisual({ scene, onJump }: { scene: Scene; onJump: (sceneId: SceneId) => void }) {
  return (
    <section className={`scene-visual scene-${scene.id}`} aria-label={scene.title}>
      <OperationsScreen scene={scene} onJump={onJump} />
    </section>
  );
}

function CommandPanel({
  currentStep,
  scene,
  history,
  lastIntent,
  onSpeakNarration,
  narrator
}: {
  currentStep: TourStep;
  scene: Scene;
  history: HistoryItem[];
  lastIntent?: CommandIntent;
  onSpeakNarration: () => void;
  narrator: ReturnType<typeof useNarratorVoice>;
}) {
  const liveHistory = history.slice(-24).reverse();

  return (
    <aside className="right-panel" aria-label="实时交互流">
      <div className="panel-heading">
        <div>
          <span className="panel-kicker">实时交互</span>
          <strong>最新内容在上</strong>
        </div>
        <strong>{lastIntent ? `${Math.round(lastIntent.confidence * 100)}%` : '待命'}</strong>
      </div>

      <div className="voice-card">
        <div>
          <span>{narrator.isSpeaking ? `正在播报 · ${narrator.sourceLabel}` : narrator.isEnabled ? '播报待命' : '语音讲解已关闭'}</span>
          <small>{narrator.statusText}</small>
        </div>
        <button type="button" onClick={onSpeakNarration} title="播报当前讲解" aria-label="播报当前讲解">
          <Volume2 size={18} />
        </button>
        <button type="button" onClick={narrator.toggleEnabled} title="开启或关闭语音讲解" aria-label="开启或关闭语音讲解">
          {narrator.isEnabled ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
      </div>

      <div className="current-broadcast">
        <span>{scene.eyebrow}</span>
        <strong>{currentStep.title}</strong>
        <p>{currentStep.narration}</p>
        <small>{scene.detail}</small>
      </div>

      <div className="history-list live-feed" aria-label="实时交互记录">
        {liveHistory.map((item, index) => (
          <div className={`history-item actor-${item.actor} ${index === 0 ? 'latest' : ''}`} key={item.id}>
            <span>{index === 0 ? `最新 · ${item.actor}` : item.actor}</span>
            <p>{item.text}</p>
          </div>
        ))}
      </div>

      <div className="module-status-grid compact">
        <div className="module-status ready">
          <span>模型</span>
          <strong>Gemini</strong>
        </div>
        <div className="module-status demo">
          <span>数据</span>
          <strong>运营沙盒</strong>
        </div>
      </div>
    </aside>
  );
}

function ControlBar({
  isPlaying,
  speed,
  commandText,
  setCommandText,
  onStart,
  onPause,
  onSkip,
  onRestart,
  onSelectSpeed,
  onReturnOverview,
  onJumpWorkshop,
  onJumpCamera,
  onSpeak,
  onStopVoice,
  onSubmitCommand,
  onQuickCommand,
  speech
}: {
  isPlaying: boolean;
  speed: number;
  commandText: string;
  setCommandText: (value: string) => void;
  onStart: () => void;
  onPause: () => void;
  onSkip: () => void;
  onRestart: () => void;
  onSelectSpeed: (speed: number) => void;
  onReturnOverview: () => void;
  onJumpWorkshop: () => void;
  onJumpCamera: () => void;
  onSpeak: () => void;
  onStopVoice: () => void;
  onSubmitCommand: (event: FormEvent<HTMLFormElement>) => void;
  onQuickCommand: (command: string) => void;
  speech: ReturnType<typeof useSpeechRecognition>;
}) {
  const quickCommands = ['介绍生产效率', '进入联合加工车间', '看看摄像头', '详细讲一下'];

  return (
    <section className="control-bar" aria-label="讲解控制">
      <div className="control-row">
        <button type="button" className="primary-action" onClick={isPlaying ? onPause : onStart}>
          {isPlaying ? <Pause size={18} /> : <Play size={18} />}
          <span>{isPlaying ? '暂停讲解' : '开始全程'}</span>
        </button>
        <button type="button" onClick={onSkip}>
          <SkipForward size={18} />
          <span>下一段</span>
        </button>
        <button type="button" onClick={onRestart}>
          <RotateCcw size={18} />
          <span>从头播放</span>
        </button>
        <div className="speed-control" aria-label="讲解速度">
          <SlidersHorizontal size={17} />
          {speedOptions.map((option) => (
            <button
              type="button"
              className={speed === option ? 'active' : ''}
              key={option}
              onClick={() => onSelectSpeed(option)}
            >
              {option.toFixed(1)}x
            </button>
          ))}
        </div>
        <div className="scene-jumps" aria-label="场景切换">
          <button type="button" onClick={onReturnOverview}>
            <MapPinned size={17} />
            <span>总览</span>
          </button>
          <button type="button" onClick={onJumpWorkshop}>
            <Warehouse size={17} />
            <span>车间</span>
          </button>
          <button type="button" onClick={onJumpCamera}>
            <Camera size={17} />
            <span>监控</span>
          </button>
        </div>
        <button type="button" onClick={onSpeak}>
          <Volume2 size={18} />
          <span>重播当前</span>
        </button>
        <button type="button" onClick={onStopVoice}>
          <Square size={16} />
          <span>停止</span>
        </button>
      </div>

      <form className="interrupt-row" onSubmit={onSubmitCommand}>
        <label htmlFor="interrupt-command">中途插入</label>
        <input
          id="interrupt-command"
          value={commandText}
          onChange={(event) => setCommandText(event.target.value)}
          placeholder="输入现场指令，例如：介绍生产效率、进入车间、看看摄像头"
        />
        <button type="submit" title="发送中途指令" aria-label="发送中途指令">
          <Send size={18} />
        </button>
        <button
          type="button"
          className={speech.isListening ? 'listening' : ''}
          onClick={speech.isListening ? speech.stopListening : speech.startListening}
          title="语音输入"
          aria-label="语音输入"
        >
          <Mic size={18} />
        </button>
        <div className="quick-chips">
          {quickCommands.map((command) => (
            <button type="button" key={command} onClick={() => onQuickCommand(command)}>
              {command}
            </button>
          ))}
        </div>
        <small>{speech.interimText || speech.error || '自动讲解中也可以插话，系统会中断当前播报并执行新指令。'}</small>
      </form>
    </section>
  );
}

export default function App() {
  const agent = useMemo(() => createAgentProvider(), []);
  const nextHistoryId = useRef(1);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [activeSceneId, setActiveSceneId] = useState<SceneId>(tourSteps[0].sceneId);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [commandText, setCommandText] = useState('');
  const [lastIntent, setLastIntent] = useState<CommandIntent | undefined>();
  const [history, setHistory] = useState<HistoryItem[]>([
    {
      id: 0,
      actor: '系统',
      text: '智能讲解员已进入接待值守。'
    }
  ]);

  const currentStep = tourSteps[currentStepIndex];
  const scene = getScene(activeSceneId);
  const narrator = useNarratorVoice(speed);
  const playbackRunRef = useRef(0);
  const speakStepRef = useRef(narrator.speakStep);

  useEffect(() => {
    speakStepRef.current = narrator.speakStep;
  }, [narrator.speakStep]);

  const addHistory = useCallback((actor: HistoryItem['actor'], text: string) => {
    setHistory((items) => [
      ...items,
      {
        id: nextHistoryId.current++,
        actor,
        text
      }
    ]);
  }, []);

  const goToStep = useCallback(
    (index: number, keepPlaying = isPlaying, announce = true) => {
      const boundedIndex = Math.min(Math.max(index, 0), tourSteps.length - 1);
      setCurrentStepIndex(boundedIndex);
      setActiveSceneId(tourSteps[boundedIndex].sceneId);
      setIsPlaying(keepPlaying);
      if (announce) addHistory('讲解员', tourSteps[boundedIndex].narration);
    },
    [addHistory, isPlaying]
  );

  const goToScene = useCallback(
    (sceneId: SceneId, keepPlaying = isPlaying, announce = true) => {
      const stepIndex = findStepIndexByScene(sceneId);
      setCurrentStepIndex(stepIndex);
      setActiveSceneId(sceneId);
      setIsPlaying(keepPlaying);
      if (announce) addHistory('讲解员', tourSteps[stepIndex].narration);
    },
    [addHistory, isPlaying]
  );

  const stopPlayback = useCallback(() => {
    playbackRunRef.current += 1;
    setIsPlaying(false);
    narrator.cancel();
  }, [narrator]);

  const startPlayback = useCallback(
    async (startIndex = currentStepIndex) => {
      const boundedStartIndex = Math.min(Math.max(startIndex, 0), tourSteps.length - 1);
      const runId = playbackRunRef.current + 1;
      playbackRunRef.current = runId;
      narrator.cancel();
      setIsPlaying(true);

      for (let index = boundedStartIndex; index < tourSteps.length; index += 1) {
        if (playbackRunRef.current !== runId) return;

        const step = tourSteps[index];
        setCurrentStepIndex(index);
        setActiveSceneId(step.sceneId);
        addHistory('讲解员', step.narration);

        const played = await speakStepRef.current(step, { force: true });
        if (playbackRunRef.current !== runId) return;

        if (!played) {
          setIsPlaying(false);
          addHistory('系统', '当前讲解音频没有成功播放，已暂停自动讲解。');
          return;
        }
      }

      if (playbackRunRef.current === runId) {
        setIsPlaying(false);
        addHistory('系统', '标准讲解流程已完整播放，进入可答疑状态。');
      }
    },
    [addHistory, currentStepIndex, narrator]
  );

  const jumpToStep = useCallback(
    (index: number, keepPlaying = isPlaying) => {
      const boundedIndex = Math.min(Math.max(index, 0), tourSteps.length - 1);
      if (keepPlaying) {
        void startPlayback(boundedIndex);
        return;
      }
      stopPlayback();
      goToStep(boundedIndex, false);
    },
    [goToStep, isPlaying, startPlayback, stopPlayback]
  );

  const executeIntent = useCallback(
    (intent: CommandIntent) => {
      setLastIntent(intent);
      const spokenAnswer = intent.speakText || intent.answerText;
      const shouldUseDynamicAnswer = Boolean(spokenAnswer);

      switch (intent.type) {
        case 'start':
          void startPlayback(currentStepIndex === tourSteps.length - 1 ? 0 : currentStepIndex);
          break;
        case 'pause':
          stopPlayback();
          break;
        case 'resume':
          void startPlayback(currentStepIndex);
          break;
        case 'skip':
          void startPlayback(Math.min(currentStepIndex + 1, tourSteps.length - 1));
          break;
        case 'speedUp':
          setSpeed((value) => clampSpeed(value + 0.5));
          break;
        case 'slowDown':
          setSpeed((value) => clampSpeed(value - 0.5));
          break;
        case 'returnOverview':
          stopPlayback();
          if (!shouldUseDynamicAnswer && isPlaying) {
            void startPlayback(findStepIndexByScene('overview'));
          } else {
            goToScene('overview', false, !shouldUseDynamicAnswer);
          }
          break;
        case 'jumpToScene':
          if (intent.sceneId) {
            stopPlayback();
            if (!shouldUseDynamicAnswer && isPlaying) {
              void startPlayback(findStepIndexByScene(intent.sceneId));
            } else {
              goToScene(intent.sceneId, false, !shouldUseDynamicAnswer);
            }
          }
          break;
        case 'explainMore':
          if (!shouldUseDynamicAnswer) {
            stopPlayback();
            addHistory('讲解员', currentStep.detailNarration);
            void narrator.speakStep(currentStep, { variant: 'detail', force: true });
          }
          break;
        case 'question':
          if (intent.sceneId) {
            stopPlayback();
            goToScene(intent.sceneId, false, !shouldUseDynamicAnswer);
          }
          break;
        case 'unknown':
          break;
      }

      if (spokenAnswer) {
        stopPlayback();
        addHistory('讲解员', spokenAnswer);
        void narrator.speak(spokenAnswer, true);
        if (intent.response && intent.response !== spokenAnswer) addHistory('系统', intent.response);
      } else {
        addHistory('系统', intent.response);
      }
    },
    [
      addHistory,
      currentStep.detailNarration,
      currentStep.narration,
      currentStepIndex,
      goToScene,
      goToStep,
      isPlaying,
      narrator.cancel,
      narrator.speak,
      narrator.speakStep,
      startPlayback,
      stopPlayback
    ]
  );

  const runCommand = useCallback(
    async (rawCommand: string) => {
      const command = rawCommand.trim();
      if (!command) return;

      addHistory('访客', command);
      const intent = await agent.parseCommand(command, {
        currentStepIndex,
        activeSceneId,
        isPlaying,
        speed
      });
      executeIntent(intent);
    },
    [activeSceneId, addHistory, agent, currentStepIndex, executeIntent, isPlaying, speed]
  );

  const speech = useSpeechRecognition((text) => {
    void runCommand(text);
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runCommand(commandText);
    setCommandText('');
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand-block">
          <span className="brand-icon">
            <Bot size={24} />
          </span>
          <div>
            <span>示范船舶集团</span>
            <h1>智能运营中心 · 机器人讲解员</h1>
          </div>
        </div>
        <div className="top-actions">
          <span className={`run-state ${isPlaying ? 'running' : ''}`}>{isPlaying ? '自动讲解中' : '对话待命'}</span>
          <span className="system-chip ready">Gemini</span>
          <span className="system-chip ready">Qwen 本地 TTS</span>
          <span className="system-chip demo">运营沙盒数据</span>
          <span>{scene.title}</span>
        </div>
      </header>

      <ControlBar
        isPlaying={isPlaying}
        speed={speed}
        commandText={commandText}
        setCommandText={setCommandText}
        onStart={() => void startPlayback(currentStepIndex === tourSteps.length - 1 ? 0 : currentStepIndex)}
        onPause={stopPlayback}
        onSkip={() => jumpToStep(Math.min(currentStepIndex + 1, tourSteps.length - 1), isPlaying)}
        onRestart={() => void startPlayback(0)}
        onSelectSpeed={setSpeed}
        onReturnOverview={() => jumpToStep(findStepIndexByScene('overview'), isPlaying)}
        onJumpWorkshop={() => jumpToStep(findStepIndexByScene('workshop'), isPlaying)}
        onJumpCamera={() => jumpToStep(findStepIndexByScene('camera'), isPlaying)}
        onSpeak={() =>
          isPlaying
            ? void startPlayback(currentStepIndex)
            : void narrator.speakStep(currentStep, { force: true, includeDetail: true })
        }
        onStopVoice={stopPlayback}
        onSubmitCommand={handleSubmit}
        onQuickCommand={(command) => void runCommand(command)}
        speech={speech}
      />

      <ProgressRail currentStepIndex={currentStepIndex} onSelectStep={(index) => jumpToStep(index, false)} />

      <section className="main-stage">
        <div className="stage-header">
          <div>
            <span className="panel-kicker">{scene.eyebrow}</span>
            <h2>{scene.title}</h2>
            <p>{scene.description}</p>
          </div>
          <div className="stage-status-card">
            <span>当前数据层</span>
            <strong>示范运营沙盒</strong>
            <small>外部生产系统待接入</small>
          </div>
          <div className="stage-tools">
            <button type="button" onClick={() => jumpToStep(findStepIndexByScene('dashboard'), isPlaying)}>
              <LayoutDashboard size={17} />
              <span>数据</span>
            </button>
            <button type="button" onClick={() => jumpToStep(findStepIndexByScene('overview'), isPlaying)}>
              <MapPinned size={17} />
              <span>总览</span>
            </button>
            <button type="button" onClick={() => jumpToStep(findStepIndexByScene('camera'), isPlaying)}>
              <Camera size={17} />
              <span>监控</span>
            </button>
          </div>
        </div>

        <SceneVisual scene={scene} onJump={(sceneId) => goToScene(sceneId, true)} />
        <MetricGrid metrics={scene.metrics} />
      </section>

      <CommandPanel
        currentStep={currentStep}
        scene={scene}
        history={history}
        lastIntent={lastIntent}
        onSpeakNarration={() => void narrator.speakStep(currentStep, { force: true, includeDetail: true })}
        narrator={narrator}
      />

    </main>
  );
}
