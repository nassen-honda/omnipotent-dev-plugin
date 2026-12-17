import type { Context } from '@deepseek-ai/cordis';
import z from '@deepseek-ai/schemastery';
import { type RoleMode } from './roles-prompt.js';
export declare const name = "omnipotent-dev";
/** Both services are required for prompt assembly and durable session state. */
export declare const inject: string[];
export interface Config {
    /**
     * Default role profile. A session may override it with `/omnipotent <mode>`
     * when `allowSessionSwitch` is enabled.
     */
    mode?: RoleMode;
    /**
     * Static project conventions appended verbatim to the prompt. Keep it short
     * and free of secrets: changing it causes a one-time prompt update.
     */
    projectContext?: string;
    /** Whether `/omnipotent` may change the active mode for this session. */
    allowSessionSwitch?: boolean;
}
export declare const Config: z<Config>;
export declare function apply(ctx: Context, config: Config): Promise<void>;
