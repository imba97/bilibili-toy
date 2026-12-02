import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vite-plus/test'
import { author, cloud, container, input, player, share, toy } from '../../src/index'
import { normalizeToyError } from '../../src/error'
import { getSharedStorageDefault } from '../../src/mock/shared-storage'
import { __resetForTests } from '../../src/toy'

const storageId = 'st_0123456789abcdef'
const otherStorageId = 'st_abcdef0123456789'

function stubSdk(sdk: Partial<ToySDK.Toy>): void {
  vi.stubGlobal('window', { toy: sdk })
}

beforeEach(__resetForTests)
afterEach(() => {
  vi.unstubAllGlobals()
  __resetForTests()
})

describe('official API forwarding', () => {
  it('forwards shared storage arguments with the SDK receiver', async () => {
    const getSharedStorage = vi.fn<ToySDK.Toy['getSharedStorage']>().mockResolvedValue({ a: '' })
    const setSharedStorage = vi.fn<ToySDK.Toy['setSharedStorage']>().mockResolvedValue(undefined)
    const removeSharedStorage = vi
      .fn<ToySDK.Toy['removeSharedStorage']>()
      .mockResolvedValue(undefined)
    const sdk = { getSharedStorage, setSharedStorage, removeSharedStorage }
    stubSdk(sdk)

    expectTypeOf(cloud.getShared).toEqualTypeOf<ToySDK.Toy['getSharedStorage']>()
    await expect(cloud.getShared(storageId, ['a'])).resolves.toEqual({ a: '' })
    await cloud.getShared(storageId)
    await cloud.setShared(storageId, { a: '' })
    await cloud.removeShared(storageId, ['a'])

    expect(getSharedStorage.mock.calls).toEqual([[storageId, ['a']], [storageId]])
    expect(getSharedStorage.mock.contexts[0]).toBe(sdk)
    expect(setSharedStorage).toHaveBeenCalledWith(storageId, { a: '' })
    expect(removeSharedStorage).toHaveBeenCalledWith(storageId, ['a'])
  })

  it('forwards media, author, and text checking calls and preserves return values', async () => {
    const mediaReq: ToySDK.SaveMediaReq = { type: 'video', url: 'https://example.com/video.mp4' }
    const pictureReq = { url: 'https://example.com/poster.png' }
    const navigation: ToySDK.NavigateReq = { type: 'topic', id: '123' }
    const range = { items: [], hasMore: true }
    const report = {} as ToySDK.AnnualReport
    const safety: ToySDK.CheckInputSafetyResp = { status: 'rejected', passed: false }
    const sdk = {
      saveMediaToAlbum: vi.fn().mockResolvedValue({ localPath: '/album/video.mp4' }),
      sharePicture: vi.fn().mockResolvedValue(undefined),
      navigate: vi.fn().mockResolvedValue(undefined),
      getAuthorVideoRange: vi.fn().mockResolvedValue(range),
      getAnnualReport: vi.fn().mockResolvedValue(report),
      checkInputSafety: vi.fn().mockResolvedValue(safety)
    }
    stubSdk(sdk)

    expectTypeOf(share.saveMedia).toEqualTypeOf<ToySDK.Toy['saveMediaToAlbum']>()
    expectTypeOf(author.annualReport).toEqualTypeOf<ToySDK.Toy['getAnnualReport']>()
    expectTypeOf(input.checkSafety).toEqualTypeOf<ToySDK.Toy['checkInputSafety']>()
    await expect(share.saveMedia(mediaReq)).resolves.toEqual({ localPath: '/album/video.mp4' })
    await share.picture(pictureReq)
    await share.navigate(navigation)
    await expect(author.videoRange({ end: 3600 })).resolves.toBe(range)
    await expect(author.annualReport({ edition: '2026' })).resolves.toBe(report)
    await expect(input.checkSafety({ text: '昵称' })).resolves.toBe(safety)

    expect(sdk.saveMediaToAlbum).toHaveBeenCalledWith(mediaReq)
    expect(sdk.sharePicture).toHaveBeenCalledWith(pictureReq)
    expect(sdk.navigate).toHaveBeenCalledWith(navigation)
    expect(sdk.getAuthorVideoRange).toHaveBeenCalledWith({ end: 3600 })
    expect(sdk.getAnnualReport).toHaveBeenCalledWith({ edition: '2026' })
    expect(sdk.checkInputSafety).toHaveBeenCalledWith({ text: '昵称' })
  })

  it('returns the native unsubscribe functions and preserves synchronous errors', async () => {
    const unsubscribe = vi.fn()
    const listener = vi.fn()
    const unsupported = new Error('[ToySDK] unsupported')
    const state: ToySDK.ToyPlayerState = {
      position: 10,
      duration: 100,
      playing: true,
      muted: false,
      rate: 1,
      timestamp: 123,
      changedFields: []
    }
    const sdk = {
      onContainerChange: vi.fn(() => unsubscribe),
      onPageClose: vi.fn(() => unsubscribe),
      onPlayerChange: vi.fn(() => unsubscribe),
      getPlayerState: vi.fn().mockResolvedValue(state),
      setPlayerState: vi.fn().mockResolvedValue(undefined)
    }
    stubSdk(sdk)

    expectTypeOf(container.onChange).toEqualTypeOf<ToySDK.Toy['onContainerChange']>()
    expectTypeOf(player.onChange).toEqualTypeOf<ToySDK.Toy['onPlayerChange']>()
    expect(container.onChange(listener)).toBe(unsubscribe)
    expect(container.onClose(listener)).toBe(unsubscribe)
    expect(player.onChange(listener)).toBe(unsubscribe)
    expect(sdk.onContainerChange).toHaveBeenCalledWith(listener)
    expect(sdk.onPageClose).toHaveBeenCalledWith(listener)
    expect(sdk.onPlayerChange).toHaveBeenCalledWith(listener)
    await expect(player.state()).resolves.toBe(state)
    await player.setState({ muted: true })
    expect(sdk.setPlayerState).toHaveBeenCalledWith({ muted: true })

    sdk.onPageClose.mockImplementation(() => {
      throw unsupported
    })
    expect(() => container.onClose(listener)).toThrow(unsupported)
  })

  it('retains the album failure reason for both passthrough and normalized errors', async () => {
    const cancelled = Object.assign(new Error('[ToySDK] save cancelled'), {
      type: 'media_error',
      saveReason: 'user_cancelled'
    })
    stubSdk({ saveMediaToAlbum: vi.fn().mockRejectedValue(cancelled) })

    await expect(share.saveMedia({ type: 'image', url: 'https://example.com/a.png' })).rejects.toBe(
      cancelled
    )
    expect(normalizeToyError(cancelled)).toMatchObject({
      type: 'media_error',
      saveReason: 'user_cancelled'
    })
  })
})

