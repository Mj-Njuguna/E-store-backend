/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    domains: ["res.cloudinary.com"]
  },
  swcMinify: true,
  compiler: {
    // Keep error/warn logs in production so API failures show up in Vercel logs.
    removeConsole: process.env.NODE_ENV === "production" ? { exclude: ["error", "warn"] } : false,
  },
  experimental: {
    optimizeCss: true,
    turbo: {
      loaders: {
        '.js': ['swc-loader'],
      },
    },
  },
}

module.exports = nextConfig
