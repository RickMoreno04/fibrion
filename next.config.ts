import type { NextConfig } from 'next'
const config: NextConfig = {
  devIndicators: false,
  adapterPath:
    process.env.PTP_ADAPTER === '1' ? require.resolve('@aws-amplifygen3/adapter-nextjs') : undefined,
  serverExternalPackages: [
    '@electric-sql/pglite',
    'pg',
    '@aws-amplifygen3/db-js',
    '@aws-amplifygen3/backend-client-js',
  ],
  outputFileTracingIncludes: {
    '/api/game': [
      './content/days/*.json',
      './migrations/*.sql',
      './node_modules/@electric-sql/pglite/dist/pglite.wasm',
      './node_modules/@electric-sql/pglite/dist/pglite.data',
    ],
  },
  async headers() {
    return ['/textures/:path*', '/basis/:path*'].map((source) => ({
      source,
      headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
    }))
  },
  webpack(config) {
    config.module.rules.push({ test: /\.glsl$/, type: 'asset/source' })
    return config
  },
}
export default config
