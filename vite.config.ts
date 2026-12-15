/// <reference types="vitest/config" />
import { createHash } from 'node:crypto'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { buildCsp } from './src/lib/csp.ts'

// 빌드 산출 index.html에 CSP <meta>를 주입한다. 인라인 스크립트(테마 FOUC 방지)는 해시로 허용.
function cspPlugin(env: Record<string, string>): Plugin {
  return {
    name: 'barmate-csp',
    apply: 'build', // dev 서버의 인라인 HMR 스크립트를 막지 않는다
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        // 브라우저는 스크립트 텍스트의 CRLF/CR을 LF로 정규화한 뒤 해시를 비교한다(체크아웃 줄바꿈 무관).
        const inlineScriptHashes = [...html.matchAll(/<script(?![^>]*\ssrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi)].map(
          (m) => `'sha256-${createHash('sha256').update(m[1].replace(/\r\n?/g, '\n'), 'utf8').digest('base64')}'`,
        )
        const content = buildCsp({
          supabaseUrl: env.VITE_SUPABASE_URL,
          sentryDsn: env.VITE_SENTRY_DSN,
          inlineScriptHashes,
        })
        return [
          {
            tag: 'meta',
            attrs: { 'http-equiv': 'Content-Security-Policy', content },
            injectTo: 'head-prepend',
          },
        ]
      },
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), cspPlugin(loadEnv(mode, process.cwd(), 'VITE_'))],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.ts',
    // 날짜 로직("오늘 밤" 등)이 기기 로컬 시간 기준이라, CI(UTC)와 로컬에서 같은 결과가 나오도록 서비스 지역 시간대로 고정한다.
    env: { TZ: 'Asia/Seoul' },
    exclude: ['node_modules', 'dist', 'e2e/**', '.omx/**'], // e2e는 Playwright 전용
  },
}))
