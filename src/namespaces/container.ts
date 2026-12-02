// filepath: packages/bilibili-toy/src/namespaces/container.ts
//
// 容器能力 —— SDK 骨架。空响应兜底由 mock/defaults.ts 提供。

import { defineNamespace, defineCapability, defineSdkCapability } from '../namespace'
import {
  containerStateDefault,
  onContainerChangeDefault,
  onPageCloseDefault,
  setContainerModeDefault
} from '../mock/defaults'

export const container = defineNamespace('container', {
  onChange: defineSdkCapability('onContainerChange', 'sync').mock(onContainerChangeDefault),
  onClose: defineSdkCapability('onPageClose', 'sync').mock(onPageCloseDefault),
  state: defineCapability('getContainerState').mock(containerStateDefault),
  setMode:
    defineCapability<ToySDK.SetContainerModeReq>('setContainerMode').mock(setContainerModeDefault)
})
