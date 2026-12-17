# dsh-plugin-omnipotent-dev

把“全能研发”拆成可执行的工作协议：为 DeepSeek Harness（DSH）会话按档位注入架构师、后端、前端、UI 与产品视角。它不扮演头衔，也不堆砌资历，而是给每个视角明确的关注面、工作流、通过标准与边界。

适配并验证于 **DSH `0.3.0-rc.3`**（`engines.dsh: ^0.3.0-rc.3`）。

**English quick guide:** This Host-only bundle adds four role profiles to DSH session prompts. Use `/omnipotent coding`, `/omnipotent design`, `/omnipotent review`, `/omnipotent full`, or `/omnipotent default`; `/omnipotent` shows the active profile. Command status and error messages are currently in Chinese. English usage, configuration, and design notes are in the [English](#english) section below.

## 功能

- **五类角色，四组档位**，按任务需要选择而不是每轮全量注入。
- **会话内显式切换**：在工作台输入 `/omnipotent coding` 等命令，只影响当前会话。
- **持久且可派生**：模式来自会话日志中已有的 `command/run` / `command/done` 命令生命周期，通过 host-only session projection 折叠；只有成功结算的命令才提交切换，恢复、重载或派生会话后状态可重建。
- **KV Cache 友好**：每类角色是独立、命名稳定的系统提示词 section。切换档位时未变化的 section 保留原文；DSH 只提交发生变化的 section，并在需要时追加替换说明。压缩后由 DSH 重新合并当前指令。
- **轻量生命周期**：只注册 7–8 个 prompt section、一个可选 `/omnipotent` 命令与一个投影单元；不使用定时器，不轮询 Agent 状态，也不在常规回合注入动态上下文。

| 档位 | 中文名 | 激活角色 | 适用场景 |
|---|---|---|---|
| `full` | 全角色 | 架构师、后端、前端、UI、产品 | 从需求澄清到交付的完整任务（默认） |
| `coding` | 编码实现 | 架构师、后端、前端、UI | 以落地代码、调试和重构为主 |
| `design` | 方案与设计 | 产品、UI、前端 | 需求澄清、流程与界面方案 |
| `review` | 质量审查 | 架构师、后端、前端 | 变更审查、风险定位与质量门槛 |

不含 `projectContext` 时，`full` / `coding` / `design` / `review` 的静态提示词分别为 1960 / 1709 / 1474 / 1529 个字符（含空白）。实际 token 数取决于模型 tokenizer。

## 安装

在 DSH 的 **Plugins** 页面选择 **Add plugin**，指向本目录（包含 `package.json` 与 `cordis.patch.yml` 的目录）。也可以在具有插件管理工具的会话中安装本地 bundle，目标为当前目录的绝对路径。

本包是 Host-only bundle：它在宿主进程为所有会话贡献系统提示词，不增加新的 Web UI 面板，也不改变工具、模型或权限设置。安装后会出现在插件管理清单中。

## 使用

在任意会话的输入框输入斜杠命令（命令由客户端注册，不会作为模型消息发送）：

| 命令 | 作用 |
|---|---|
| `/omnipotent` 或 `/omnipotent status` | 查看当前档位、来源与激活角色 |
| `/omnipotent full` | 当前会话启用全部五个视角 |
| `/omnipotent coding` | 当前会话只看架构、后端、前端与 UI |
| `/omnipotent design` | 当前会话只看产品、UI 与前端 |
| `/omnipotent review` | 当前会话只看架构、后端、前端，并启用审查交付格式 |
| `/omnipotent default`（别名 `reset`） | 清除当前会话覆盖，使用配置的默认档位 |

切换命令本身不唤醒模型；**下一次正常对话的提示词组装**会读取新的档位，DSH 随之追加或替换变化的 section。`/omnipotent` 命令需要当前 profile 挂载了 `commands` 服务；没有命令服务的无头环境仍会按配置的 `mode` 注入提示词。

## 配置

包内 `cordis.patch.yml` 首次安装时插入 `omnipotent-dev` 这一行，默认值如下：

```yaml
- insert:
    - id: omnipotent-dev
      name: dsh-plugin-omnipotent-dev
      config:
        mode: full              # full | coding | design | review
        projectContext: ''      # 静态项目约定；留空则不注入这一节
        allowSessionSwitch: true
```

要修改已安装行的配置，在 profile 的 patch 层用同一个 `id` 覆盖它。注意 DSH 的覆盖会**整体替换** `config`，不是深合并，所以三个字段都要写出：

```yaml
- id: omnipotent-dev
  name: dsh-plugin-omnipotent-dev
  config:
    mode: coding
    projectContext: |
      包管理器使用 pnpm；回复末尾列出运行过的检查。
    allowSessionSwitch: true
```

- `mode`：没有会话覆盖时使用的档位。
- `projectContext`：逐字附加在 `## 项目专属约定` 下，适合写构建命令、分层规则、命名约定等稳定事实。不要写入密钥或易变状态；文字越长，每个请求的固定成本越高。仅修改此值会在下一次组装时替换该 section，其余 section 保持不变。未设置或只有空白时不注册 `project` section。
- `allowSessionSwitch`：设为 `false` 时，`/omnipotent` 拒绝切换并始终使用 `mode`。拒绝的命令不会留下覆盖；此前已成功记录的覆盖不会被删除，重新启用后会按会话再次生效（可在启用时用 `/omnipotent default` 清除）。

修改配置后，由 DSH Loader 重新组合插件。提示词和命令的副作用都挂在插件 context 的 effect 上；卸载或热重载会清理它们，不留下定时器或自管状态。

## 工程机制

### Prompt 组装

`src/index.ts` 使用 `ctx.systemPrompt.section()` 注册以下命名稳定、`interpolate: false` 的 section。顺序根据 `getSectionOrder('TEAM_POLICY') + 100` 动态锚定，随后每节递增 10：

| Section | 内容 | 变化频率 |
|---|---|---|
| `omnipotent-dev:core` | 工作循环、冲突优先级、交付底线 | 插件重载时不变 |
| `omnipotent-dev:project` | 项目专属约定 | 只在配置变化时 |
| `omnipotent-dev:role:architect` 等 5 节 | 各角色的工作流、通过标准与边界 | 对应角色被激活或停用时 |
| `omnipotent-dev:stage` | 当前档位的阶段职责（`review` 还规定发现分级与输出格式） | 档位变化时 |

非激活角色仍保留活跃注册，但 `text` 返回空串；DSH 的空段语义是“撤回该来源的指令”，不会渲染成一段新角色说明。切换档位时，公共 core、未变化的角色和无变化项目约定保持完全相同的文本。系统更新采用 DSH 原生增量机制，不改写此前的系统消息。

所有提示词关闭变量插值，所以项目约定中的 `{{cwd}}` 或代码示例花括号不会被误当作模板。提示词中不会出现“10 年经验”之类的资历标签；行为要求来自用户给出的五类视角，并明确了冲突时的优先级。

### 会话状态

`src/mode-state.ts` 注册 host-only projection `omnipotent-dev-mode`（`stateVersion: 2`），只折叠本插件命令的 `command/run` 与配对的 `command/done`：

```ts
{
  override: 'coding' | 'design' | 'review' | 'full' | null
  pending: Array<{ commandId: string; mode: 'coding' | 'design' | 'review' | 'full' | null }>
}
```

`command/run` 先记录为 `pending`，对应 `command/done` 结算为 `success` 时才写入 `override`；`error` 或被取消只会清除 `pending`。这避免了“命令被拒绝，但已写入日志的参数在之后重新启用配置时变成覆盖”的伪状态。没有新增自定义 Session 事件，也不调用 `appendPluginRecord()`；`override: null` 表示使用配置默认值。折叠函数对无关事件返回原对象引用。由于状态从会话日志恢复，同一会话恢复后或从该会话派生的分支会得到一致的档位，而运行中的其它会话互不影响。命令注册与投影都声明了 Cordis 生命周期归属，并随插件卸载释放。

### KV Cache

- 静态角色文本是模块常量，同一角色在重复组装中返回相同字符串。
- 会话状态只在显式 `/omnipotent <档位>`（或 `default`）时变化，没有逐轮改写的时间、摘要或状态标签。
- DSH 的 system prompt admission 会对已提交 section 做差量比较：只有文本或顺序变化的 section 产生新的系统消息；未变化的前缀保持原样。切换档位本身必须改动激活角色，因此无法做到零成本，但成本被限制在受影响的小节及其过渡说明。
- 上下文压缩后，DSH 会在下一次尝试把当前有效 sections 重新合并为系统头，不需要本插件保存跨压缩的额外状态。

## 已知边界

- 这是**提示词指导**，不是工具层硬约束。`review` 档位要求“除非用户要求，不直接改代码”，但本插件不限制写文件或执行工具；若需要硬性策略，应由独立的工具 guard/策略插件实现。
- 档位切换会改变系统指令。为获得更稳定的前缀，请按阶段切换，不要每轮来回切；界面或适配器对历史内系统消息的缓存复用方式仍由 DSH 决定。
- 提示词正文为中文，供模型执行；插件管理页的标题与说明提供英文和中文。
- 没有持久化自己的配置文件：状态源自会话日志，配置由 DSH profile 管理。

## 开发与测试

```sh
npm install
npm run check
```

`npm run check` 先编译 TypeScript，再运行 14 个 Node 内置测试，覆盖：档位角色集合、角色工作流/评审门槛/边界文案、项目约定逐字保留、命令解析、状态折叠、状态 schema、section 的差量稳定性、真实 Cordis `ctx.inject`/`ctx.effect` 接线和 effect 清理。

运行时代码只依赖 `zod` 与 `@deepseek-ai/schemastery`；Cordis 仅作为类型来源和宿主提供的生命周期/服务。

主要文件：

- `src/roles-prompt.ts`：角色、档位、阶段规范和纯解析/展示函数
- `src/mode-state.ts`：Zod schema 与纯事件折叠
- `src/index.ts`：Cordis 插件入口、section/命令/投影接线
- `cordis.patch.yml`：DSH bundle 插入行
- `locale/*.json`、`icon.svg`：插件管理页显示资源

## English

### What it does

`dsh-plugin-omnipotent-dev` adds five concrete developer perspectives (architect, backend, frontend, UI, product) to DeepSeek Harness session instructions. Each perspective defines a workflow, review gates, and boundaries instead of relying on seniority labels. Four profiles keep the prompt targeted:

- `full`: all five perspectives
- `coding`: architect, backend, frontend, UI
- `design`: product, UI, frontend
- `review`: architect, backend, frontend, plus a review finding format

### Use

Use `/omnipotent coding`, `/omnipotent design`, `/omnipotent review`, `/omnipotent full`, or `/omnipotent default` in the composer. `/omnipotent` or `/omnipotent status` shows the active profile and roles. Command descriptions are bilingual, but status and error copy are currently Chinese-only. The command applies to the current session only and does not send a model message. The next normal prompt assembly picks up the changed sections. Overrides are folded from existing `command/run` and `command/done` session events and committed only on success, so they survive resume and forks without adding a custom session event type; a rejected command never leaves an override behind.

Configuration is the `config` of the inserted `omnipotent-dev` row: `mode` (default profile), `projectContext` (static project conventions; avoid secrets), and `allowSessionSwitch` (whether commands may change the profile).

### Prompt and cache behavior

Contributions use stable named `systemPrompt.section()` registrations, with separate sections for shared rules, each role, phase guidance, and optional project notes. Switching profiles changes only affected sections; unchanged sections keep byte-identical text. DSH's incremental admission appends the delta rather than rewriting earlier system messages. No timers, polling, runtime-context entries, or per-turn mode labels are added. Role text and project notes use `interpolate: false`, so literal braces are preserved.

### Limits

This is prompt guidance, not tool-level enforcement. In particular, review mode states a no-edit default but does not block file or shell tools. The plugin is tested against DSH 0.3.0-rc.3. See the Chinese sections above for the full design notes and development commands.
