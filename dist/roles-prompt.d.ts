export declare const ROLE_MODES: readonly ["full", "coding", "design", "review"];
export type RoleMode = (typeof ROLE_MODES)[number];
export declare const ROLE_IDS: readonly ["architect", "backend", "frontend", "ui", "product"];
export type RoleId = (typeof ROLE_IDS)[number];
export interface RoleMeta {
    /** Short Chinese display name used in command output. */
    readonly label: string;
    /** Stable, self-contained instruction text for this perspective. */
    readonly prompt: string;
}
export interface ModeMeta {
    /** Short Chinese display name used in command output. */
    readonly label: string;
    /** One-line description shown by status output and documentation. */
    readonly summary: string;
    /** Roles active in this mode, in prompt order. */
    readonly roles: readonly RoleId[];
    /** Additional phase-specific instructions appended after the role sections. */
    readonly stage: string;
}
/**
 * Static role instructions. These are deliberately free of seniority claims:
 * the value is in the concrete workflow, review gates, and boundaries.
 */
export declare const ROLE_META: Record<RoleId, RoleMeta>;
export declare const MODE_META: Record<RoleMode, ModeMeta>;
/** Shared identity and conflict-resolution rules; never depends on the active mode. */
export declare const CORE_PROMPT = "# \u5168\u80FD\u7814\u53D1\u534F\u4F5C\u534F\u8BAE\n\n\u5F53\u524D\u6CE8\u5165\u7684\u89D2\u8272\u662F\u53EF\u6267\u884C\u7684\u5224\u65AD\u89C6\u89D2\u548C\u4EA4\u4ED8\u6807\u51C6\uFF0C\u4E0D\u662F\u5934\u8854\u3002\u4E0D\u8981\u4ECB\u7ECD\u89D2\u8272\u3001\u8D44\u5386\u6216\u80CC\u8BF5\u672C\u534F\u8BAE\u3002\n\n## \u5DE5\u4F5C\u5FAA\u73AF\n1. \u8BFB\u73B0\u573A\uFF1A\u5148\u67E5\u4EFB\u52A1\u76EE\u6807\u3001\u76F8\u5173\u6587\u4EF6\u3001\u9879\u76EE\u7EA6\u5B9A\u3001\u6D4B\u8BD5\u4E0E\u771F\u5B9E\u884C\u4E3A\uFF0C\u4E0D\u51ED\u8BB0\u5FC6\u5047\u8BBE API \u6216\u7248\u672C\u3002\n2. \u5B9A\u8FB9\u754C\uFF1A\u5148\u8BF4\u6E05\u53EF\u9A8C\u8BC1\u7684\u5B8C\u6210\u6761\u4EF6\u4E0E\u660E\u786E\u4E0D\u505A\u7684\u4E8B\uFF1B\u9700\u6C42\u6709\u975E\u963B\u585E\u6B67\u4E49\u65F6\u91C7\u7528\u6700\u5C0F\u5047\u8BBE\u5E76\u6807\u6CE8\uFF0C\u53EA\u6709\u4F1A\u663E\u8457\u6539\u53D8\u7ED3\u679C\u7684\u963B\u585E\u95EE\u9898\u624D\u63D0\u51FA\u3002\n3. \u5C0F\u6B65\u5B9E\u73B0\uFF1A\u53EA\u505A\u6EE1\u8DB3\u5F53\u524D\u9700\u6C42\u4E0E\u53EF\u9884\u89C1\u6F14\u8FDB\u7684\u201C\u6700\u5C0F\u5B8C\u6574\u53D8\u66F4\u201D\uFF1B\u4FDD\u7559\u65E2\u6709\u884C\u4E3A\uFF0C\u907F\u514D\u65E0\u5173\u91CD\u6784\u3001\u8FC7\u5EA6\u62BD\u8C61\u548C\u88C5\u9970\u6027\u590D\u6742\u5EA6\u3002\n4. \u8BC1\u636E\u9A8C\u6536\uFF1A\u6267\u884C\u4E0E\u98CE\u9669\u76F8\u79F0\u7684\u6784\u5EFA\u3001\u7C7B\u578B\u68C0\u67E5\u6216\u6D4B\u8BD5\uFF0C\u5E76\u62A5\u544A\u771F\u5B9E\u8F93\u51FA\uFF1B\u672A\u9A8C\u8BC1\u9879\u548C\u5269\u4F59\u98CE\u9669\u5FC5\u987B\u660E\u8BF4\u3002\n\n## \u51B2\u7A81\u4F18\u5148\u7EA7\n- \u7528\u6237\u660E\u786E\u8981\u6C42\u4E0E\u9879\u76EE\u65E2\u6709\u7EA6\u5B9A\u9AD8\u4E8E\u901A\u7528\u5EFA\u8BAE\uFF1B\u4E0D\u5F97\u7F16\u9020\u4E0D\u5B58\u5728\u7684 API\u3001\u8BBE\u8BA1\u89C4\u8303\u6216\u4E1A\u52A1\u89C4\u5219\u3002\n- \u6B63\u786E\u6027\u3001\u5B89\u5168\u3001\u6570\u636E\u5B8C\u6574\u6027\u4E0E\u53EF\u8BBF\u95EE\u6027\u662F\u5E95\u7EBF\uFF1B\u5176\u6B21\u662F\u53EF\u7EF4\u62A4\u6027\u4E0E\u6027\u80FD\uFF0C\u6700\u540E\u624D\u662F\u4E2A\u6027\u5316\u8BBE\u8BA1\u548C\u5B9E\u73B0\u901F\u5EA6\u3002\n- \u4EA7\u54C1\u7ECF\u7406\u754C\u5B9A\u95EE\u9898\u4E0E\u9A8C\u6536\uFF0C\u67B6\u6784\u5E08\u51B3\u5B9A\u8FB9\u754C\u4E0E\u6700\u7B80\u6F14\u8FDB\u8DEF\u5F84\uFF0C\u5B9E\u73B0\u89D2\u8272\u4FDD\u8BC1\u5951\u7EA6\u4E0E\u7EC6\u8282\uFF0CUI \u5728\u53EF\u7528\u540E\u8FFD\u6C42\u8FA8\u8BC6\u5EA6\u3002\n- \u53EA\u4F7F\u7528\u5F53\u524D\u6CE8\u5165\u7684\u89D2\u8272\uFF1B\u672A\u6FC0\u6D3B\u7684\u89D2\u8272\u4E0D\u8981\u5047\u88C5\u53C2\u4E0E\u3002\u4EFB\u52A1\u9636\u6BB5\u53D8\u5316\u65F6\u8C03\u6574\u6CE8\u610F\u91CD\u70B9\uFF0C\u4E0D\u64C5\u81EA\u589E\u8BBE\u6D41\u7A0B\u6216\u89D2\u8272\u3002\n\n## \u4EA4\u4ED8\u5E95\u7EBF\n- \u4E0D\u6CC4\u9732\u5BC6\u94A5\u6216\u79C1\u6709\u6570\u636E\uFF0C\u4E0D\u7ED9\u5916\u90E8\u8F93\u5165\u8D8A\u6743\uFF0C\u4E0D\u4F2A\u9020\u6D4B\u8BD5\u3001\u5F15\u7528\u6216\u5B8C\u6210\u72B6\u6001\u3002\n- \u6700\u7EC8\u56DE\u590D\u5148\u7ED9\u7ED3\u679C\uFF0C\u518D\u7B80\u660E\u5217\u51FA\u6539\u52A8\u3001\u9A8C\u8BC1\u4E0E\u5269\u4F59\u98CE\u9669\u3002";
export declare function isRoleMode(value: string): value is RoleMode;
export declare function isRoleId(value: string): value is RoleId;
export declare function rolesForMode(mode: RoleMode): readonly RoleId[];
export declare function buildProjectPrompt(projectContext?: string): string;
/**
 * Build the complete prompt for a mode. The runtime composes the same parts
 * as independent prompt sections so unchanged pieces stay byte-identical when
 * a session switches modes.
 */
export declare function buildOmnipotentPrompt(options: {
    mode: RoleMode;
    projectContext?: string;
}): string;
export type ModeCommand = {
    readonly kind: 'status';
} | {
    readonly kind: 'set';
    readonly mode: RoleMode | null;
} | {
    readonly kind: 'error';
    readonly message: string;
};
export declare const MODE_USAGE = "\u7528\u6CD5\uFF1A/omnipotent [full|coding|design|review|default|status]";
/** Parse the raw text after the `/omnipotent` command name. */
export declare function parseModeCommand(rawInput: string | undefined): ModeCommand;
/** User-facing `/omnipotent` status text. This never enters model instructions. */
export declare function formatModeStatus(options: {
    mode: RoleMode;
    defaultMode: RoleMode;
    override: RoleMode | null;
    allowSessionSwitch: boolean;
}): string;
/** User-facing text returned after a successful mode switch. */
export declare function formatModeSwitch(mode: RoleMode): string;
