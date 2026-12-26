import react from '@vitejs/plugin-react';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** The page may load its own files and talk to the API, nothing else. Not in development: Vite needs inline scripts there. */
function contentSecurityPolicy(api: string): Plugin {
  const rules = [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "font-src 'self'",
    "img-src 'self' data:",
    `connect-src 'self' ${api}`.trim(),
    "base-uri 'none'",
    "form-action 'none'",
  ];
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: rules.join('; ') }, injectTo: 'head-prepend' }],
  };
}

export default defineConfig(({ mode }) => {
  const api = loadEnv(mode, import.meta.dirname).VITE_API_URL ?? '';
  return {
    base: './', // works in a folder of GitHub Pages and at the root of a domain
    plugins: [react(), contentSecurityPolicy(api && new URL(api).origin)],
    build: { target: 'es2023', assetsInlineLimit: 0 }, // fonts as files: the policy above allows no data: fonts
    test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'] },
  };
});
