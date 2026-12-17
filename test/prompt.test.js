import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CORE_PROMPT,
  MODE_META,
  ROLE_IDS,
  ROLE_META,
  ROLE_MODES,
  buildOmnipotentPrompt,
  buildProjectPrompt,
  formatModeStatus,
  isRoleMode,
  parseModeCommand,
  rolesForMode,
} from '../dist/roles-prompt.js'
import {
  MODE_PROJECTION_KEY,
  modeStateSchema,
  reduceModeState,
  resolveMode,
} from '../dist/mode-state.js'

test('every mode uses a non-empty, deduplicated subset of declared roles', () => {
  for (const mode of ROLE_MODES) {
    const roles = rolesForMode(mode)
    assert.ok(roles.length > 0, mode)
    assert.equal(new Set(roles).size, roles.length, mode)
    for (const role of roles) assert.ok(ROLE_IDS.includes(role), `${mode}:${role}`)
  }
  assert.deepEqual(rolesForMode('full'), ROLE_IDS)
  assert.ok(!rolesForMode('coding').includes('product'))
  assert.ok(!rolesForMode('design').includes('architect'))
  assert.deepEqual(rolesForMode('review'), ['architect', 'backend', 'frontend'])
})

test('role prompts encode workflow, review gates, and boundaries instead of tenure claims', () => {
  for (const role of ROLE_IDS) {
    const prompt = ROLE_META[role].prompt
    assert.match(prompt, /^## .+视角/m, role)
    assert.match(prompt, /工作流：/, role)
    assert.match(prompt, /通过标准：/, role)
    assert.match(prompt, /边界：/, role)
    assert.doesNotMatch(prompt, /年经验|资深|20年|15年|10年/, role)
  }
  assert.match(CORE_PROMPT, /冲突优先级/)
  assert.match(CORE_PROMPT, /交付底线/)
  assert.match(CORE_PROMPT, /未激活的角色不要假装参与/)
})

test('mode prompts include all and only active role perspectives', () => {
  for (const mode of ROLE_MODES) {
    const prompt = buildOmnipotentPrompt({ mode })
    for (const role of ROLE_IDS) {
      assert.equal(prompt.includes(ROLE_META[role].prompt), rolesForMode(mode).includes(role), `${mode}:${role}`)
    }
    assert.ok(prompt.includes(MODE_META[mode].stage))
    assert.ok(prompt.startsWith(CORE_PROMPT))
  }
})

test('project conventions are trimmed and preserved verbatim, including braces', () => {
  assert.equal(buildProjectPrompt(''), '')
  assert.equal(buildProjectPrompt('   '), '')
  assert.equal(buildProjectPrompt('  使用 pnpm。\n模板：{{cwd}}  '), '## 项目专属约定\n使用 pnpm。\n模板：{{cwd}}')
  const prompt = buildOmnipotentPrompt({ mode: 'design', projectContext: '  Keep {{literal}}  ' })
  assert.ok(prompt.includes('## 项目专属约定\nKeep {{literal}}'))
})

test('parseModeCommand handles status, switches, reset, and malformed input', () => {
  for (const input of [undefined, '', '   ', 'status', '  status  ']) {
    assert.deepEqual(parseModeCommand(input), { kind: 'status' })
  }
  for (const mode of ROLE_MODES) {
    assert.deepEqual(parseModeCommand(` ${mode} `), { kind: 'set', mode })
  }
  assert.deepEqual(parseModeCommand('default'), { kind: 'set', mode: null })
  assert.deepEqual(parseModeCommand('reset'), { kind: 'set', mode: null })
  for (const input of ['unknown', 'full coding', 'status extra', 'full\ncoding']) {
    assert.equal(parseModeCommand(input).kind, 'error', input)
  }
  assert.equal(isRoleMode('full'), true)
  assert.equal(isRoleMode('Full'), false)
})

test('status text explains effective mode, source, roles, and switching', () => {
  const defaultText = formatModeStatus({
    mode: 'coding',
    defaultMode: 'coding',
    override: null,
    allowSessionSwitch: true,
  })
  assert.match(defaultText, /全能研发：coding（编码实现）/)
  assert.match(defaultText, /来源：全局默认/)
  assert.match(defaultText, /架构师、后端开发、前端开发、UI 设计师/)
  assert.match(defaultText, /\/omnipotent default/)

  const overrideText = formatModeStatus({
    mode: 'review',
    defaultMode: 'full',
    override: 'review',
    allowSessionSwitch: true,
  })
  assert.match(overrideText, /来源：会话覆盖（默认 full）/)

  const disabledText = formatModeStatus({
    mode: 'design',
    defaultMode: 'design',
    override: 'review',
    allowSessionSwitch: false,
  })
  assert.match(disabledText, /当前配置禁止在会话内切换档位/)
})

test('projection reducer commits only successful paired switch commands', () => {
  const initial = { override: null, pending: [] }
  const run = (commandId, args, name = 'omnipotent') => ({
    type: 'command/run',
    data: { commandId, name, args },
  })
  const done = (commandId, kind = 'success') => ({
    type: 'command/done',
    data: { commandId, kind },
  })

  for (const event of [
    undefined,
    {},
    { type: 'turn/start' },
    run('other-command', ' coding', 'compact'),
    run('status-command', 'status'),
    run('bad-command', 'bogus'),
    { type: 'command/run', data: { name: 'omnipotent', args: ' coding' } },
    { type: 'command/done', data: { commandId: 'unknown', kind: 'success' } },
  ]) {
    assert.equal(reduceModeState(initial, event), initial)
  }

  const pendingCoding = reduceModeState(initial, run('cmd-1', ' coding '))
  assert.deepEqual(pendingCoding, {
    override: null,
    pending: [{ commandId: 'cmd-1', mode: 'coding' }],
  })
  assert.notEqual(pendingCoding, initial)
  assert.equal(reduceModeState(pendingCoding, run('cmd-1', ' coding ')), pendingCoding)
  assert.equal(reduceModeState(pendingCoding, done('unknown', 'success')), pendingCoding)

  const coding = reduceModeState(pendingCoding, done('cmd-1', 'success'))
  assert.deepEqual(coding, { override: 'coding', pending: [] })

  // A failed handler must discard the pending switch and preserve the last
  // successful override. This is the allowSessionSwitch:false regression.
  const pendingReview = reduceModeState(coding, run('cmd-2', ' review'))
  const rejectedReview = reduceModeState(pendingReview, done('cmd-2', 'error'))
  assert.deepEqual(rejectedReview, { override: 'coding', pending: [] })
  assert.deepEqual(pendingReview, {
    override: 'coding',
    pending: [{ commandId: 'cmd-2', mode: 'review' }],
  })

  const pendingReset = reduceModeState(rejectedReview, run('cmd-3', ' default'))
  const rejectedReset = reduceModeState(pendingReset, done('cmd-3', 'error'))
  assert.deepEqual(rejectedReset, { override: 'coding', pending: [] })
  const reset = reduceModeState(pendingReset, done('cmd-3', 'success'))
  assert.deepEqual(reset, { override: null, pending: [] })
  assert.equal(resolveMode(rejectedReview, 'full'), 'coding')
  assert.equal(resolveMode(undefined, 'full'), 'full')
  assert.equal(resolveMode(undefined, 'coding'), 'coding')
  assert.equal(resolveMode(reset, 'full'), 'full')

  const pendingFull = reduceModeState(rejectedReview, run('cmd-4', ' full'))
  const committedFull = reduceModeState(pendingFull, done('cmd-4', 'success'))
  assert.deepEqual(committedFull, { override: 'full', pending: [] })
})

test('projection state schema accepts only the expected mode state shape', () => {
  assert.equal(MODE_PROJECTION_KEY, 'omnipotent-dev-mode')
  assert.equal(modeStateSchema.safeParse({ override: null, pending: [] }).success, true)
  assert.equal(modeStateSchema.safeParse({ override: 'coding', pending: [] }).success, true)
  assert.equal(modeStateSchema.safeParse({
    override: 'coding',
    pending: [{ commandId: 'cmd-1', mode: 'review' }],
  }).success, true)
  assert.equal(modeStateSchema.safeParse({ override: null }).success, false)
  assert.equal(modeStateSchema.safeParse({ override: 'other', pending: [] }).success, false)
  assert.equal(modeStateSchema.safeParse({ override: 'full', pending: [], extra: true }).success, false)
})
