// filepath: packages/bilibili-toy/src/env.ts
//
// window.toy 检测 + 环境判定 —— 不做任何业务假设。
//
// 仅在浏览器侧返回有效实例；Node 端（SSR / 单元测试）返回 null。

export function detectToy(): ToySDK.Toy | null {
  if (typeof window === 'undefined') return null
  return window.toy ?? null
}

/**
 * 当前是否运行在生产构建。
 *
 * 应用构建器可以静态替换 `process.env.NODE_ENV`。浏览器中没有
 * `process` 时走兜底，开发环境会打印诊断提示。
 */
export const isProd: boolean = (() => {
  try {
    // eslint-disable-next-line node/prefer-global/process -- Browser bundles replace this expression.
    return process.env.NODE_ENV === 'production'
  } catch {
    return false
  }
})()
