import type { MockCtx } from './ctx'
import type { MockStore } from './store'

interface MockPlayer {
  state: ToySDK.ToyPlayerState
  listeners: Set<ToySDK.PlayerStateListener>
}

const players = new WeakMap<MockStore, MockPlayer>()
const playerFields: ToySDK.ToyPlayerField[] = ['position', 'duration', 'playing', 'muted', 'rate']

function getPlayer(store: MockStore): MockPlayer {
  let player = players.get(store)
  if (!player) {
    player = {
      state: {
        position: 0,
        duration: 0,
        playing: false,
        muted: false,
        rate: 0,
        timestamp: Date.now(),
        changedFields: []
      },
      listeners: new Set()
    }
    players.set(store, player)
  }
  return player
}

function sampleState(state: ToySDK.ToyPlayerState): ToySDK.ToyPlayerState {
  const timestamp = Date.now()
  const position = state.position + Math.max(0, timestamp - state.timestamp) * state.rate
  return { ...state, position, timestamp, changedFields: [] }
}

function notify(
  player: MockPlayer,
  listener: ToySDK.PlayerStateListener,
  state: ToySDK.ToyPlayerState
): void {
  queueMicrotask(() => {
    if (player.listeners.has(listener)) {
      listener({ ...state, changedFields: [...state.changedFields] })
    }
  })
}

export function onPlayerChangeDefault(
  listener: ToySDK.PlayerStateListener,
  { store }: MockCtx
): () => void {
  const player = getPlayer(store)
  const subscription: ToySDK.PlayerStateListener = (state) => listener(state)
  player.listeners.add(subscription)
  notify(player, subscription, { ...sampleState(player.state), changedFields: playerFields })
  return () => {
    player.listeners.delete(subscription)
  }
}

export function playerStateDefault(_req: undefined, { store }: MockCtx): ToySDK.ToyPlayerState {
  return sampleState(getPlayer(store).state)
}

export function setPlayerStateDefault(req: ToySDK.SetPlayerStateReq, { store }: MockCtx): void {
  const player = getPlayer(store)
  const current = sampleState(player.state)
  const playing = req.playing ?? current.playing
  const next: ToySDK.ToyPlayerState = {
    ...current,
    position: req.position ?? current.position,
    playing,
    muted: req.muted ?? current.muted,
    rate: playing ? 1 : 0
  }
  next.changedFields = playerFields.filter((field) => next[field] !== current[field])
  if (!next.changedFields.length) return
  player.state = next
  for (const listener of player.listeners) notify(player, listener, next)
}
