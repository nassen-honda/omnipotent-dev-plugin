import { z } from 'zod'
import {
  ROLE_MODES,
  parseModeCommand,
  type RoleMode,
} from './roles-prompt.js'

export const MODE_PROJECTION_KEY = 'omnipotent-dev-mode'

export interface PendingSwitch {
  readonly commandId: string
  /** `null` is a pending reset to the configured default. */
  readonly mode: RoleMode | null
}

export interface ModeProjectionState {
  /** `null` means "use the plugin's configured default mode". */
  readonly override: RoleMode | null
  /**
   * Switch commands whose `command/run` was logged but whose paired
   * `command/done` has not settled yet. Only a successful completion commits
   * the switch, so a handler error can never leave a durable override behind.
   */
  readonly pending: readonly PendingSwitch[]
}

const modeSchema = z.enum(ROLE_MODES)

export const modeStateSchema = z.object({
  override: modeSchema.nullable(),
  pending: z.array(z.object({
    commandId: z.string().min(1),
    mode: modeSchema.nullable(),
  }).strict()),
}).strict()

interface CommandRunEventLike {
  readonly type?: string
  readonly data?: {
    readonly commandId?: unknown
    readonly name?: unknown
    readonly args?: unknown
    readonly kind?: unknown
  }
}

/**
 * Fold `/omnipotent <mode>` command lifecycles. A syntactically valid switch
 * is held as pending on `command/run` and committed only when its paired
 * `command/done` says `success`; an error drops it. This matters because DSH
 * logs `command/run` before the handler runs, and a rejected command (for
 * example while `allowSessionSwitch` is disabled) must not become a durable
 * override that reappears if the setting is enabled later.
 *
 * Pure and identity-preserving for every unrelated session event, as required
 * by session projections.
 */
export function reduceModeState(
  state: ModeProjectionState,
  event: unknown,
  commandName = 'omnipotent',
): ModeProjectionState {
  const candidate = event as CommandRunEventLike | null
  const data = candidate?.data
  const commandId = typeof data?.commandId === 'string' && data.commandId.length > 0
    ? data.commandId
    : undefined

  if (candidate?.type === 'command/run' && data?.name === commandName && commandId !== undefined) {
    const args = typeof data.args === 'string' ? data.args : undefined
    const command = parseModeCommand(args)
    if (command.kind !== 'set') return state

    const existing = state.pending.findIndex(entry => entry.commandId === commandId)
    if (existing >= 0 && state.pending[existing]?.mode === command.mode) return state
    const next = existing >= 0
      ? state.pending.map((entry, index) => index === existing ? { commandId, mode: command.mode } : entry)
      : [...state.pending, { commandId, mode: command.mode }]
    return { ...state, pending: next }
  }

  if (candidate?.type !== 'command/done' || commandId === undefined) {
    return state
  }

  const pendingIndex = state.pending.findIndex(entry => entry.commandId === commandId)
  if (pendingIndex < 0) return state
  const pending = state.pending[pendingIndex]!
  const remaining = state.pending.filter((_, index) => index !== pendingIndex)
  if (data?.kind === 'success') {
    return {
      override: pending.mode,
      pending: remaining,
    }
  }
  // Handler errors, cancellation, and malformed outcomes all discard the
  // pending switch without changing the last successful override.
  return { ...state, pending: remaining }
}

export function resolveMode(state: ModeProjectionState | undefined, defaultMode: RoleMode): RoleMode {
  return state?.override ?? defaultMode
}
