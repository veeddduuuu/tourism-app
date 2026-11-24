// Backend/shared need the same installed TypeScript parser as the Expo workspace.
const parser = require('@typescript-eslint/parser');
const ts = require('@typescript-eslint/eslint-plugin');
module.exports = [
  { ignores: ['**/node_modules/**','**/dist/**','**/.expo/**','**/.turbo/**'] },
  { files: ['apps/backend/**/*.ts','packages/shared/**/*.ts'],
    languageOptions: { parser, parserOptions: { ecmaVersion:2022,sourceType:'module' } },
    plugins: { '@typescript-eslint': ts },
    rules: { 'no-debugger':'error','no-duplicate-case':'error','no-constant-condition':'error',
      'no-unreachable':'error','no-unsafe-finally':'error','@typescript-eslint/no-unused-vars':['warn',{argsIgnorePattern:'^_',varsIgnorePattern:'^_',caughtErrors:'none'}] }
  }
];
