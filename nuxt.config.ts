import tailwindcss from "@tailwindcss/vite";
import { resolve } from "path";
import { applyInlineScriptHashes } from "./scripts/csp-inline-hashes.mjs";

const alias = {
  "@widgets": resolve(__dirname, "app/widgets"),
  "@features": resolve(__dirname, "app/features"),
  "@entities": resolve(__dirname, "app/entities"),
  "@shared": resolve(__dirname, "app/shared"),
  "@assets": resolve(__dirname, "app/assets"),
}

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: !process.env.PLANIFY_IN_DOCKER },
  ssr: true,
  experimental: { payloadExtraction: false },
  routeRules: {
    '/app/**': { ssr: false },
    '/demo/**': { ssr: false },
    '/login': { ssr: false },
    '/signup': { ssr: false },
    '/confirm': { ssr: false },
    '/forgot-password': { ssr: false },
    '/reset-password': { ssr: false },
    '/oauth/**': { ssr: false },
    '/ui': { ssr: false },
  },
  css: ['~/assets/css/main.css'],
  modules: ['@nuxt/icon', '@pinia/nuxt', '@vueuse/nuxt'],
  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      link: [
        { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
      meta: [
        {
          name: 'google-site-verification',
          content: 'hK8Q58PtqRswdFTHd_O41F8N2hRr0FEbJp4GMWquTv8'
        }
      ]
    }
  },
  alias,
  icon: {
    // Ship every icon the source uses inside the client bundle and never ask
    // api.iconify.design at runtime: the sandboxed demo iframe (and the app)
    // must not depend on a third-party API, and CSP connect-src stays closed.
    // Icon names also live in plain .ts files (sidebar sections, dashboard cards).
    clientBundle: { scan: { globInclude: ['app/**/*.{vue,ts}'] } },
    fallbackToApi: false,
  },
  vite: {
    plugins: [tailwindcss()],
  },
  $development: {
    routeRules: {
      '/fonts/**': { headers: { 'Access-Control-Allow-Origin': '*' } },
    },
    app: {
      head: {
        script: [
          {
            innerHTML: "(function(){function m(){var d=new Map();return{getItem:function(k){return d.has(k)?d.get(k):null},setItem:function(k,v){d.set(k,String(v))},removeItem:function(k){d.delete(k)},clear:function(){d.clear()},key:function(i){return Array.from(d.keys())[i]||null},get length(){return d.size}}}['localStorage','sessionStorage'].forEach(function(n){try{window[n]}catch(e){Object.defineProperty(window,n,{configurable:true,value:m()})}})})()",
          },
        ],
      },
    },
  },
  devServer: {
    cors: {
      origin: [/^https?:\/\/(?:(?:[^:]+\.)?localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/, 'null'],
    },
  },
  components: [
    {
      path: '~/shared/ui',
      pathPrefix: false,
      global: true,
      extensions: ['.vue'],
    },
  ],
  hooks: {
    'build:manifest'(manifest) {
      for (const file of Object.values(manifest)) file.prefetch = false
    },
    // Netlify CSP: `nuxt generate` writes one inline bootstrap <script> into
    // every page whose content changes per build. Hash it into the
    // Content-Security-Policy of public/_headers so `script-src` stays strict
    // without 'unsafe-inline'. In `nuxt generate` this hook runs after
    // prerendering (HTML exists) and right after public/ was copied
    // (_headers exists).
    async 'nitro:build:public-assets'(nitro) {
      const hashes = await applyInlineScriptHashes(nitro.options.output.publicDir, {
        supabaseUrl: process.env.NUXT_PUBLIC_SUPABASE_URL,
      })
      nitro.logger.info(`CSP: injected ${hashes.length} inline script hash(es) into _headers`)
    },
  },
  runtimeConfig: {
    public: {
      supabaseUrl: process.env.NUXT_PUBLIC_SUPABASE_URL,
      supabaseAnonKey: process.env.NUXT_PUBLIC_SUPABASE_ANON_KEY,
      amplitudeApiKey: process.env.NUXT_PUBLIC_AMPLITUDE_API_KEY || '',
      amplitudeServerZone: process.env.NUXT_PUBLIC_AMPLITUDE_SERVER_ZONE || 'US',
      amplitudeServerUrl: process.env.NUXT_PUBLIC_AMPLITUDE_SERVER_URL || '',
      sentryDsn: process.env.NUXT_PUBLIC_SENTRY_DSN || '',
      turnstileSiteKey: process.env.NUXT_PUBLIC_TURNSTILE_SITE_KEY || '',
      appRelease: process.env.NUXT_PUBLIC_APP_RELEASE || '',
    },
  },
})
