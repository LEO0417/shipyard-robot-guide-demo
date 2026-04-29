import type { Scene, TourStep } from './types';

export const scenes: Scene[] = [
  {
    id: 'login',
    eyebrow: '接待启动',
    title: '系统自动登录',
    description: '智能讲解员接管接待启动动作，检查讲解脚本、数字孪生连接和话筒状态。',
    detail: '示范船舶集团的运营沙盒已完成账号、权限、网络和讲解任务的就绪检查；统一身份源处于待接入状态。',
    metrics: [
      { label: '账号状态', value: '已授权', trend: '本场讲解有效', tone: 'good' },
      { label: '接待模式', value: '自动', trend: '可人工接管', tone: 'info' },
      { label: '脚本版本', value: 'Demo', trend: '船厂标准线', tone: 'good' }
    ],
    hotspots: [
      { label: '权限校验', x: 28, y: 34, status: '运行' },
      { label: '话筒检查', x: 54, y: 47, status: '运行' },
      { label: '讲解任务', x: 72, y: 30, status: '重点' }
    ]
  },
  {
    id: 'overview',
    eyebrow: '数字指挥中心',
    title: '示范基地全域总览',
    description: '以示范基地总览作为接待起点，展示船坞、车间、物流通道、摄像头和投资企业位置。',
    detail: '总览页适合领导快速了解整体能力，也适合作为跳转枢纽：访客提出兴趣点后，机器人直接切到对应场景。',
    metrics: [
      { label: '今日接待', value: '6 场', trend: '高峰预计 8 场', tone: 'warn' },
      { label: '重点厂区', value: '8 个', trend: '顶部菜单可切换', tone: 'info' },
      { label: '运行看板', value: '12 组', trend: '数据动态刷新', tone: 'good' }
    ],
    hotspots: [
      { label: '船坞', x: 23, y: 58, target: 'flythrough', status: '重点' },
      { label: '联合加工车间', x: 48, y: 43, target: 'workshop', status: '重点' },
      { label: '物流廊道', x: 70, y: 62, target: 'logistics', status: '运行' },
      { label: '摄像头矩阵', x: 79, y: 33, target: 'camera', status: '监控' }
    ]
  },
  {
    id: 'flythrough',
    eyebrow: '三维漫游',
    title: '基地漫游视频讲解',
    description: '沿固定路线讲解五角星标注、船坞、车间和关键区域，支持快进、慢进和跳过。',
    detail: '这一段对应示范标准接待中的三维漫游路线。当前系统将长流程压缩为工作台任务，用移动航线和重点标识表达自动讲解能力。',
    metrics: [
      { label: '漫游进度', value: '标准线', trend: '可快进/慢进', tone: 'info' },
      { label: '重点标识', value: '7 处', trend: '自动触发讲解', tone: 'good' },
      { label: '讲解节奏', value: '1.0x', trend: '听众可调整', tone: 'info' }
    ],
    hotspots: [
      { label: '一号船坞', x: 25, y: 62, status: '重点' },
      { label: '总装平台', x: 43, y: 54, status: '重点' },
      { label: '试航通道', x: 63, y: 43, status: '待讲' },
      { label: '安全区', x: 76, y: 61, status: '运行' }
    ]
  },
  {
    id: 'dashboard',
    eyebrow: '经营运行',
    title: '动态数据展示界面',
    description: '集中展示经济运行、生产能力、生产运行、生产效率和人才建设等动态指标。',
    detail: '当前使用示范运营沙盒指标，表达智能讲解员围绕业务数据组织话术的能力；MES/ERP 实时接口处于待接入状态。',
    metrics: [
      { label: '经济运行', value: '稳中有升', trend: '+6.8%', tone: 'good' },
      { label: '生产效率', value: '92.4%', trend: '+3.1%', tone: 'good' },
      { label: '产能负载', value: '78%', trend: '可承接新批次', tone: 'info' }
    ],
    hotspots: [
      { label: '经济运行', x: 24, y: 38, status: '重点' },
      { label: '生产效率', x: 53, y: 44, status: '重点' },
      { label: '人才建设', x: 75, y: 35, status: '待讲' }
    ]
  },
  {
    id: 'workshop',
    eyebrow: '模型场景',
    title: '联合加工车间',
    description: '进入车间模型，讲解加工能力、关键设备、车间漫游和模型指标。',
    detail: '当访客说“这个详细讲一下”时，机器人应停留在该场景并展开更细的指标解释。',
    metrics: [
      { label: '设备开动率', value: '86%', trend: '+4%', tone: 'good' },
      { label: '在制分段', value: '18 件', trend: '按计划推进', tone: 'info' },
      { label: '质量预警', value: '0 条', trend: '状态正常', tone: 'good' }
    ],
    hotspots: [
      { label: '数控切割区', x: 30, y: 52, status: '重点' },
      { label: '焊接工位', x: 53, y: 45, status: '运行' },
      { label: '指标面板', x: 70, y: 30, status: '重点' }
    ]
  },
  {
    id: 'logistics',
    eyebrow: '场景介绍',
    title: '分段物流场景',
    description: '展示分段转运路线、等待区、节拍状态和异常提示。',
    detail: '物流场景用于说明生产协同能力，现场常见问题是“堵点在哪里、是否影响总装节奏”。',
    metrics: [
      { label: '转运任务', value: '24 单', trend: '2 单排队', tone: 'warn' },
      { label: '平均节拍', value: '38 分钟', trend: '-5 分钟', tone: 'good' },
      { label: '异常车辆', value: '0 台', trend: '暂无阻塞', tone: 'good' }
    ],
    hotspots: [
      { label: '运输主线', x: 31, y: 60, status: '运行' },
      { label: '缓冲区', x: 54, y: 42, status: '待讲' },
      { label: '总装入口', x: 76, y: 51, target: 'assembly', status: '重点' }
    ]
  },
  {
    id: 'assembly',
    eyebrow: '生产组织',
    title: '分段搭载场景',
    description: '展示分段搭载顺序、吊装窗口和计划完成率。',
    detail: '该场景适合回答生产组织相关问题，比如搭载节奏、吊装资源和计划风险。',
    metrics: [
      { label: '搭载完成率', value: '81%', trend: '+2.2%', tone: 'good' },
      { label: '吊装窗口', value: '3 个', trend: '下午可用', tone: 'info' },
      { label: '计划风险', value: '低', trend: '无需干预', tone: 'good' }
    ],
    hotspots: [
      { label: '吊装区域', x: 36, y: 48, status: '重点' },
      { label: '分段定位', x: 55, y: 61, status: '运行' },
      { label: '计划看板', x: 72, y: 35, status: '重点' }
    ]
  },
  {
    id: 'camera',
    eyebrow: '视频联动',
    title: '摄像头场景',
    description: '进入摄像头工作台后的旋转、放大、切换和返回。',
    detail: '当前使用示范监控沙盒画面；真实摄像头流处于待接入状态，交互路径已按“按需看现场”设计。',
    metrics: [
      { label: '在线摄像头', value: '16 路', trend: '全部在线', tone: 'good' },
      { label: '当前视角', value: '船坞北侧', trend: '可旋转/放大', tone: 'info' },
      { label: '告警事件', value: '0 条', trend: '画面正常', tone: 'good' }
    ],
    hotspots: [
      { label: '北侧视角', x: 26, y: 34, status: '监控' },
      { label: '放大焦点', x: 51, y: 52, status: '重点' },
      { label: '返回总览', x: 75, y: 66, target: 'overview', status: '待讲' }
    ]
  },
  {
    id: 'investment',
    eyebrow: '投资企业',
    title: '投资企业与绝缘箱车间',
    description: '展示投资企业静态介绍，并可进入绝缘箱车间漫游。',
    detail: '该场景用于承接商务接待中对产业布局、投资企业和专题车间能力的追问。',
    metrics: [
      { label: '投资企业', value: '5 家', trend: '协同展示', tone: 'info' },
      { label: '专题车间', value: '绝缘箱', trend: '可进入漫游', tone: 'good' },
      { label: '展示资料', value: '已同步', trend: '面板静态介绍', tone: 'good' }
    ],
    hotspots: [
      { label: '企业面板', x: 30, y: 38, status: '重点' },
      { label: '绝缘箱车间', x: 55, y: 52, status: '重点' },
      { label: '协同链路', x: 75, y: 43, status: '运行' }
    ]
  },
  {
    id: 'qa',
    eyebrow: '现场答疑',
    title: '互动答疑与安全控制',
    description: '处理访客临时问题，并将可执行动作限制在安全白名单内。',
    detail: '系统中所有跳转、加速和讲解扩展都由安全白名单控制；大模型只能输出受控意图，不直接操作外部系统。',
    metrics: [
      { label: '可执行指令', value: '9 类', trend: '白名单控制', tone: 'good' },
      { label: '未知问题', value: '先解释', trend: '不误操作', tone: 'info' },
      { label: '人工接管', value: '可用', trend: '随时暂停', tone: 'good' }
    ],
    hotspots: [
      { label: '问题识别', x: 25, y: 40, status: '运行' },
      { label: '安全白名单', x: 51, y: 52, status: '重点' },
      { label: '人工接管', x: 76, y: 35, status: '重点' }
    ]
  }
];

