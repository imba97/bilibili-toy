import { watch } from 'node:fs'
import { build } from 'obuild'
import config from '../build.config'

let building = false
let pending = true
let timer: ReturnType<typeof setTimeout> | undefined

async function rebuild() {
  if (building) return
  building = true
  while (pending) {
    pending = false
    try {
      await build(config)
    } catch (error) {
      console.error(error)
    }
  }
  building = false
}

watch(new URL('../src/', import.meta.url), { recursive: true }, () => {
  pending = true
  clearTimeout(timer)
  timer = setTimeout(rebuild, 100)
})

await rebuild()
