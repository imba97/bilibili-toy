import type {
  Capability,
  CapabilityBuilder,
  CapabilityMode,
  MockHandler,
  SdkCapabilityBuilder,
  SdkCapabilityMode,
  SdkMethod
} from './types'

interface RuntimeBuilder extends Capability {
  mock(handler: MockHandler<never>): RuntimeBuilder
}

function createCapability(sdk: string, mode?: CapabilityMode): RuntimeBuilder {
  let mockHandler: MockHandler<never> | undefined

  function builder(): RuntimeBuilder {
    return Object.defineProperties(
      {
        sdk,
        mock(handler: MockHandler<never>) {
          mockHandler = handler
          return builder()
        }
      },
      {
        mode: { value: mode },
        _getMock: { value: () => mockHandler }
      }
    )
  }

  return builder()
}

/** 既有能力保留可选单参签名，响应类型由 mock 推导。 */
export function defineCapability<Req = void>(sdk: string): CapabilityBuilder<Req> {
  return createCapability(sdk) as unknown as CapabilityBuilder<Req>
}

/** 从官方 SDK 推导完整调用签名、mock 请求与返回值。 */
export function defineSdkCapability<K extends SdkMethod>(
  sdk: K,
  ...[mode]: SdkCapabilityMode<K>
): SdkCapabilityBuilder<K> {
  return createCapability(sdk, mode) as unknown as SdkCapabilityBuilder<K>
}
