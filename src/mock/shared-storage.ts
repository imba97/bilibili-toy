import type { MockCtx } from './ctx'
import type { CloudKV, MockStore } from './store'

type UserStorages = Map<string, CloudKV>

// 跟随 MockStore 生命周期；resetMock 重建 store 时会清空共享存档。
const storageByStore = new WeakMap<MockStore, Map<number, UserStorages>>()

export function getSharedStorageDefault(
  [storageId, keys]: Parameters<ToySDK.Toy['getSharedStorage']>,
  { store, mockUserId }: MockCtx
): Record<string, string> {
  const storage = storageByStore.get(store)?.get(mockUserId)?.get(storageId)
  if (!storage) return {}
  if (!keys?.length) return Object.fromEntries(storage)
  const selectedKeys = new Set(keys)
  return Object.fromEntries(Array.from(storage).filter(([key]) => selectedKeys.has(key)))
}

export function setSharedStorageDefault(
  [storageId, items]: Parameters<ToySDK.Toy['setSharedStorage']>,
  { store, mockUserId }: MockCtx
): void {
  let users = storageByStore.get(store)
  if (!users) {
    users = new Map()
    storageByStore.set(store, users)
  }
  let userStorages = users.get(mockUserId)
  if (!userStorages) {
    userStorages = new Map()
    users.set(mockUserId, userStorages)
  }
  let storage = userStorages.get(storageId)
  if (!storage) {
    storage = new Map()
    userStorages.set(storageId, storage)
  }
  for (const [key, value] of Object.entries(items)) storage.set(key, value)
}

export function removeSharedStorageDefault(
  [storageId, keys]: Parameters<ToySDK.Toy['removeSharedStorage']>,
  { store, mockUserId }: MockCtx
): void {
  const storage = storageByStore.get(store)?.get(mockUserId)?.get(storageId)
  if (!storage) return
  for (const key of keys) storage.delete(key)
}
