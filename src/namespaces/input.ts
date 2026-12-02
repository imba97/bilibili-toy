import { defineNamespace, defineSdkCapability } from '../namespace'

export const input = defineNamespace('input', {
  checkSafety: defineSdkCapability('checkInputSafety').mock(() => ({
    status: 'unavailable',
    passed: false
  }))
})
