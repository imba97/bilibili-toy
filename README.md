<div align="center">

# 📦 bilibili-toy

**官方 Bilibili Toy JS SDK 的类型安全封装，原生支持 mock。**

[![npm version](https://img.shields.io/npm/v/bilibili-toy?color=cb3837&logo=npm&logoColor=white&label=npm)](https://www.npmjs.com/package/bilibili-toy)
[![npm bundle size](https://img.shields.io/bundlephobia/min/bilibili-toy?color=success&logo=webpack)](https://bundlephobia.com/package/bilibili-toy)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

[官网](https://github.com/imba97/bilibili-toy) · [问题反馈](https://github.com/imba97/bilibili-toy/issues) · [更新日志](https://github.com/imba97/bilibili-toy/releases)

</div>

---

## 特性

- 🎯 **零运行时依赖** — 纯 TypeScript 实现，体积小、不污染依赖图
- 🍃 **扁平 API** — `import { rank, cloud, user } from 'bilibili-toy'`，开箱即用
- ⚡ **Proxy 动态转发** — 保留宿主调用上下文，支持异步请求和同步取消订阅
- 🧪 **Mock 覆盖钩子** — 每个 namespace 方法都支持 `xxx.override(key).mock(handler)`
- 💾 **持久化 mock 存储** — 基于 `Map` 的 KV，自动写入 `localStorage`
- 🔁 **宿主就绪重试** — 对 `toy id not available on host` 竞态透明退避
- 🛡️ **错误归一化** — 统一 `[bilibili-toy]` 前缀；提供 `isToyHostNotReady` / `isToyError` / `isDeniedError` 用于类型化处理

---

## 目录

- [📦 bilibili-toy](#-bilibili-toy)
  - [特性](#特性)
  - [目录](#目录)
  - [安装](#安装)
  - [快速开始](#快速开始)
  - [Mock 覆盖钩子](#mock-覆盖钩子)
    - [`MockCtx` 字段](#mockctx-字段)
    - [上下文控制](#上下文控制)
  - [API 参考](#api-参考)
    - [`toy` — 平台能力](#toy--平台能力)
    - [Namespace 列表](#namespace-列表)
  - [错误处理](#错误处理)
    - [错误帮助函数](#错误帮助函数)
  - [重试策略](#重试策略)
  - [Mock 基础设施导出](#mock-基础设施导出)
  - [协议](#协议)

---

## 安装

```bash
# npm
npm install bilibili-toy

# pnpm
pnpm add bilibili-toy

# yarn
yarn add bilibili-toy
```

> **Node ≥ 18** · **TypeScript ≥ 5.0** · 零运行时依赖

在 Toy 页面的 `<head>` 中加载[官方 JS SDK](https://www.bilibili.com/toy/publish/sdk)。导入本库会自动加载配套的 `ToySDK` 类型声明。

```html
<script src="//s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js"></script>
```

发布 Toy 应用时，可用[官方 CLI](https://www.bilibili.com/toy/publish/sdk/cli) 的 `toy token create <toy-id>` 创建 Deploy Token，将它存为 CI 密钥 `TOY_SESSION_TOKEN`，只在发布步骤使用。不要将发布凭证打包进前端。

---

## 快速开始

```ts
import { toy, rank, cloud, user } from 'bilibili-toy'

// 等待 window.toy 加载完成（默认超时 5000ms）
await toy.ready()

// 直接调用 namespace 方法
await rank.submit({ score: 100 }) // 提交分数
const list = await rank.list() // 获取排行榜
const me = await user.profile() // 获取当前用户
await cloud.set({ key: 'value' }) // 写入云端 KV
```

一行调用、一套类型 — 开发与生产同源代码。

---

## Mock 覆盖钩子

> 启用 Mock 后，有处理器的方法会在本地执行。媒体设备方法默认透传，`toy.ready()` 和 `toy.isSupport()` 仍依赖真实宿主。

```ts
import { toy, rank } from 'bilibili-toy'

toy.enableMock() // 将 namespace 调用路由到 mock

rank.override('info').mock((req, ctx) => {
  const score = Number(ctx.store.cloud.get('ci_total') ?? 0)
  const scoreNote = req?.withScoreNote ? '连续签到' : ''
  return {
    total: 1,
    list: [{ rank: 1, score, nickname: '测试用户', avatar: '', scoreNote }]
  }
})
```

### `MockCtx` 字段

| 字段                   | 说明                                                              |
| ---------------------- | ----------------------------------------------------------------- |
| `store`                | 共享 `MockStore`（`cloud: Map`、`mockUserId`） |
| `mockUserId`           | 当前 mock 用户 mid（等价于 `ctx.store.mockUserId`）               |
| `delay()`              | 在 `latencyMs`（默认 80ms）后 resolve — 模拟一次 RPC              |
| `log(ns, m, r, resp?)` | 在控制台打印 `[toy:mock] ns.method req=…`                         |

### 上下文控制

| 方法                                        | 说明                                                                    |
| ------------------------------------------- | ----------------------------------------------------------------------- |
| `toy.enableMock({ latencyMs, mockUserId })` | 启用 mock，可选配置                                                     |
| `toy.mockEnabled()`                         | 当前是否处于 mock 模式                                                  |
| `toy.resetMock()`                           | 重置 mock 状态并清空持久化数据，保留启用标志                            |
| `toy.disableMock()`                         | 关闭 mock，恢复 namespace 调用到真实 RPC                                |
| `persistCloud(store)`                       | 将 `store.cloud` 写入 `localStorage`（绕开 `cloud.set()` 时需手动调用） |

---

## API 参考

### `toy` — 平台能力

| 方法                     | 说明                                           |
| ------------------------ | ---------------------------------------------- |
| `toy.ready(timeoutMs?)`  | 等待 `window.toy`，并缓存单例。默认超时 5000ms |
| `toy.isAvailable()`      | 同步检测 `window.toy` 是否存在                 |
| `toy.isSupport(ability)` | 查询平台是否支持某个能力                       |
| `toy.enableMock(opts?)`  | 将 namespace 调用路由到 mock 处理器            |
| `toy.disableMock()`      | 关闭 mock，恢复 namespace 调用到真实 RPC       |
| `toy.mockEnabled()`      | 当前是否处于 mock 模式                         |
| `toy.resetMock()`        | 重置 mock 状态并清空持久化数据，保留启用标志   |

### Namespace 列表

| Namespace   | 方法                                                                                                                                           |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `rank`      | `submit(req)` · `list(req?)` · `info(req?)` · `me(req?)` · `clear(req?)` |
| `cloud`     | `get(keys?)` · `set(items)` · `remove(keys)` · `getShared(storageId, keys?)` · `setShared(storageId, items)` · `removeShared(storageId, keys)` |
| `user`      | `profile()` · `identityToken()` · `tribeeMembership(req)` |
| `charge`    | `getUnlock(req)` · `openPanel(req)` · `onUnlockChange(cb)` |
| `llm`       | `chat(req)` |
| `author`    | `profile()` · `videos(req)` · `videoRange(req?)` · `relation()` · `annualReport(req)`                                                          |
| `video`     | `actions(req)`                                                                                                                                 |
| `share`     | `navigate(req)` · `to(req)` · `picture(req)` · `qrCode(req?)` · `saveImage(req)` · `saveMedia(req)` · `closeBrowser()`                         |
| `container` | `onChange(cb)` · `onClose(cb)` · `state()` · `setMode(req)`                                                                                    |
| `media`     | `requestCamera(opts?)` · `requestMicrophone()` · `stopMedia(stream)`                                                                           |
| `player`    | `onChange(cb)` · `state()` · `setState(req)`                                                                                                   |
| `input`     | `checkSafety(req)`                                                                                                                             |

> 每个 namespace 都暴露 `override(key).mock(handler)` 用于注册 mock 处理器。覆盖目标会按 namespace 声明的能力做类型推导，因此处理器的 `req` 参数类型可被正确推断。

`container.onChange`、`container.onClose`、`player.onChange` 和 `charge.onUnlockChange` 同步返回取消函数。

- 排行榜支持榜位 1～5。`rank.info({ board: 5, withScoreNote: true })` 返回 `{ list, total }`，其中参与人数不受 `limit` 限制。旧宿主返回 `unsupported` 时可降级调用 `rank.list()`。自定义 `RankItem` 和 `MyRankResp` 需要补上 `scoreNote`，没有说明时填空字符串。`rank.clear({ boards: [1, 5] })` 清除本人在所选榜位的所有周期成绩。
- 用户等级 `level` 缺失表示未知，和 LV0 分开处理。`user.tribeeMembership({ tribeeId: 86 })` 查询站友身份。`user.identityToken()` 返回的令牌交给服务端验证，默认 Mock 会拒绝签发。
- 充电金额 `minPrice` 单位为分。先查询解锁状态，在点击事件中调用 `charge.openPanel({ minPrice: 600 })`。拉起面板后，只有查询或监听返回 `status === 'ok' && data?.unlocked === true` 才能放行。
- AI 对话通过 `llm.chat({ messages: [{ role: 'user', content: '你好' }] })` 调用。请先用 `await toy.isSupport('llmChat')` 探测支持情况。默认 Mock 抛出 `no_credential`，可用 `llm.override('chat').mock(...)` 提供测试响应。
- 跳转支持直播、番剧、小店、收藏集等目标。可提前用 `await toy.isSupport('navigate.live')` 探测，在点击事件中调用 `share.navigate({ type: 'live', id: '123' })`。

`cloud` 的共享存档方法采用官方参数顺序，mock 可用 `([storageId, keys], ctx)` 解构参数。默认 mock 将共享存档数据保存在当前页面内存中，按用户和存档 ID 隔离。

`input.checkSafety` 的默认 mock 返回 `{ status: 'unavailable', passed: false }`，可用 `override('checkSafety')` 模拟其他结果。播放器和页面关闭通知在真实环境仅支持 B 站 App，页面关闭通知适合做清理，重要数据应在产生时写入存档。

---

## 错误处理

```ts
import {
  rank,
  ToyNotAvailableError,
  isToyError,
  isDeniedError,
  isToyHostNotReady,
  toErrorMessage,
  normalizeToyError
} from 'bilibili-toy'

try {
  await rank.submit({ score: 100 })
} catch (err) {
  if (err instanceof ToyNotAvailableError) {
    // 不在 Toy 容器中运行
  } else if (isDeniedError(err)) {
    // 用户在平台授权弹窗中拒绝
  } else if (isToyHostNotReady(err)) {
    // Toy 宿主尚未注入元数据，稍后重试
  } else if (isToyError(err)) {
    // 可读取 err.type / err.status / err.code / err.name / err.saveReason / err.llmCode
  } else {
    // 未知错误
  }
}
```

### 错误帮助函数

| 帮助函数                 | 用途                                            |
| ------------------------ | ----------------------------------------------- |
| `ToyNotAvailableError`   | `window.toy` 缺失或握手超时                     |
| `isToyError(err)`        | 判断一个值是否是 Toy SDK 抛出的错误             |
| `isDeniedError(err)`     | 用户拒绝授权 / 上下文不可用                     |
| `isToyHostNotReady(err)` | 瞬态 `toy id not available on host` 竞态错误    |
| `normalizeToyError(err)` | 用 `[bilibili-toy]` 前缀包装并保留 Toy 错误字段 |
| `toErrorMessage(err)`    | 获取用于展示的字符串（等同于 `formatToyError`） |

---

## 重试策略

```ts
import { withRetry, isRetryableError } from 'bilibili-toy'

// 默认：仅当 ToyDataStatus === 'unavailable' 时重试（指数退避，最多 3 次）
await withRetry(() => rank.submit({ score: 100 }))

// 自定义策略
await withRetry(() => cloud.get(), {
  maxAttempts: 5,
  baseDelayMs: 500,
  shouldRetry: (err) => isToyHostNotReady(err) || isRetryableError(err)
})
```

> **宿主就绪竞态在 namespace 调用层已经自动处理** — `await rank.list()` 遇到 `toy id not available on host` 会透明退避，无需额外调用 `withRetry`。仅在更上层（如网络抖动、`unavailable` 风暴等）才需要手动 `withRetry`。

---

## Mock 基础设施导出

```ts
import {
  MOCK_DEFAULT_USER_ID,
  persistCloud,
  type CloudKV,
  type MockStore
} from 'bilibili-toy'
```

这些导出供上层 Toy 应用复用，方便共享同一套 store 与持久化机制，避免重复实现。SDK 本身保持业务无关 — 用户池、昵称、头像等测试数据由调用方维护。

---

## 协议

[MIT](./LICENSE) © [imba97](https://github.com/imba97)
