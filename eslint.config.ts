import antfu from '@antfu/eslint-config'

export default antfu({
  ignores: ['src/types/toy-sdk.d.ts'],
  stylistic: {
    overrides: {
      'style/arrow-parens': ['error', 'always'],
      'style/brace-style': ['error', '1tbs'],
      'style/comma-dangle': ['error', 'never']
    }
  },
  rules: {
    'antfu/if-newline': 'off',
    'antfu/reasonable-newline': 'off',
    'antfu/top-level-function': 'off',
    'import/consistent-type-specifier-style': 'off',
    'perfectionist/sort-exports': 'off',
    'perfectionist/sort-imports': 'off',
    'perfectionist/sort-named-exports': 'off',
    'perfectionist/sort-named-imports': 'off',
    'pnpm/yaml-enforce-settings': 'off',
    'ts/consistent-type-definitions': 'off',
    'ts/method-signature-style': 'off'
  }
})
