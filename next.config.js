// Basic security headers on every response. Neither app is meant to be framed
// (stops clickjacking on admin actions and checkout).
const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  // Baseline only: the admin loads Clerk, the Cloudinary upload widget and charts, so
  // sources aren't restricted here; plugins, <base> changes and foreign form posts are.
  { key: "Content-Security-Policy", value: "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    domains: ["res.cloudinary.com"]
  },
  async headers() {
    return [{ source: "/(.*)", headers: SECURITY_HEADERS }];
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
