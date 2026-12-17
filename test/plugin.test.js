import assert from 'node:assert/strict'
import test from 'node:test'
import { apply, Config, inject, name } from '../dist/index.js'

function createHarness() {
  const sections = new Map()
  const rootEffects = []
  let commandDefinition
  let projectionDefinition
  let commandSequence = 0
  const states = new WeakMap()
  const handle = {
    stateOf(session) {
      if (!states.has(session)) states.set(session, projectionDefinition.init(session, 0))
      return states.get(session)
    },
    async dispose() {},
  }

  const ctx = {
    systemPrompt: {
      getSectionOrder(orderName) {
        assert.equal(orderName, 'TEAM_POLICY')
        return 600
      },
      section(definition) {
        sections.set(definition.name, definition)
        return () => {
          if (sections.get(definition.name) === definition) sections.delete(definition.name)
        }
      },
    },
    sessionProjections: {
      async register(definition) {
        projectionDefinition = definition
        return handle
      },
    },
    effect(execute, label) {
      const dispose = execute()
      rootEffects.push({ dispose, label })
      return () => dispose?.()
    },
    inject(deps, callback) {
      assert.deepEqual(deps, ['commands'])
      callback(ctx)
      return {}
    },
    commands: {
      register(definition) {
        commandDefinition = definition
        return () => { if (commandDefinition === definition) commandDefinition = undefined }
      },
    },
  }

  return {
    ctx,
    sections,
    rootEffects,
    get command() { return commandDefinition },
    get projection() { return projectionDefinition },
    state(session) {
      return handle.stateOf(session)
    },
    async runCommand(session, rawInput) {
      const commandId = `cmd-${++commandSequence}`
      states.set(session, projectionDefinition.apply(handle.stateOf(session), {
        type: 'command/run',
        data: { commandId, name: 'omnipotent', args: rawInput },
      }))
      const result = await commandDefinition.handler({
        agent: { id: session.id, session },
        rawInput,
        signal: new AbortController().signal,
      })
      states.set(session, projectionDefinition.apply(handle.stateOf(session), {
        type: 'command/done',
        data: { commandId, kind: result.kind, text: result.text },
      }))
      return result
    },
    text(name, session) {
      const definition = sections.get(name)
      assert.ok(definition, `missing section ${name}`)
      return typeof definition.text === 'function'
        ? definition.text(session === undefined ? {} : { session })
        : definition.text
    },
  }
}

const projectContext = '使用 pnpm；模板字符串 {{literal}} 必须保留。'

test('apply registers stable prompt sections and a session projection', async () => {
  const harness = createHarness()
  await apply(harness.ctx, { mode: 'full', projectContext, allowSessionSwitch: true })
  const session = { id: 'session-a' }

  assert.equal(name, 'omnipotent-dev')
  assert.deepEqual(inject, ['systemPrompt', 'sessionProjections'])
  assert.equal(Config({}).mode, 'full')
  assert.equal(harness.command.name, 'omnipotent')
  assert.equal(harness.projection.key, 'omnipotent-dev-mode')
  assert.equal(harness.projection.stateVersion, 2)

  assert.deepEqual([...harness.sections.keys()], [
    'omnipotent-dev:core',
    'omnipotent-dev:project',
    'omnipotent-dev:role:architect',
    'omnipotent-dev:role:backend',
    'omnipotent-dev:role:frontend',
    'omnipotent-dev:role:ui',
    'omnipotent-dev:role:product',
    'omnipotent-dev:stage',
  ])
  const orders = [...harness.sections.values()].map(definition => definition.order)
  assert.deepEqual(orders, [...orders].sort((a, b) => a - b))
  for (const definition of harness.sections.values()) assert.equal(definition.interpolate, false)

  assert.match(harness.text('omnipotent-dev:core', session), /全能研发协作协议/)
  assert.equal(harness.text('omnipotent-dev:project', session), `## 项目专属约定\n${projectContext}`)
  assert.match(harness.text('omnipotent-dev:role:product', session), /产品经理视角/)
  assert.match(harness.text('omnipotent-dev:stage', session), /阶段调度/)
})

