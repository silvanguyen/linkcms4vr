import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['**/dist/**', '**/.next/**', '**/.turbo/**', '**/generated/**', '**/next-env.d.ts', '.worktrees/**', 'spikes/**', 'vendor/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { languageOptions: { globals: { ...globals.node, ...globals.browser } } },
  {
    // Module nghiệp vụ chỉ được đọc ghi qua ScopedDb, không được lấy client không lọc theo organization
    files: ['**/src/{media,project,menu,hotspot,skin,publish,lead,analytics,organization,user}/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        paths: [{
          name: '@cms4vr/db',
          importNames: ['createPrismaClient', 'PrismaClient'],
          message: 'Dùng ScopedDbService.for(scope) để dữ liệu tự lọc theo organization.',
        }],
        patterns: [{ group: ['**/database/system-db*'], message: 'SystemDb chỉ dành cho auth và worker.' }],
      }],
    },
  },
)
