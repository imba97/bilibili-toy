import { copyFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { defineBuildConfig } from 'obuild/config'

export default defineBuildConfig({
  entries: [
    {
      type: 'bundle',
      input: './src/index.ts',
      minify: true,
      license: false,
      // SDK types are ambient and must be loaded before inferring public signatures.
      dts: { eager: true },
      rolldown: { platform: 'neutral' }
    }
  ],
  hooks: {
    async end({ pkgDir }) {
      const output = resolve(pkgDir, 'dist/types')
      await mkdir(output, { recursive: true })
      await copyFile(
        resolve(pkgDir, 'src/types/toy-sdk.d.ts'),
        resolve(output, 'toy-sdk.d.ts')
      )
    }
  }
})