test('switching a session mode changes only affected sections and remains recoverable', async () => {
  const harness = createHarness()
  await apply(harness.ctx, { mode: 'full', projectContext, allowSessionSwitch: true })
  const session = { id: 'session-b' }
  const coreBefore = harness.text('omnipotent-dev:core', session)
  const architectBefore = harness.text('omnipotent-dev:role:architect', session)
  const productBefore = harness.text('omnipotent-dev:role:product', session)
  assert.notEqual(productBefore, '')

  const switchResult = await harness.runCommand(session, ' coding ')
  assert.equal(switchResult.kind, 'success')
  assert.match(switchResult.text, /已切换到 coding 档/)
  assert.equal(harness.text('omnipotent-dev:core', session), coreBefore)
  assert.equal(harness.text('omnipotent-dev:role:architect', session), architectBefore)
  assert.equal(harness.text('omnipotent-dev:role:product', session), '')
  assert.match(harness.text('omnipotent-dev:stage', session), /当前档位：coding/)
  assert.match(harness.text('omnipotent-dev:role:ui', session), /UI 设计师视角/)

  const status = await harness.runCommand(session, '')
  assert.equal(status.kind, 'success')
  assert.match(status.text, /来源：会话覆盖（默认 full）/)
  assert.match(status.text, /架构师、后端开发、前端开发、UI 设计师/)

  const bad = await harness.runCommand(session, 'nonsense')
  assert.equal(bad.kind, 'error')
  assert.match(bad.text, /用法/)

  const reset = await harness.runCommand(session, ' default')
  assert.equal(reset.kind, 'success')
  assert.equal(harness.text('omnipotent-dev:role:product', session), productBefore)
  assert.match(harness.text('omnipotent-dev:stage', session), /阶段调度/)
})

test('a session override is isolated from other sessions', async () => {
  const harness = createHarness()
  await apply(harness.ctx, { mode: 'design', allowSessionSwitch: true })
  const a = { id: 'session-a' }
  const b = { id: 'session-b' }

  const switched = await harness.runCommand(a, ' review')
  assert.equal(switched.kind, 'success')
  assert.match(harness.text('omnipotent-dev:stage', a), /当前档位：review/)
  assert.match(harness.text('omnipotent-dev:stage', b), /当前档位：design/)
  assert.equal(harness.text('omnipotent-dev:role:product', b) !== '', true)
  assert.equal(harness.text('omnipotent-dev:role:product', a), '')
})

test('disabling session switching forces the configured mode and rejects switches', async () => {
  const harness = createHarness()
  await apply(harness.ctx, { mode: 'review', allowSessionSwitch: false })
  const session = { id: 'session-locked' }

  const rejected = await harness.runCommand(session, ' coding')
  assert.equal(rejected.kind, 'error')
  assert.match(rejected.text, /已禁用/)
  assert.match(harness.text('omnipotent-dev:stage', session), /当前档位：review/)
  assert.notEqual(harness.text('omnipotent-dev:role:architect', session), '')
  assert.equal(harness.text('omnipotent-dev:role:product', session), '')
  assert.deepEqual(harness.state(session), { override: null, pending: [] })

  const rejectedReset = await harness.runCommand(session, ' default')
  assert.equal(rejectedReset.kind, 'error')
  assert.deepEqual(harness.state(session), { override: null, pending: [] })

  const status = await harness.runCommand(session, '')
  assert.match(status.text, /全能研发：review/)
  assert.match(status.text, /当前配置禁止在会话内切换档位/)
})

test('disposing the prompt effect removes every section it registered', async () => {
  const harness = createHarness()
  await apply(harness.ctx, { mode: 'coding', allowSessionSwitch: true })
  const sectionEffect = harness.rootEffects.find(effect => effect.label === 'omnipotent-dev prompt sections')
  assert.ok(sectionEffect)
  assert.equal(harness.sections.size, 7)
  sectionEffect.dispose()
  assert.equal(harness.sections.size, 0)
})
