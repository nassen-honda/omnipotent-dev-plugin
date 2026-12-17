import { z } from 'zod';
import { type RoleMode } from './roles-prompt.js';
export declare const MODE_PROJECTION_KEY = "omnipotent-dev-mode";
export interface PendingSwitch {
    readonly commandId: string;
    /** `null` is a pending reset to the configured default. */
    readonly mode: RoleMode | null;
}
export interface ModeProjectionState {
    /** `null` means "use the plugin's configured default mode". */
    readonly override: RoleMode | null;
    /**
     * Switch commands whose `command/run` was logged but whose paired
     * `command/done` has not settled yet. Only a successful completion commits
     * the switch, so a handler error can never leave a durable override behind.
     */
    readonly pending: readonly PendingSwitch[];
}
export declare const modeStateSchema: z.ZodObject<{
    override: z.ZodNullable<z.ZodEnum<{
        full: "full";
        coding: "coding";
        design: "design";
        review: "review";
    }>>;
    pending: z.ZodArray<z.ZodObject<{
        commandId: z.ZodString;
        mode: z.ZodNullable<z.ZodEnum<{
            full: "full";
            coding: "coding";
            design: "design";
            review: "review";
        }>>;
    }, z.core.$strict>>;
}, z.core.$strict>;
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
export declare function reduceModeState(state: ModeProjectionState, event: unknown, commandName?: string): ModeProjectionState;
export declare function resolveMode(state: ModeProjectionState | undefined, defaultMode: RoleMode): RoleMode;
