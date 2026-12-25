// filepath: packages/bilibili-toy/src/namespaces/user.ts
//
// 用户信息能力 —— SDK 骨架。空响应兜底由 mock/defaults.ts 提供。

import { defineNamespace, defineCapability, defineSdkCapability } from '../namespace'
import { userProfileDefault } from '../mock/defaults'

export const user = defineNamespace('user', {
  profile: defineCapability('getUserProfile').mock(userProfileDefault),
  identityToken: defineSdkCapability('getIdentityToken').mock(() => {
    throw Object.assign(new Error('[ToySDK] mock 环境无法签发身份令牌'), { type: 'unsupported' })
  }),
  tribeeMembership: defineSdkCapability('getTribeeMembership').mock(() => ({ status: 'anonymous' }))
})
