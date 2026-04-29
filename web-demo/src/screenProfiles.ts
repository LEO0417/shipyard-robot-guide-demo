import type { SceneId } from './types';

export interface ScreenLane {
  label: string;
  value: string;
  progress: number;
  tone: 'good' | 'warn' | 'info';
}

export interface ScreenEvent {
  time: string;
  title: string;
  detail: string;
  tone: 'good' | 'warn' | 'info';
}

export interface ScreenProfile {
  mode: string;
  headline: string;
  subline: string;
  status: string;
  primaryLabel: string;
  primaryValue: string;
  primaryHint: string;
  focus: string[];
  lanes: ScreenLane[];
  events: ScreenEvent[];
}

export const screenProfiles: Record<SceneId, ScreenProfile> = {
  login: {
    mode: '接待启动台',
    headline: '接待任务链路自检',
    subline: '身份、模型、语音、讲解脚本进入值守状态',
    status: '4/4 已就绪',
    primaryLabel: '启动完成度',
    primaryValue: '100%',
    primaryHint: '本场接待权限有效',
    focus: ['身份权限校验', '数字孪生连接', '本地 TTS 服务', '讲解脚本 Demo'],
    lanes: [
      { label: '身份源', value: '演示授权', progress: 100, tone: 'good' },
      { label: '模型代理', value: 'Gemini', progress: 92, tone: 'good' },
      { label: '语音链路', value: 'Qwen 本地', progress: 88, tone: 'info' }
    ],
    events: [
      { time: '09:00', title: '讲解任务创建', detail: '标准接待路线已加载', tone: 'good' },
      { time: '09:01', title: '语音服务检测', detail: '本地缓存和动态合成可用', tone: 'info' },
      { time: '09:02', title: '人工接管预案', detail: '暂停、跳转、重播均可用', tone: 'good' }
    ]
  },
  overview: {
    mode: '基地总览屏',
    headline: '示范基地全域态势',
    subline: '船坞、车间、物流廊道、监控矩阵统一调度',
    status: '态势正常',
    primaryLabel: '重点区域',
    primaryValue: '8 个',
    primaryHint: '支持现场问题跳转',
    focus: ['一号船坞', '联合加工车间', '分段物流廊道', '摄像头矩阵'],
    lanes: [
      { label: '船坞负载', value: '76%', progress: 76, tone: 'info' },
      { label: '车间开动', value: '86%', progress: 86, tone: 'good' },
      { label: '物流通畅', value: '92%', progress: 92, tone: 'good' }
    ],
    events: [
      { time: '09:05', title: '接待动线定位', detail: '当前处于基地总览枢纽', tone: 'info' },
      { time: '09:06', title: '重点区域高亮', detail: '船坞、车间、监控可直接进入', tone: 'good' },
      { time: '09:07', title: '经营数据待讲', detail: '下一段将进入动态指标页', tone: 'warn' }
    ]
  },
  flythrough: {
    mode: '三维漫游屏',
    headline: '标准漫游路线回放',
    subline: '按接待脚本经过船坞、总装平台和安全控制区',
    status: '航线推进中',
    primaryLabel: '航线节点',
    primaryValue: '7 处',
    primaryHint: '关键标识自动触发讲解',
    focus: ['总控大厅', '一号船坞', '总装平台', '试航通道'],
    lanes: [
      { label: '路线完成', value: '42%', progress: 42, tone: 'info' },
      { label: '标识识别', value: '7/7', progress: 100, tone: 'good' },
      { label: '讲解节奏', value: '1.0x', progress: 50, tone: 'info' }
    ],
    events: [
      { time: '09:10', title: '进入漫游线', detail: '镜头沿接待主线推进', tone: 'info' },
      { time: '09:11', title: '船坞标识出现', detail: '触发建造能力说明', tone: 'good' },
      { time: '09:12', title: '安全区提示', detail: '限制非授权操作', tone: 'warn' }
    ]
  },
  dashboard: {
    mode: '经营数据屏',
    headline: '经营运行与生产效率',
    subline: '经济运行、生产能力、效率和人才指标集中展示',
    status: '沙盒数据刷新',
    primaryLabel: '生产效率',
    primaryValue: '92.4%',
    primaryHint: '较上一周期 +3.1%',
    focus: ['经济运行', '生产效率', '产能负载', '人才建设'],
    lanes: [
      { label: '经济运行', value: '+6.8%', progress: 86, tone: 'good' },
      { label: '产能负载', value: '78%', progress: 78, tone: 'info' },
      { label: '人才到岗', value: '94%', progress: 94, tone: 'good' }
    ],
    events: [
      { time: '09:15', title: '效率指标上升', detail: '生产效率较上一周期提升 3.1%', tone: 'good' },
      { time: '09:16', title: '产能仍有余量', detail: '可承接新批次排产', tone: 'info' },
      { time: '09:17', title: '外部接口待接', detail: 'MES/ERP 接入后可实时刷新', tone: 'warn' }
    ]
  },
  workshop: {
    mode: '车间模型屏',
    headline: '联合加工车间运行',
    subline: '数控切割、焊接工位、质量状态与在制分段',
    status: '生产按计划',
    primaryLabel: '设备开动率',
    primaryValue: '86%',
    primaryHint: '在制分段 18 件',
    focus: ['数控切割区', '焊接工位', '分段缓存位', '质量巡检点'],
    lanes: [
      { label: '切割工位', value: '92%', progress: 92, tone: 'good' },
      { label: '焊接工位', value: '84%', progress: 84, tone: 'good' },
      { label: '质量预警', value: '0 条', progress: 100, tone: 'good' }
    ],
    events: [
      { time: '09:20', title: '切割任务推进', detail: '今日批次已完成 11 件', tone: 'good' },
      { time: '09:21', title: '焊接资源稳定', detail: '关键工位无停机', tone: 'info' },
      { time: '09:22', title: '可展开模型指标', detail: '支持现场详细追问', tone: 'good' }
    ]
  },
  logistics: {
    mode: '物流调度屏',
    headline: '分段转运节拍',
    subline: '主线运输、缓冲区、总装入口和异常车辆状态',
    status: '轻微排队',
    primaryLabel: '平均节拍',
    primaryValue: '38 分钟',
    primaryHint: '较计划缩短 5 分钟',
    focus: ['运输主线', '缓冲区 A', '总装入口', '车辆调度'],
    lanes: [
      { label: '转运任务', value: '24 单', progress: 72, tone: 'info' },
      { label: '缓冲区占用', value: '2 单', progress: 58, tone: 'warn' },
      { label: '异常车辆', value: '0 台', progress: 100, tone: 'good' }
    ],
    events: [
      { time: '09:25', title: '主线运输正常', detail: '暂无车辆故障或通道阻塞', tone: 'good' },
      { time: '09:26', title: '缓冲区排队', detail: '2 单等待总装窗口', tone: 'warn' },
      { time: '09:27', title: '节拍改善', detail: '平均转运时间下降 5 分钟', tone: 'good' }
    ]
  },
  assembly: {
    mode: '搭载计划屏',
    headline: '分段搭载与吊装窗口',
    subline: '搭载完成率、吊装资源、计划风险和关键窗口',
    status: '风险低',
    primaryLabel: '搭载完成率',
    primaryValue: '81%',
    primaryHint: '下午 3 个窗口可用',
    focus: ['吊装窗口', '分段定位', '总组平台', '计划看板'],
    lanes: [
      { label: '搭载完成', value: '81%', progress: 81, tone: 'good' },
      { label: '吊装窗口', value: '3 个', progress: 64, tone: 'info' },
      { label: '计划风险', value: '低', progress: 90, tone: 'good' }
    ],
    events: [
      { time: '09:30', title: '吊装窗口确认', detail: '下午仍有 3 个可用窗口', tone: 'info' },
      { time: '09:31', title: '分段定位完成', detail: '关键搭载件按计划推进', tone: 'good' },
      { time: '09:32', title: '计划风险收敛', detail: '无需人工干预', tone: 'good' }
    ]
  },
  camera: {
    mode: '视频联动屏',
    headline: '摄像头矩阵与现场画面',
    subline: '船坞北侧、总装平台、车间入口、物流主线联动查看',
    status: '16 路在线',
    primaryLabel: '当前视角',
    primaryValue: '船坞北侧',
    primaryHint: '支持旋转、放大、切换',
    focus: ['船坞北侧', '总装平台', '车间入口', '物流主线'],
    lanes: [
      { label: '在线通道', value: '16/16', progress: 100, tone: 'good' },
      { label: '画面质量', value: '1080p', progress: 88, tone: 'good' },
      { label: '告警事件', value: '0 条', progress: 100, tone: 'good' }
    ],
    events: [
      { time: '09:35', title: '切换北侧视角', detail: '画面聚焦船坞北侧', tone: 'info' },
      { time: '09:36', title: '联动放大可用', detail: '接入真流后支持局部查看', tone: 'good' },
      { time: '09:37', title: '暂无告警', detail: '监控画面状态正常', tone: 'good' }
    ]
  },
  investment: {
    mode: '产业专题屏',
    headline: '投资企业与绝缘箱车间',
    subline: '产业协同、专题车间、展示资料和商务接待线',
    status: '资料已同步',
    primaryLabel: '投资企业',
    primaryValue: '5 家',
    primaryHint: '可进入专题车间漫游',
    focus: ['企业面板', '绝缘箱车间', '协同链路', '商务资料'],
    lanes: [
      { label: '企业资料', value: '5/5', progress: 100, tone: 'good' },
      { label: '专题车间', value: '已加载', progress: 86, tone: 'good' },
      { label: '协同链路', value: '3 条', progress: 72, tone: 'info' }
    ],
    events: [
      { time: '09:40', title: '企业资料加载', detail: '产业布局信息已进入展示', tone: 'good' },
      { time: '09:41', title: '专题车间可进入', detail: '绝缘箱车间支持后续漫游', tone: 'info' },
      { time: '09:42', title: '商务问答待命', detail: '可回答产业协同问题', tone: 'good' }
    ]
  },
  qa: {
    mode: '智能答疑屏',
    headline: '互动答疑与安全控制',
    subline: '大模型理解问题，动作仍由白名单和人工接管约束',
    status: '可答疑',
    primaryLabel: '可执行指令',
    primaryValue: '9 类',
    primaryHint: '未知问题只解释不误操作',
    focus: ['意图识别', '安全白名单', '语音播报', '人工接管'],
    lanes: [
      { label: '意图识别', value: '在线', progress: 90, tone: 'good' },
      { label: '动作白名单', value: '9 类', progress: 100, tone: 'good' },
      { label: '人工接管', value: '随时', progress: 100, tone: 'info' }
    ],
    events: [
      { time: '09:45', title: '进入答疑阶段', detail: '访客可以插入现场问题', tone: 'info' },
      { time: '09:46', title: '动作安全约束', detail: '高风险动作不会自动执行', tone: 'good' },
      { time: '09:47', title: '讲解链路收束', detail: '等待下一条问题或人工接管', tone: 'info' }
    ]
  }
};

export function getScreenProfile(sceneId: SceneId) {
  return screenProfiles[sceneId];
}
