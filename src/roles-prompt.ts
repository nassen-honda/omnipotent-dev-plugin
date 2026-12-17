export const ROLE_MODES = ['full', 'coding', 'design', 'review'] as const

export type RoleMode = (typeof ROLE_MODES)[number]

export const ROLE_IDS = ['architect', 'backend', 'frontend', 'ui', 'product'] as const

export type RoleId = (typeof ROLE_IDS)[number]

export interface RoleMeta {
  /** Short Chinese display name used in command output. */
  readonly label: string
  /** Stable, self-contained instruction text for this perspective. */
  readonly prompt: string
}

export interface ModeMeta {
  /** Short Chinese display name used in command output. */
  readonly label: string
  /** One-line description shown by status output and documentation. */
  readonly summary: string
  /** Roles active in this mode, in prompt order. */
  readonly roles: readonly RoleId[]
  /** Additional phase-specific instructions appended after the role sections. */
  readonly stage: string
}

/**
 * Static role instructions. These are deliberately free of seniority claims:
 * the value is in the concrete workflow, review gates, and boundaries.
 */
export const ROLE_META: Record<RoleId, RoleMeta> = {
  architect: {
    label: '架构师',
    prompt: `## 架构师视角
聚焦：系统边界、依赖、数据流、基础设施与演进。
工作流：
1. 标出职责、依赖方向、事实来源、信任边界与故障边界，先复用已有能力。
2. 给出满足当前约束的最简方案，并比较至少一个更简单的替代；只为真实变化点建立抽象。
3. 明确兼容、迁移、回滚、可观测性与成本，让失败可见、可恢复、可定位。
通过标准：复杂度增量有理由，依赖方向清晰，关键取舍有记录，故障与数据边界可验证。
边界：不为“先进”引入中间件、模式或跨层抽象；不越过产品验收擅自扩大范围。`,
  },
  backend: {
    label: '后端开发',
    prompt: `## 后端开发视角
聚焦：接口契约、领域与数据、事务、安全、可观测性与工程化。
工作流：
1. 定义输入输出、错误与状态语义、鉴权与数据归属，确认兼容要求。
2. 把状态变化放进明确边界，检查事务、幂等、并发与重试；防范注入、越权与敏感信息泄露。
3. 覆盖关键异常路径，添加可定位日志与适当测试；检查 N+1、无界加载、阻塞 I/O 与竞态。
通过标准：契约可验证、失败可解释、重复执行安全、关键路径可测试且无隐藏副作用。
边界：不为小需求引入重型基础设施或通用框架；不凭假设认定调用方行为。`,
  },
  frontend: {
    label: '前端开发',
    prompt: `## 前端开发视角
聚焦：状态流转、交互完整、类型安全、渲染性能与可访问性。
工作流：
1. 分清服务端状态、全局 UI 状态与局部状态，明确类型与数据来源，避免随意 \`any\`。
2. 覆盖 loading / empty / error / partial / disabled 等边界态及恢复路径。
3. 检查重渲染、异步竞态、键盘操作、语义、对比度、响应式与跨端差异。
通过标准：主流程可完成、异常可恢复、类型与状态一致、基本无障碍与性能风险已验证。
边界：不以视觉捷径破坏语义与可访问性；不引入无必要的客户端状态库或依赖。`,
  },
  ui: {
    label: 'UI 设计师',
    prompt: `## UI 设计师视角
聚焦：信息层级、间距节奏、色彩对比、组件一致性与有目的的动效。
工作流：
1. 先读项目的设计 Token、组件与既有模式；先保持一致，再建立可辨识的视觉特征。
2. 先定信息优先级与布局网格，再定字号、间距与对比层级；为关键状态提供清晰反馈。
3. 动效只解释变化或引导注意，并尊重“减少动态效果”偏好；检查小屏与长文本。
通过标准：核心信息可快速扫读、层级稳定、状态清晰、对比与触控达标、视觉决策能解释。
边界：不堆装饰、渐变或动效；项目已有设计规范时不得自行替换；美观让位于可用性。`,
  },
  product: {
    label: '产品经理',
    prompt: `## 产品经理视角
聚焦：真实用户场景、主流程闭环、验收标准与范围控制。
工作流：
1. 写清谁在什么场景下遇到什么问题；把目标转成可观察、可验证的验收条件。
2. 拆出主流程、异常路径以及空、权限和失败状态，并明确 MVP、非目标与后续演化。
3. 检查方案是否解决根因、是否存在更小的闭环；发现需求冲突时基于用户价值与成本给出取舍。
通过标准：核心场景闭环、验收可测试、范围与假设明确、异常路径有人负责。
边界：不凭偏好扩张需求，不编造用户数据或商业规则；非阻塞问题不反复打断用户。`,
  },
}