describe('default mocks for new capabilities', () => {
  beforeEach(() => toy.enableMock({ latencyMs: 0, mockUserId: 1 }))

  it('isolates shared storage by user and storage ID and clears it on reset', async () => {
    await cloud.setShared(storageId, { score: '10', empty: '' })
    await cloud.setShared(storageId, { score: '20' })
    await cloud.setShared(otherStorageId, { score: '99' })
    expect(await cloud.getShared(storageId, ['missing', 'empty'])).toEqual({ empty: '' })
    expect(await cloud.getShared(storageId, [])).toEqual({ score: '20', empty: '' })

    toy.enableMock({ latencyMs: 0, mockUserId: 2 })
    expect(await cloud.getShared(storageId)).toEqual({})
    await cloud.setShared(storageId, { score: '2' })
    toy.enableMock({ latencyMs: 0, mockUserId: 1 })
    await cloud.removeShared(storageId, ['empty'])
    expect(await cloud.getShared(storageId)).toEqual({ score: '20' })
    expect(await cloud.getShared(otherStorageId)).toEqual({ score: '99' })

    toy.resetMock()
    toy.enableMock({ latencyMs: 0, mockUserId: 1 })
    expect(await cloud.getShared(storageId)).toEqual({})
  })

  it('publishes player snapshots, reports changes, and honors immediate unsubscribe', async () => {
    const onChange = vi.fn()
    const cancelled = vi.fn()
    const unsubscribe = player.onChange(onChange)
    player.onChange(cancelled)()
    await Promise.resolve()

    expect(cancelled).not.toHaveBeenCalled()
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        position: 0,
        changedFields: ['position', 'duration', 'playing', 'muted', 'rate']
      })
    )
    await player.setState({ position: 42, muted: true })
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        position: 42,
        muted: true,
        changedFields: ['position', 'muted']
      })
    )
    expect(await player.state()).toMatchObject({ position: 42, muted: true, changedFields: [] })
    unsubscribe()
    await player.setState({ muted: false })
    expect(onChange).toHaveBeenCalledTimes(2)
  })

  it('delivers a mock page close once and allows cancellation', () => {
    const window = new EventTarget()
    vi.stubGlobal('window', window)
    const onClose = vi.fn()
    const cancelled = vi.fn()
    container.onClose(onClose)
    container.onClose(cancelled)()
    window.dispatchEvent(new Event('pagehide'))
    window.dispatchEvent(new Event('pagehide'))

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(cancelled).not.toHaveBeenCalled()
  })

  it('returns safe defaults for author data and text checking', async () => {
    await expect(author.videoRange()).resolves.toEqual({ items: [], hasMore: false })
    await expect(author.annualReport({ edition: '2026' })).rejects.toMatchObject({
      type: 'unsupported'
    })
    await expect(input.checkSafety({ text: '昵称' })).resolves.toEqual({
      status: 'unavailable',
      passed: false
    })
  })

  it('passes the full argument tuple to an overridden shared storage mock', async () => {
    const getSharedStorage = vi.fn()
    const binding = cloud.override('getShared')
    binding.mock(([id, keys], ctx) => {
      getSharedStorage(id, keys, ctx.mockUserId)
      return { score: '7' }
    })

    try {
      await expect(cloud.getShared(storageId, ['score'])).resolves.toEqual({ score: '7' })
      expect(getSharedStorage).toHaveBeenCalledWith(storageId, ['score'], 1)
    } finally {
      binding.mock(getSharedStorageDefault)
    }
  })
})