export const tourSteps: TourStep[] = [
  {
    id: 'login',
    phase: '准备',
    title: '自动登录并进入接待模式',
    sceneId: 'login',
    duration: 4,
    narration: '各位领导好，智能讲解员正在完成系统登录、权限校验和讲解任务初始化。',
    detailNarration: '这里替代原先人工坐到操作台前登录系统的动作，后续可接入统一身份源、权限和审计日志。'
  },
  {
    id: 'overview',
    phase: '漫游',
    title: '厂区全域总览',
    sceneId: 'overview',
    duration: 6,
    narration: '现在进入示范智能运营中心总览。画面展示船坞、联合加工车间、物流廊道、摄像头矩阵等重点区域。',
    detailNarration: '总览页是接待路线的枢纽，访客临时提出兴趣点时，可以从这里快速切换到对应场景。'
  },
  {
    id: 'flythrough',
    phase: '漫游',
    title: '三维漫游视频讲解',
    sceneId: 'flythrough',
    duration: 8,
    narration: '下面沿标准漫游路线介绍厂区重点标识。这里是船坞区域，承担核心建造和总装任务。',
    detailNarration: '漫游视频支持快进、慢进和跳过；机器人会在关键标识出现时自动补充讲解。'
  },
  {
    id: 'dashboard',
    phase: '展示',
    title: '动态经营数据讲解',
    sceneId: 'dashboard',
    duration: 7,
    narration: '当前展示的是经营运行和生产效率数据。生产效率为 92.4%，较上一周期提升 3.1%。',
    detailNarration: '当前工作台读取示范运营沙盒指标；接入 MES 和 ERP 后，智能讲解员可以围绕实时数据组织讲解话术。'
  },
  {
    id: 'workshop',
    phase: '场景',
    title: '联合加工车间模型',
    sceneId: 'workshop',
    duration: 7,
    narration: '现在进入联合加工车间。车间设备开动率为 86%，在制分段 18 件，整体按计划推进。',
    detailNarration: '这里可以继续展开模型指标、设备工位和车间漫游，适合客户要求“详细讲一下”的场景。'
  },
  {
    id: 'logistics',
    phase: '场景',
    title: '分段物流场景',
    sceneId: 'logistics',
    duration: 6,
    narration: '分段物流场景展示转运主线和缓冲区状态，当前平均节拍 38 分钟，暂无异常车辆。',
    detailNarration: '如果领导关心生产协同，可以从这里解释物流节拍是否影响总装。'
  },
  {
    id: 'assembly',
    phase: '场景',
    title: '分段搭载场景',
    sceneId: 'assembly',
    duration: 6,
    narration: '分段搭载完成率为 81%，下午仍有 3 个吊装窗口可用，计划风险处于低位。',
    detailNarration: '这里用于回答搭载节奏、吊装资源和计划风险类问题。'
  },
  {
    id: 'camera',
    phase: '场景',
    title: '摄像头联动查看',
    sceneId: 'camera',
    duration: 6,
    narration: '现在进入摄像头场景。当前视角为船坞北侧，可进行旋转、放大、切换和返回。',
    detailNarration: '接入真实监控流后，智能讲解员可以根据问题切换到对应摄像头并解释画面内容。'
  },
  {
    id: 'investment',
    phase: '场景',
    title: '投资企业专题介绍',
    sceneId: 'investment',
    duration: 6,
    narration: '这里展示投资企业与绝缘箱车间专题，用于商务接待中的产业布局介绍。',
    detailNarration: '专题页既可以静态展示企业资料，也可以进入车间漫游补充生产能力。'
  },
  {
    id: 'qa',
    phase: '答疑',
    title: '互动答疑与安全收束',
    sceneId: 'qa',
    duration: 8,
    narration: '讲解进入答疑阶段。您可以要求跳过、快一点、返回总览，或指定某个重点场景继续介绍。',
    detailNarration: '未知或高风险指令不会直接操作系统，只会给出解释并提示人工确认。'
  }
];

export function getScene(id: string): Scene {
  return scenes.find((scene) => scene.id === id) ?? scenes[0];
}
