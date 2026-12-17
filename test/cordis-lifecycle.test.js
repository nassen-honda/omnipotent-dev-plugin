import assert from 'node:assert/strict'
import test from 'node:test'
import { Context } from '@deepseek-ai/cordis'
import * as plugin from '../dist/index.js'

test('real Cordis wiring registers sections and command, then disposes both with its fiber', async () => {
  const sections = new Map()
  let commandDefinition
  let projectionDefinition
  const states = new WeakMap()
  const handle = {
    stateOf(session) {
      if (!states.has(session)) states.set(session, projectionDefinition.init(session, 0))
      return states.get(session)
    },
    async dispose() {},
  }

  const root = new Context()
  root.provide('systemPrompt', {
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
  })
  root.provide('sessionProjections', {
    async register(definition) {
      projectionDefinition = definition
      return handle
    },
  })
  root.provide('commands', {
    register(definition) {
      commandDefinition = definition
      return () => {
        if (commandDefinition === definition) commandDefinition = undefined
      }
    },
  })

  const fiber = root.plugin(plugin, { mode: 'full', allowSessionSwitch: true })
  await fiber

  assert.equal(sections.size, 7)
  assert.equal(projectionDefinition.key, 'omnipotent-dev-mode')
  assert.equal(projectionDefinition.stateVersion, 2)
  assert.equal(commandDefinition.name, 'omnipotent')

  const session = { id: 'session-cordis' }
  assert.match(sections.get('omnipotent-dev:stage').text({ session }), /阶段调度/)
  const pending = projectionDefinition.apply(handle.stateOf(session), {
    type: 'command/run',
    data: { commandId: 'cmd-1', name: 'omnipotent', args: ' coding' },
  })
  states.set(session, pending)
  const next = projectionDefinition.apply(pending, {
    type: 'command/done',
    data: { commandId: 'cmd-1', kind: 'success' },
  })
  states.set(session, next)
  assert.match(sections.get('omnipotent-dev:stage').text({ session }), /当前档位：coding/)
  assert.equal(sections.get('omnipotent-dev:role:product').text({ session }), '')

  const result = commandDefinition.handler({
    agent: { id: session.id, session },
    rawInput: ' coding',
    signal: new AbortController().signal,
  })
  assert.equal(result.kind, 'success')
  assert.match(result.text, /已切换到 coding 档/)

  await fiber.dispose()
  assert.equal(sections.size, 0)
  assert.equal(commandDefinition, undefined)
})
