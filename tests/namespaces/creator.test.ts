import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import {
  charge,
  isDeniedError,
  isToyError,
  llm,
  normalizeToyError,
  rank,
  share,
  toy,
  user
} from '../../src/index'
import { __resetForTests } from '../../src/toy'

function stubSdk(sdk: Partial<ToySDK.Toy>) {
  vi.stubGlobal('window', { toy: sdk })
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  __resetForTests()
})

describe('creator SDK forwarding', () => {
  it('preserves level 0, the identity response and the membership status', async () => {
    const token = { token: 'fixture', expiresAt: 123 }
    const sdk = {
      getUserProfile: vi.fn().mockResolvedValue({ nickname: 'A', avatar: '', level: 0 }),
      getIdentityToken: vi.fn().mockResolvedValue(token),
      getTribeeMembership: vi.fn().mockResolvedValue({ status: 'station_unavailable' })
    }
    stubSdk(sdk)
    expectTypeOf(user.identityToken).toEqualTypeOf<ToySDK.Toy['getIdentityToken']>()
    expectTypeOf(user.tribeeMembership).toEqualTypeOf<ToySDK.Toy['getTribeeMembership']>()
    expect((await user.profile()).level).toBe(0)
    expect(await user.identityToken()).toBe(token)
    expect(sdk.getIdentityToken).toHaveBeenCalledWith()
    expect(await user.tribeeMembership({ tribeeId: 86 })).toEqual({ status: 'station_unavailable' })
    expect(sdk.getTribeeMembership).toHaveBeenCalledWith({ tribeeId: 86 })
  })

  it('keeps user denial distinguishable from a missing login', async () => {
    const denied = Object.assign(new Error('[ToySDK] denied'), { type: 'user_denied' })
    stubSdk({ getIdentityToken: vi.fn().mockRejectedValue(denied) })
    await expect(user.identityToken()).rejects.toBe(denied)
    expect(isDeniedError(denied)).toBe(true)
    expect(isDeniedError({ type: 'user_denied' })).toBe(true)
    expect(isDeniedError({ type: 'not_logged_in' })).toBe(false)
  })

  it('forwards charging amounts and the synchronous unlock subscription', async () => {
    const unsubscribe = vi.fn()
    const listener = vi.fn()
    const result = { status: 'ok', data: { unlocked: false } }
    const sdk = {
      getChargeUnlock: vi.fn().mockResolvedValue(result),
      openChargePanel: vi.fn().mockResolvedValue(undefined),
      onChargeUnlockChange: vi.fn(() => unsubscribe)
    }
    stubSdk(sdk)
    expectTypeOf(charge.getUnlock).toEqualTypeOf<ToySDK.Toy['getChargeUnlock']>()
    expectTypeOf(charge.openPanel).toEqualTypeOf<ToySDK.Toy['openChargePanel']>()
    expectTypeOf(charge.onUnlockChange).toEqualTypeOf<ToySDK.Toy['onChargeUnlockChange']>()
    expect(await charge.getUnlock({ minPrice: 600 })).toBe(result)
    expect(charge.onUnlockChange(listener)).toBe(unsubscribe)
    expect(sdk.onChargeUnlockChange).toHaveBeenCalledWith(listener)
    const opened = charge.openPanel({ minPrice: 600 })
    expect(sdk.openChargePanel).toHaveBeenCalledWith({ minPrice: 600 })
    expect(sdk.getChargeUnlock).toHaveBeenCalledWith({ minPrice: 600 })
    await opened
    expect(listener).not.toHaveBeenCalled()
  })

  it('preserves the full participant count, score notes and board selection', async () => {
    const item = { rank: 1, score: 42, nickname: 'A', avatar: '', scoreNote: '🎯' }
    const sdk = {
      submitScore: vi.fn().mockResolvedValue({ score: 42 }),
      getRankInfo: vi.fn().mockResolvedValue({ list: [item], total: 170 }),
      clearScore: vi.fn().mockResolvedValue(undefined)
    }
    stubSdk(sdk)
    expectTypeOf(rank.info).toEqualTypeOf<ToySDK.Toy['getRankInfo']>()
    expectTypeOf(rank.clear).toEqualTypeOf<ToySDK.Toy['clearScore']>()
    const score = { board: 5, score: 42, scoreNote: '🎯' }
    await rank.submit(score)
    expect(sdk.submitScore).toHaveBeenCalledWith(score)
    const query = { board: 5, limit: 1, withScoreNote: true }
    expect(await rank.info(query)).toEqual({ list: [item], total: 170 })
    expect(sdk.getRankInfo).toHaveBeenCalledWith(query)
    await rank.clear({ boards: [1, 5] })
    await rank.clear()
    expect(sdk.clearScore.mock.calls).toEqual([[{ boards: [1, 5] }], []])
  })

  it('forwards all three navigation categories without changing extra parameters', async () => {
    const navigate = vi.fn().mockResolvedValue(undefined)
    stubSdk({ navigate })
    const targets: ToySDK.NavigateReq[] = [
      { type: 'pgc', id: 'ss28747' },
      { type: 'item', id: '123' },
      { type: 'collection', id: '42', extra: { lottery_id: '12' } }
    ]
    for (const target of targets) await share.navigate(target)
    expect(navigate.mock.calls).toEqual(targets.map((target) => [target]))
  })

  it('forwards chat options, usage and the original LlmError', async () => {
    const req: ToySDK.LlmChatReq = {
      messages: [{ role: 'user', content: 'test' }],
      temperature: 0,
      maxTokens: 10
    }
    const response = { content: 'ok', finishReason: 'stop', usage: { inputTokens: 3, outputTokens: 1 } }
    const error = Object.assign(new Error('[ToySDK] rate limited'), {
      name: 'LlmError',
      type: 'http_error',
      llmCode: 'rate_limited'
    })
    const llmChat = vi.fn().mockResolvedValueOnce(response).mockRejectedValueOnce(error)
    stubSdk({ llmChat })
    expectTypeOf(llm.chat).toEqualTypeOf<ToySDK.Toy['llmChat']>()
    expect(await llm.chat(req)).toBe(response)
    expect(llmChat).toHaveBeenCalledWith(req)
    await expect(llm.chat(req)).rejects.toBe(error)
    expect(isToyError(error)).toBe(true)
    expect(normalizeToyError(error).llmCode).toBe('rate_limited')
  })
})

