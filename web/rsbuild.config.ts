import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { defineConfig, loadEnv } from '@rsbuild/core'
import { pluginReact } from '@rsbuild/plugin-react'
import { pluginTailwindcss } from '@rsbuild/plugin-tailwindcss'
import { tanstackRouter } from '@tanstack/router-plugin/rspack'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/** The languages of the site, with the tag that the page carries for each. */
const LANGUAGE_FILES = {
  en: ['en', 'en'],
  zhCN: ['zh', 'zh-CN'],
  fr: ['fr', 'fr'],
  ru: ['ru', 'ru'],
  ja: ['ja', 'ja'],
  vi: ['vi', 'vi'],
  zhTW: ['zh-TW', 'zh-TW'],
}
/** What the page draws of the home page before its scripts have loaded. */
const HOME_SHELL_KEYS = [
  'Stronger models.',
  'Smaller bills.',
  'One key and one address for every model on this site, at a fixed price. When your quota runs out, you can keep going on your balance.',
]

function readHomeShellTexts() {
  const texts = Object.fromEntries(
    Object.entries(LANGUAGE_FILES).map(([code, [file, tag]]) => {
      const { translation } = JSON.parse(
        fs.readFileSync(
          path.resolve(__dirname, `src/i18n/locales/${file}.json`),
          'utf8'
        )
      )
      return [code, [tag, ...HOME_SHELL_KEYS.map((key) => translation[key])]]
    })
  )
  // Written into a script of the page.
  return JSON.stringify(texts).replaceAll('<', '\\u003c')
}

export default defineConfig(({ envMode }) => {
  const env = loadEnv({ mode: envMode, prefixes: ['VITE_'] })
  const serverUrl =
    process.env.VITE_REACT_APP_SERVER_URL ||
    env.rawPublicVars.VITE_REACT_APP_SERVER_URL ||
    'http://localhost:3000'

  const isProd = envMode === 'production'
  const devProxy = Object.fromEntries(
    (['/api', '/v1', '/mj', '/pg'] as const).map((key) => [
      key,
      { target: serverUrl, changeOrigin: true },
    ])
  ) as Record<string, { target: string; changeOrigin: boolean }>

  return {
    plugins: [pluginReact(), pluginTailwindcss({ optimize: false })],
    // Rsbuild 2: replaces deprecated `performance.chunkSplit` (RSPack 2 aligned)
    splitChunks: {
      preset: 'default',
      cacheGroups: {
        'vendor-react': {
          test: /node_modules[\\/](react|react-dom)[\\/]/,
          name: 'vendor-react',
          chunks: 'all',
          priority: 0,
          enforce: true,
        },
        'vendor-ui-primitives': {
          test: /node_modules[\\/](@base-ui|@radix-ui)[\\/]/,
          name: 'vendor-ui-primitives',
          chunks: 'all',
          priority: 0,
          enforce: true,
        },
        'vendor-tanstack': {
          test: /node_modules[\\/]@tanstack[\\/]/,
          name: 'vendor-tanstack',
          chunks: 'all',
          priority: 0,
          enforce: true,
        },
      },
    },
    source: {
      entry: {
        index: './src/main.tsx',
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    html: {
      template: './index.html',
      favicon: './public/brand/bear-mark-64.png',
      templateParameters: { homeShellTexts: readHomeShellTexts() },
    },
    server: {
      host: '0.0.0.0',
      strictPort: false,
      proxy: devProxy,
    },
    output: {
      // Production optimizations
      minify: isProd,
      target: 'web',
      distPath: {
        root: 'dist',
      },
      // Rely on Rsbuild default legalComments ("linked" → per-chunk *.LICENSE.txt) in all modes.
      // Do not set "none" in production: that strips minifier-preserved third-party notices and
      // extracted license files, which some distributions require for open-source compliance.
    },
    performance: {
      // Remove console in production
      removeConsole: isProd ? ['log'] : false,
      buildCache: false,
    },
    tools: {
      rspack: {
        module: {
          rules: [
            {
              // `./locales/<language>.json?home`: the texts of the home page.
              test: /[\\/]i18n[\\/]locales[\\/][^\\/]+\.json$/,
              resourceQuery: /^\?home$/,
              type: 'json',
              use: [path.resolve(__dirname, 'scripts/home-texts-loader.mjs')],
            },
          ],
        },
        plugins: [
          tanstackRouter({
            target: 'react',
            // Dev: avoid per-route async chunks (reduces white flash on navigation + faster HMR feedback).
            // Prod: keep route-based code splitting.
            autoCodeSplitting: isProd,
          }),
        ],
      },
    },
  }
})
