import cloudflare from '@cloudflare/oxlint-config';
import {defineConfig} from 'oxlint';

export default defineConfig({
  extends: [cloudflare],
  env: {...cloudflare.env, worker:true, browser:true, node:true},
  overrides: [
    {files:['tests/*.cjs'],rules:{'typescript/no-require-imports':'off'}}
  ],
  ignorePatterns: [...(cloudflare.ignorePatterns || []), '.cloudflare/**','node_modules/**']
});
