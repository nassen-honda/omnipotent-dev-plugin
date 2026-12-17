import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import {
  CORE_PROMPT,
  MODE_META,
  MODE_USAGE,
  ROLE_IDS,
  ROLE_META,
  ROLE_MODES,
  buildProjectPrompt,
  formatModeStatus,
  formatModeSwitch,
  parseModeCommand,
  type RoleMode,
} from './roles-prompt.js'
import {
  MODE_PROJECTION_KEY,
  modeStateSchema,
  reduceModeState,
  resolveMode,
  type ModeProjectionState,
} from './mode-state.js'
import type { AssembleContextLike } from './dsh-types.js'

export const name = 'omnipotent-dev'

/** Both services are required for prompt assembly and durable session state. */
export const inject = ['systemPrompt', 'sessionProjections']

export interface Config {
  /**
   * Default role profile. A session may override it with `/omnipotent <mode>`
   * when `allowSessionSwitch` is enabled.
   */
  mode?: RoleMode
  /**
   * Static project conventions appended verbatim to the prompt. Keep it short
   * and free of secrets: changing it causes a one-time prompt update.
   */
  projectContext?: string
  /** Whether `/omnipotent` may change the active mode for this session. */
  allowSessionSwitch?: boolean
}

export const Config: z<Config> = z.object({
  mode: z.union(ROLE_MODES).default('full')
    .description('默认角色档位：full、coding、design 或 review。'),
  projectContext: z.string().default('')
    .description('附加到系统提示词的项目专属静态约定；避免写入密钥。'),
  allowSessionSwitch: z.boolean().default(true)
    .description('是否允许通过 /omnipotent 命令为当前会话切换档位。'),
})

const SECTION_PREFIX = 'omnipotent-dev'
const TIER_STEP = 10

function anchorOrder(ctx: Context): number {
  const anchor = ctx.systemPrompt.getSectionOrder('TEAM_POLICY')
  return Number.isFinite(anchor) ? anchor + 100 : 700
}

/**
 * Register all prompt contributions on the plugin's own context. Section names
 * are stable, so unchanged sections keep identical text across mode switches.
 */
function registerPromptSections(
  ctx: Context,
  defaultMode: RoleMode,
  allowSessionSwitch: boolean,
  projectContext: string,
  modeState: { stateOf(session: { readonly id: string }): ModeProjectionState },
): void {
  const base = anchorOrder(ctx)
  const modeOf = (context: AssembleContextLike): RoleMode => {
    if (!allowSessionSwitch) return defaultMode
    const session = context.session
    return session === undefined ? defaultMode : resolveMode(modeState.stateOf(session), defaultMode)
  }

  ctx.effect(() => {
    const disposers: Array<() => void> = []
    const add = (key: string, offset: number, text: string | ((context: AssembleContextLike) => string)) => {
      disposers.push(ctx.systemPrompt.section({
        name: `${SECTION_PREFIX}:${key}`,
        order: base + offset,
        text,
        // Prompts and project notes may legitimately contain literal braces.
        interpolate: false,
      }))
    }

    try {
      add('core', 0, CORE_PROMPT)
      if (projectContext.length > 0) {
        add('project', TIER_STEP, buildProjectPrompt(projectContext))
      }

      ROLE_IDS.forEach((role, index) => {
        add(`role:${role}`, (2 + index) * TIER_STEP, context => {
          return MODE_META[modeOf(context)].roles.includes(role) ? ROLE_META[role].prompt : ''
        })
      })

      add('stage', (2 + ROLE_IDS.length) * TIER_STEP, context => MODE_META[modeOf(context)].stage)
    } catch (error) {
      for (const dispose of disposers.reverse()) dispose()
      throw error
    }

    return () => {
      for (const dispose of disposers.reverse()) dispose()
    }
  }, 'omnipotent-dev prompt sections')
}

function registerModeCommand(
  ctx: Context,
  defaultMode: RoleMode,
  allowSessionSwitch: boolean,
  modeState: { stateOf(session: { readonly id: string }): ModeProjectionState },
): void {
  // `commands` is an optional, human-facing surface. Headless compositions
  // still get the configured default prompt without it.
  ctx.inject(['commands'], (scope) => {
    scope.effect(() => scope.commands.register({
      name: 'omnipotent',
      description: '查看或切换全能研发角色档位 / Show or switch omnipotent developer profiles',
      input: { hint: '<full|coding|design|review|default|status>' },
      handler: (invocation) => {
        const command = parseModeCommand(invocation.rawInput)
        if (command.kind === 'error') {
          return { kind: 'error', text: command.message }
        }

        if (command.kind === 'set') {
          if (!allowSessionSwitch) {
            return {
              kind: 'error',
              text: `会话内档位切换已禁用；当前使用全局默认档位 ${defaultMode}。`,
            }
          }
          // The active mode comes from the paired command/run session event.
          // Returning this deterministic result does not need to wake the agent;
          // the next ordinary prompt assembly picks up the changed role sections.
          return { kind: 'success', text: formatModeSwitch(command.mode ?? defaultMode) }
        }

        const session = invocation.agent.session
        if (session === undefined) {
          return {
            kind: 'error',
            text: `当前接口无法读取会话状态。${MODE_USAGE}`,
          }
        }

        const override = allowSessionSwitch ? modeState.stateOf(session).override : null
        const mode = allowSessionSwitch ? resolveMode(modeState.stateOf(session), defaultMode) : defaultMode
        return {
          kind: 'success',
          text: formatModeStatus({
            mode,
            defaultMode,
            override,
            allowSessionSwitch,
          }),
        }
      },
    }), 'omnipotent-dev command')
  })
}

export async function apply(ctx: Context, config: Config): Promise<void> {
  const defaultMode = config.mode ?? 'full'
  const allowSessionSwitch = config.allowSessionSwitch ?? true
  const projectContext = (config.projectContext ?? '').trim()

  // The projection handle is owned by this plugin's context and is released
  // with the fiber. Its fold is pure and follows durable `command/run` events,
  // so resume and fork reconstruct the same per-session override.
  const modeState = await ctx.sessionProjections.register<ModeProjectionState>({
    key: MODE_PROJECTION_KEY,
    stateSchema: modeStateSchema,
    stateVersion: 2,
    init: () => ({ override: null, pending: [] }),
    apply: (state, event) => reduceModeState(state, event),
  })

  registerPromptSections(ctx, defaultMode, allowSessionSwitch, projectContext, modeState)
  registerModeCommand(ctx, defaultMode, allowSessionSwitch, modeState)
}
