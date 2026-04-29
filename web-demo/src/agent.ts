import { scenes } from './data';
import type { AgentProvider, CommandIntent, CommandType, GuideState, SceneId } from './types';

const sceneAliases: Array<{ sceneId: SceneId; keywords: string[] }> = [
  { sceneId: 'overview', keywords: ['总览', '全域', '首页', '返回'] },
  { sceneId: 'flythrough', keywords: ['漫游', '视频', '船坞', '五角星'] },
  { sceneId: 'dashboard', keywords: ['数据', '经济', '生产效率', '生产能力', '人才', '运行'] },
  { sceneId: 'workshop', keywords: ['联合加工', '加工车间', '车间', '模型'] },
  { sceneId: 'logistics', keywords: ['物流', '转运', '分段物流'] },
  { sceneId: 'assembly', keywords: ['搭载', '吊装', '分段搭载'] },
  { sceneId: 'camera', keywords: ['摄像头', '监控', '画面', '放大', '旋转'] },
  { sceneId: 'investment', keywords: ['投资', '企业', '绝缘箱'] },
  { sceneId: 'qa', keywords: ['答疑', '问题', '安全'] }
];

function normalize(input: string) {
  return input.trim().replace(/\s+/g, '').toLowerCase();
}

function includesAny(text: string, words: string[]) {
  return words.some((word) => text.includes(word.toLowerCase()));
}

function findScene(text: string): SceneId | undefined {
  return sceneAliases.find((item) => includesAny(text, item.keywords))?.sceneId;
}

function sceneTitle(sceneId: SceneId) {
  return scenes.find((scene) => scene.id === sceneId)?.title ?? '指定场景';
}

