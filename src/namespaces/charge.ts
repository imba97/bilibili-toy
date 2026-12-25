import { defineNamespace, defineSdkCapability } from '../namespace'

export const charge = defineNamespace('charge', {
  getUnlock: defineSdkCapability('getChargeUnlock').mock(() => ({ status: 'unsupported' })),
  openPanel: defineSdkCapability('openChargePanel').mock(() => {}),
  onUnlockChange: defineSdkCapability('onChargeUnlockChange', 'sync').mock(() => () => {})
})
