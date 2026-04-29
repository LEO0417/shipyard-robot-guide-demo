export type SceneId =
  | 'login'
  | 'overview'
  | 'flythrough'
  | 'dashboard'
  | 'workshop'
  | 'logistics'
  | 'assembly'
  | 'camera'
  | 'investment'
  | 'qa';

export type GuidePhase = '准备' | '漫游' | '展示' | '场景' | '答疑';

export type CommandType =
  | 'start'
  | 'pause'
  | 'resume'
  | 'skip'
  | 'speedUp'
  | 'slowDown'
  | 'returnOverview'
  | 'jumpToScene'
  | 'explainMore'
  | 'question'
  | 'unknown';

export interface Metric {
  label: string;
  value: string;
  trend: string;
  tone: 'good' | 'warn' | 'info';
}

export interface Hotspot {
  label: string;
  x: number;
  y: number;
  target?: SceneId;
  status: '重点' | '运行' | '待讲' | '监控';
}

export interface Scene {
  id: SceneId;
  title: string;
  eyebrow: string;
  description: string;
  detail: string;
  metrics: Metric[];
  hotspots: Hotspot[];
}

export interface TourStep {
  id: string;
  phase: GuidePhase;
  title: string;
  sceneId: SceneId;
  narration: string;
  detailNarration: string;
  duration: number;
}

export interface GuideState {
  currentStepIndex: number;
  activeSceneId: SceneId;
  isPlaying: boolean;
  speed: number;
}

export interface CommandIntent {
  type: CommandType;
  normalizedText: string;
  confidence: number;
  response: string;
  sceneId?: SceneId;
  answerText?: string;
  speakText?: string;
}

export interface AgentProvider {
  parseCommand(input: string, state: GuideState): Promise<CommandIntent>;
}

export interface HistoryItem {
  id: number;
  actor: '讲解员' | '访客' | '系统';
  text: string;
}
