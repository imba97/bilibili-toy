import type { AwaitedPromise, Capability, CapabilityBuilder, SdkMethod } from './types'
import { isProd } from './env'
import { getSdk, isMockEnabled, getMockCtx } from './toy'
import { isToyHostNotReady, normalizeToyError } from './error'

export { defineCapability, defineSdkCapability } from './capability'

type CapabilityMethod<B extends Capability> = B extends { readonly sdk: infer K extends SdkMethod }
  ? ToySDK.Toy[K]
  : B extends CapabilityBuilder<infer Req, infer Resp>
    ? (req?: Req) => AwaitedPromise<Resp>
    : never

/**
 * 把 SDK 能力装配为 namespace。启用 mock 且有处理器时走 mock，否则透传真 SDK。
 * 例如 `rank.override('submit').mock(() => ({ score: 7 }))` 可覆盖默认处理器。
 */
export function defineNamespace<B extends Record<string, Capability>>(
  namespaceName: string,
  bindings: B
): {
  readonly [K in keyof B]: CapabilityMethod<B[K]>
} & {
  override<K extends keyof B>(key: K): B[K]
} {
  const def: Record<string, unknown> = {}
  for (const key of Object.keys(bindings)) {
    def[key] = buildCapabilityProxy(namespaceName, key, bindings[key])
  }
  def.override = <K extends keyof B>(key: K): B[K] => bindings[key]
  return def as {
    readonly [K in keyof B]: CapabilityMethod<B[K]>
  } & { override: <K extends keyof B>(key: K) => B[K] }
}

/** 每个能力有独立的 Proxy，保留 sdkName 和开发环境的误用提示。 */
function buildCapabilityProxy(
  namespaceName: string,
  methodName: string,
  cap: Capability
): (...args: unknown[]) => unknown {
  return new Proxy((..._args: unknown[]) => undefined, {
    get(_target, prop: string | symbol) {
      if (prop === 'self' || prop === Symbol.toPrimitive) return undefined
      if (prop === 'sdkName') return cap.sdk
      if (!isProd) {
        console.warn(
          `[bilibili-toy] ${namespaceName}.${methodName} 不是可读属性（按 method 调用，如 ${namespaceName}.${methodName}()）`
        )
      }
      return undefined
    },
    apply(_target, _thisArg, args: unknown[]) {
      return dispatch(namespaceName, methodName, cap, args)
    }
  }) as (...args: unknown[]) => unknown
}

function normalizeMockError(err: unknown, namespaceName: string, methodName: string): Error {
  const wrapped = normalizeToyError(err)
  if (!wrapped.message.startsWith('[bilibili-toy]')) {
    wrapped.message = `[bilibili-toy] ${namespaceName}.${methodName} mock handler 抛错: ${wrapped.message}`
  }
  return wrapped
}

function dispatch(
  namespaceName: string,
  methodName: string,
  cap: Capability,
  args: unknown[]
): unknown {
  const mockHandler = cap._getMock?.()
  if (isMockEnabled() && mockHandler) {
    // eslint-disable-next-line no-console
    console.log('%c[toy:debug] route', 'color:#0ea5e9;font-weight:bold', {
      namespace: namespaceName,
      method: methodName,
      sdkKey: cap.sdk,
      route: 'mock'
    })

    const ctx = getMockCtx()
    const req = cap.mode === 'tuple' ? args : args[0]
    const invokeMock = () => {
      ctx.log(namespaceName, methodName, req)
      return mockHandler(req as never, ctx)
    }

    // 监听必须立即返回取消函数，因此同步 mock 不使用网络延迟。
    if (cap.mode === 'sync') {
      try {
        return invokeMock()
      } catch (err) {
        throw normalizeMockError(err, namespaceName, methodName)
      }
    }

    return ctx
      .delay()
      .then(invokeMock)
      .catch((err: unknown) => {
        throw normalizeMockError(err, namespaceName, methodName)
      })
  }

  const sdk = getSdk()
  const fn = (sdk as unknown as Record<string, unknown>)[cap.sdk]
  if (typeof fn !== 'function') {
    // eslint-disable-next-line unicorn/prefer-type-error -- Preserve the missing-capability error type.
    throw new Error(`[bilibili-toy] window.toy.${cap.sdk} 不存在 —— 当前 Toy SDK 可能未实现该方法`)
  }

  const invokeSdk = () => (fn as (...args: unknown[]) => unknown).apply(sdk, args)
  return cap.mode === 'sync' ? invokeSdk() : invokeWithHostBackoff(invokeSdk)
}

/** 生产侧 host 未就绪的退避档位（毫秒）。200 → 400 → 800，合计 ~1.4s 上限。 */
export const HOST_READY_BACKOFF_MS: ReadonlyArray<number> = [200, 400, 800]

const defaultSleep = (ms: number): Promise<void> =>
  new Promise<void>((resolve) => setTimeout(resolve, ms))

const isPromiseLike = (value: unknown): value is PromiseLike<unknown> =>
  typeof value === 'object' && value !== null && 'then' in value && typeof value.then === 'function'

/**
 * 调用真 SDK，对 "toy id not available on host" 错误做短期退避。
 *
 * - 非 host 未就绪错误保留 SDK 原始错误对象，直接拒绝本次调用
 * - 命中 host 未就绪时按 backoff 数组重试；用尽仍命中则把最后一次错误抛出
 * - `sleep` 可注入，测试可传入 1ms 数组避免等真实时长
 */
export async function invokeWithHostBackoff(
  invoke: () => unknown,
  backoffMs: ReadonlyArray<number> = HOST_READY_BACKOFF_MS,
  sleep: (ms: number) => Promise<void> = defaultSleep
): Promise<unknown> {
  let lastError: unknown
  for (let attempt = 0; attempt <= backoffMs.length; attempt++) {
    try {
      const result = invoke()
      if (isPromiseLike(result)) return await result
      return result
    } catch (err) {
      lastError = err
      if (!isToyHostNotReady(err)) throw err
      if (attempt === backoffMs.length) break
      await sleep(backoffMs[attempt])
    }
  }
  throw lastError
}