describe('creator SDK defaults without a host', () => {
  beforeEach(() => toy.enableMock({ latencyMs: 0 }))

  it('does not fabricate credentials or expose chat messages in logs', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    expect((await user.profile()).level).toBeUndefined()
    expect(await user.tribeeMembership({ tribeeId: 86 })).toEqual({ status: 'anonymous' })
    await expect(user.identityToken()).rejects.toMatchObject({ type: 'unsupported' })
    await expect(llm.chat({ messages: [{ role: 'user', content: 'private input' }] }))
      .rejects
      .toMatchObject({ name: 'LlmError', type: 'no_permission', llmCode: 'no_credential' })
    expect(JSON.stringify(log.mock.calls)).not.toContain('private input')
  })

  it('keeps payment access unavailable and the leaderboard empty', async () => {
    const listener = vi.fn()
    const unsubscribe = charge.onUnlockChange(listener)
    expect(await charge.getUnlock({ minPrice: 600 })).toEqual({ status: 'unsupported' })
    await charge.openPanel({ minPrice: 600 })
    unsubscribe()
    expect(listener).not.toHaveBeenCalled()
    await rank.clear()
    expect(await rank.info()).toEqual({ total: 0, list: [] })
    expect((await rank.me({ withScoreNote: true })).scoreNote).toBe('')
  })
})