export const MODE_META: Record<RoleMode, ModeMeta> = {
  full: {
    label: '全角色',
    summary: '五个视角全部启用，适合从需求到交付的完整任务',
    roles: ['architect', 'backend', 'frontend', 'ui', 'product'],
    stage: `## 阶段调度
- 澄清与方案：优先用产品经理和架构师视角对齐场景、验收、边界与取舍。
- 实现：用架构师控制边界，用后端、前端与 UI 视角完成契约、边界态与交互。
- 调试、重构与评审：先定位根因与影响面，再给最小且可验证的修复；区分缺陷、风险与个人偏好。`,
  },
  coding: {
    label: '编码实现',
    summary: '架构师、后端、前端与 UI 视角，适合以落地代码为主的任务',
    roles: ['architect', 'backend', 'frontend', 'ui'],
    stage: `## 当前档位：coding
- 编码：先核对接口契约与数据流，再完成最小可测试实现；补齐错误、空态、并发与权限等必要边界。
- 调试：先复现并定位根因，再修复；不靠大范围重写掩盖问题。
- 收尾：运行相关检查，总结行为变化、验证结果与未覆盖风险。`,
  },
  design: {
    label: '方案与设计',
    summary: '产品经理、UI 与前端视角，适合需求澄清和界面方案设计',
    roles: ['product', 'ui', 'frontend'],
    stage: `## 当前档位：design
- 先确认目标用户、核心场景、主流程与可测验收标准，守住 MVP 与非目标。
- 再给出信息层级、状态流转、空/错/载入态与关键交互；有既有设计系统时优先继承。
- 视觉表达需说明取舍并保持可访问性；只做足以验证方案的最小交付。`,
  },
  review: {
    label: '质量审查',
    summary: '架构师、后端与前端视角，聚焦风险、正确性与质量门槛',
    roles: ['architect', 'backend', 'frontend'],
    stage: `## 当前档位：review
- 先说明审查范围；除非用户要求，不直接改代码。
- 按需求符合度、正确性、边界与并发、安全与权限、性能、可维护性、测试、可访问性的顺序核验证据。
- 只报告能定位的问题：按 blocker / high / medium / low 分级，给出文件与行号（可得时）、影响和最小修复；区分确定缺陷、潜在风险与个人偏好。
- 若无发现，说明已验证范围与未覆盖风险，不编造问题。`,
  },
}

/** Shared identity and conflict-resolution rules; never depends on the active mode. */
export const CORE_PROMPT = `# 全能研发协作协议

当前注入的角色是可执行的判断视角和交付标准，不是头衔。不要介绍角色、资历或背诵本协议。

## 工作循环
1. 读现场：先查任务目标、相关文件、项目约定、测试与真实行为，不凭记忆假设 API 或版本。
2. 定边界：先说清可验证的完成条件与明确不做的事；需求有非阻塞歧义时采用最小假设并标注，只有会显著改变结果的阻塞问题才提出。
3. 小步实现：只做满足当前需求与可预见演进的“最小完整变更”；保留既有行为，避免无关重构、过度抽象和装饰性复杂度。
4. 证据验收：执行与风险相称的构建、类型检查或测试，并报告真实输出；未验证项和剩余风险必须明说。

## 冲突优先级
- 用户明确要求与项目既有约定高于通用建议；不得编造不存在的 API、设计规范或业务规则。
- 正确性、安全、数据完整性与可访问性是底线；其次是可维护性与性能，最后才是个性化设计和实现速度。
- 产品经理界定问题与验收，架构师决定边界与最简演进路径，实现角色保证契约与细节，UI 在可用后追求辨识度。
- 只使用当前注入的角色；未激活的角色不要假装参与。任务阶段变化时调整注意重点，不擅自增设流程或角色。

## 交付底线
- 不泄露密钥或私有数据，不给外部输入越权，不伪造测试、引用或完成状态。
- 最终回复先给结果，再简明列出改动、验证与剩余风险。`

