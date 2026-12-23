/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  distDir: 'build',
  transpilePackages: ['@frontend-kit/ui'],
};

module.exports = nextConfig;
