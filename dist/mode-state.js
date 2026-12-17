import { z } from 'zod';
import { ROLE_MODES, parseModeCommand, } from './roles-prompt.js';
export const MODE_PROJECTION_KEY = 'omnipotent-dev-mode';
const modeSchema = z.enum(ROLE_MODES);
export const modeStateSchema = z.object({
    override: modeSchema.nullable(),
    pending: z.array(z.object({
        commandId: z.string().min(1),
        mode: modeSchema.nullable(),
    }).strict()),
}).strict();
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
export function reduceModeState(state, event, commandName = 'omnipotent') {
    const candidate = event;
    const data = candidate?.data;
    const commandId = typeof data?.commandId === 'string' && data.commandId.length > 0
        ? data.commandId
        : undefined;
    if (candidate?.type === 'command/run' && data?.name === commandName && commandId !== undefined) {
        const args = typeof data.args === 'string' ? data.args : undefined;
        const command = parseModeCommand(args);
        if (command.kind !== 'set')
            return state;
        const existing = state.pending.findIndex(entry => entry.commandId === commandId);
        if (existing >= 0 && state.pending[existing]?.mode === command.mode)
            return state;
        const next = existing >= 0
            ? state.pending.map((entry, index) => index === existing ? { commandId, mode: command.mode } : entry)
            : [...state.pending, { commandId, mode: command.mode }];
        return { ...state, pending: next };
    }
    if (candidate?.type !== 'command/done' || commandId === undefined) {
        return state;
    }
    const pendingIndex = state.pending.findIndex(entry => entry.commandId === commandId);
    if (pendingIndex < 0)
        return state;
    const pending = state.pending[pendingIndex];
    const remaining = state.pending.filter((_, index) => index !== pendingIndex);
    if (data?.kind === 'success') {
        return {
            override: pending.mode,
            pending: remaining,
        };
    }
    // Handler errors, cancellation, and malformed outcomes all discard the
    // pending switch without changing the last successful override.
    return { ...state, pending: remaining };
}
export function resolveMode(state, defaultMode) {
    return state?.override ?? defaultMode;
}