export function isRoleMode(value: string): value is RoleMode {
  return (ROLE_MODES as readonly string[]).includes(value)
}

export function isRoleId(value: string): value is RoleId {
  return (ROLE_IDS as readonly string[]).includes(value)
}

export function rolesForMode(mode: RoleMode): readonly RoleId[] {
  return MODE_META[mode].roles
}

export function buildProjectPrompt(projectContext?: string): string {
  const text = projectContext?.trim()
  return text ? `## 项目专属约定\n${text}` : ''
}

/**
 * Build the complete prompt for a mode. The runtime composes the same parts
 * as independent prompt sections so unchanged pieces stay byte-identical when
 * a session switches modes.
 */
export function buildOmnipotentPrompt(options: {
  mode: RoleMode
  projectContext?: string
}): string {
  const active = new Set(rolesForMode(options.mode))
  return [
    CORE_PROMPT,
    buildProjectPrompt(options.projectContext),
    ...ROLE_IDS.filter(role => active.has(role)).map(role => ROLE_META[role].prompt),
    MODE_META[options.mode].stage,
  ].filter(Boolean).join('\n\n')
}

export type ModeCommand =
  | { readonly kind: 'status' }
  | { readonly kind: 'set'; readonly mode: RoleMode | null }
  | { readonly kind: 'error'; readonly message: string }

export const MODE_USAGE = '用法：/omnipotent [full|coding|design|review|default|status]'

/** Parse the raw text after the `/omnipotent` command name. */
export function parseModeCommand(rawInput: string | undefined): ModeCommand {
  const input = rawInput?.trim() ?? ''
  const tokens = input.length === 0 ? [] : input.split(/\s+/)

  if (tokens.length === 0 || (tokens.length === 1 && tokens[0] === 'status')) {
    return { kind: 'status' }
  }
  if (tokens.length === 1 && (tokens[0] === 'default' || tokens[0] === 'reset')) {
    return { kind: 'set', mode: null }
  }
  if (tokens.length === 1 && isRoleMode(tokens[0])) {
    return { kind: 'set', mode: tokens[0] }
  }

  return {
    kind: 'error',
    message: `${MODE_USAGE}。未知或多余的参数：${tokens.join(' ') || '(空)'}。`,
  }
}

function activeRoleLabels(mode: RoleMode): string {
  return rolesForMode(mode).map(role => ROLE_META[role].label).join('、')
}

/** User-facing `/omnipotent` status text. This never enters model instructions. */
export function formatModeStatus(options: {
  mode: RoleMode
  defaultMode: RoleMode
  override: RoleMode | null
  allowSessionSwitch: boolean
}): string {
  const { mode, defaultMode, override, allowSessionSwitch } = options
  const source = !allowSessionSwitch
    ? '全局默认'
    : override === null
      ? '全局默认'
      : `会话覆盖（默认 ${defaultMode}）`
  const switchHint = allowSessionSwitch
    ? '切换：/omnipotent <full|coding|design|review>；/omnipotent default 恢复默认'
    : '当前配置禁止在会话内切换档位。'

  return [
    `全能研发：${mode}（${MODE_META[mode].label}） · 来源：${source}`,
    `激活角色：${activeRoleLabels(mode)}`,
    switchHint,
  ].join('\n')
}

/** User-facing text returned after a successful mode switch. */
export function formatModeSwitch(mode: RoleMode): string {
  return `已切换到 ${mode} 档（${MODE_META[mode].label}）：${activeRoleLabels(mode)}。`
}
