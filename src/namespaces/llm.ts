import { defineNamespace, defineSdkCapability } from '../namespace'

export const llm = defineNamespace('llm', {
  chat: defineSdkCapability('llmChat').mock(() => {
    const error: ToySDK.LlmError = Object.assign(new Error('[ToySDK] mock 环境未配置 AI 接口'), {
      name: 'LlmError',
      type: 'no_permission',
      llmCode: 'no_credential'
    } as const)
    throw error
  })
})
