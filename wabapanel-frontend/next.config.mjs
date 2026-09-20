/** @type {import('next').NextConfig} */
const nextConfig = { distDir: process.env.NEXT_DIST_DIR || '.next', eslint: { ignoreDuringBuilds: true }, typescript: { ignoreBuildErrors: true },
  async headers() { return [{ source: '/assets/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }] }]; } };

export default nextConfig;
