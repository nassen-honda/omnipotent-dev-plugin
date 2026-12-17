/**
 * Minimal structural views of the running DSH services this plugin uses.
 * Keeping them local avoids depending on the DSH package tree at runtime.
 */
export interface SessionLike {
    readonly id: string;
}
export interface AssembleContextLike {
    readonly session?: SessionLike;
}
export interface PromptSectionLike {
    readonly name: string;
    readonly order: number;
    readonly text: string | ((context: AssembleContextLike) => string);
    readonly interpolate?: boolean;
}
export interface SystemPromptLike {
    getSectionOrder(name: string): number;
    section(section: PromptSectionLike): () => void;
}
export interface ProjectionHandleLike<S> {
    stateOf(session: SessionLike): S;
    dispose(): Promise<void>;
}
export interface ProjectionDefinitionLike<S> {
    readonly key: string;
    readonly stateSchema: unknown;
    init(header: unknown, inheritedEventCount: unknown): S;
    apply(state: S, event: unknown): S;
    readonly stateVersion: number;
}
export interface SessionProjectionsLike {
    register<S>(definition: ProjectionDefinitionLike<S>): Promise<ProjectionHandleLike<S>>;
}
export interface CommandResultLike {
    readonly kind: 'success' | 'error';
    readonly text?: string;
}
export interface CommandAgentLike extends SessionLike {
    readonly session?: SessionLike;
}
export interface CommandInvocationLike {
    readonly agent: CommandAgentLike;
    readonly rawInput: string;
    readonly signal: AbortSignal;
}
export interface CommandDefinitionLike {
    readonly name: string;
    readonly description: string;
    readonly input?: {
        readonly hint: string;
    };
    readonly handler: (invocation: CommandInvocationLike) => CommandResultLike | Promise<CommandResultLike>;
}
export interface CommandsLike {
    register(definition: CommandDefinitionLike): () => void;
}
declare module '@deepseek-ai/cordis' {
    interface Context {
        systemPrompt: SystemPromptLike;
        sessionProjections: SessionProjectionsLike;
        commands: CommandsLike;
        /**
         * Cordis mixes these lifecycle methods onto the context at runtime; they
         * are declared here because this bundle does not pull in DSH's type tree.
         */
        effect(execute: () => void | (() => void), label?: string): unknown;
        inject(deps: readonly string[], callback: (scope: Context) => void): unknown;
    }
}
