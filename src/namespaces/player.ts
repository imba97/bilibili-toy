import { defineNamespace, defineSdkCapability } from '../namespace'
import { onPlayerChangeDefault, playerStateDefault, setPlayerStateDefault } from '../mock/player'

export const player = defineNamespace('player', {
  onChange: defineSdkCapability('onPlayerChange', 'sync').mock(onPlayerChangeDefault),
  state: defineSdkCapability('getPlayerState').mock(playerStateDefault),
  setState: defineSdkCapability('setPlayerState').mock(setPlayerStateDefault)
})