const safeCommandTypes: CommandType[] = [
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

function isCommandType(value: unknown): value is CommandType {
  return typeof value === 'string' && safeCommandTypes.includes(value as CommandType);
}

function isSceneId(value: unknown): value is SceneId {
  return typeof value === 'string' && scenes.some((scene) => scene.id === value);
}

function clampConfidence(value: unknown) {
  if (typeof value !== 'number' || Number.isNaN(value)) return 0.65;
  return Math.min(Math.max(value, 0), 1);
}

function toSafeIntent(payload: unknown, input: string): CommandIntent | null {
  if (!payload || typeof payload !== 'object') return null;

  const candidate = ('intent' in payload ? payload.intent : payload) as Partial<CommandIntent>;
  if (!isCommandType(candidate.type)) return null;

  const sceneId = isSceneId(candidate.sceneId) ? candidate.sceneId : undefined;
  if ((candidate.type === 'jumpToScene' || candidate.type === 'returnOverview') && !sceneId) return null;

  return {
    type: candidate.type,
    normalizedText: typeof candidate.normalizedText === 'string' ? candidate.normalizedText : normalize(input),
    confidence: clampConfidence(candidate.confidence),
    response: typeof candidate.response === 'string' ? candidate.response : '已收到模型返回结果。',
    sceneId,
    answerText: typeof candidate.answerText === 'string' ? candidate.answerText : undefined,
    speakText: typeof candidate.speakText === 'string' ? candidate.speakText : undefined
  };
}

export class RuleAgentProvider implements AgentProvider {
  async parseCommand(input: string, _state: GuideState): Promise<CommandIntent> {
    const normalizedText = normalize(input);

    if (!normalizedText) {
      return {
        type: 'unknown',
        normalizedText,
        confidence: 0,
        response: '没有收到有效指令。可以输入“开始讲解”“进入联合加工车间”或“快一点”。'
      };
    }

    if (includesAny(normalizedText, ['开始', '启动', '开讲', '接待模式'])) {
      return {
        type: 'start',
        normalizedText,
        confidence: 0.96,
        response: '已启动自动讲解流程。'
      };
    }

    if (includesAny(normalizedText, ['暂停', '停一下', '等一下'])) {
      return {
        type: 'pause',
        normalizedText,
        confidence: 0.96,
        response: '已暂停讲解，当前画面保持不变。'
      };
    }

    if (includesAny(normalizedText, ['继续', '恢复', '接着讲'])) {
      return {
        type: 'resume',
        normalizedText,
        confidence: 0.96,
        response: '已继续讲解。'
      };
    }

    if (includesAny(normalizedText, ['跳过', '下一个', '不看这个', '略过'])) {
      return {
        type: 'skip',
        normalizedText,
        confidence: 0.95,
        response: '已跳过当前部分，进入下一段讲解。'
      };
    }

    if (includesAny(normalizedText, ['快一点', '快进', '加速', '讲快点'])) {
      return {
        type: 'speedUp',
        normalizedText,
        confidence: 0.95,
        response: '已提高讲解速度。'
      };
    }

    if (includesAny(normalizedText, ['慢一点', '慢进', '降速', '讲慢点'])) {
      return {
        type: 'slowDown',
        normalizedText,
        confidence: 0.95,
        response: '已降低讲解速度。'
      };
    }

    if (includesAny(normalizedText, ['返回总览', '回到总览', '返回首页', '回首页'])) {
      return {
        type: 'returnOverview',
        normalizedText,
        confidence: 0.95,
        response: '已返回船厂全域总览。',
        sceneId: 'overview'
      };
    }

    if (includesAny(normalizedText, ['详细', '多讲', '展开', '重点讲', '讲一下'])) {
      const sceneId = findScene(normalizedText);
      return {
        type: sceneId ? 'jumpToScene' : 'explainMore',
        normalizedText,
        confidence: 0.86,
        response: sceneId
          ? `已进入${sceneTitle(sceneId)}，并展开重点讲解。`
          : '已切换为重点讲解模式，补充说明当前场景的关键指标和业务意义。',
        sceneId
      };
    }

    const sceneId = findScene(normalizedText);
    if (sceneId) {
      return {
        type: 'jumpToScene',
        normalizedText,
        confidence: 0.9,
        response: `已切换到${sceneTitle(sceneId)}。`,
        sceneId
      };
    }

    if (includesAny(normalizedText, ['怎么样', '为什么', '多少', '客户问', '领导问', '问题'])) {
      return {
        type: 'question',
        normalizedText,
        confidence: 0.72,
        response:
          '这是一个现场答疑问题。系统会先用白名单判断是否需要切换画面；没有明确场景时，智能讲解员只做解释，不执行高风险操作。',
        sceneId: 'qa'
      };
    }

    return {
      type: 'unknown',
      normalizedText,
      confidence: 0.32,
      response:
        '这条指令未进入安全白名单，所以不会直接操作系统。可尝试“进入摄像头”“介绍生产效率”“跳过当前部分”。'
    };
  }
}

export class GeminiAgentProvider implements AgentProvider {
  private endpoint: string;

  private timeoutMs: number;

  constructor(options: { endpoint?: string; timeoutMs?: number } = {}) {
    this.endpoint = options.endpoint ?? import.meta.env.VITE_AGENT_ENDPOINT ?? '/api/agent/command';
    this.timeoutMs = options.timeoutMs ?? 12000;
  }

  async parseCommand(input: string, state: GuideState): Promise<CommandIntent> {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(this.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ input, state }),
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error(`Gemini agent endpoint returned ${response.status}`);
      }

      const payload = await response.json();
      const intent = toSafeIntent(payload, input);
      if (!intent) {
        throw new Error('Gemini agent endpoint returned an unsafe intent');
      }

      return intent;
    } finally {
      window.clearTimeout(timeout);
    }
  }
}

export class GuardedAgentProvider implements AgentProvider {
  private localOnlyTypes = new Set<CommandType>(['start', 'pause', 'resume', 'skip', 'speedUp', 'slowDown', 'returnOverview']);

  constructor(
    private ruleAgent = new RuleAgentProvider(),
    private modelAgent?: AgentProvider
  ) {}

  async parseCommand(input: string, state: GuideState): Promise<CommandIntent> {
    const ruleIntent = await this.ruleAgent.parseCommand(input, state);

    if (!this.modelAgent || (this.localOnlyTypes.has(ruleIntent.type) && ruleIntent.confidence >= 0.82)) {
      return ruleIntent;
    }

    try {
      const modelIntent = await this.modelAgent.parseCommand(input, state);
      if (modelIntent.type === 'unknown' && ruleIntent.confidence > modelIntent.confidence) {
        return {
          ...ruleIntent,
          answerText: modelIntent.answerText,
          speakText: modelIntent.speakText
        };
      }
      return modelIntent;
    } catch {
      return {
        ...ruleIntent,
        response: `${ruleIntent.response}（模型接口暂不可用，已回退到本地规则。）`
      };
    }
  }
}

export function createAgentProvider(): AgentProvider {
  const ruleAgent = new RuleAgentProvider();

  if (import.meta.env.VITE_AGENT_PROVIDER === 'gemini') {
    return new GuardedAgentProvider(ruleAgent, new GeminiAgentProvider());
  }

  return ruleAgent;
}
