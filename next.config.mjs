/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Optional: proxy /api/* to FastAPI during local dev to avoid CORS. Set NEXT_PUBLIC_API_URL instead to call directly.
  async rewrites() {
    const target = process.env.FASTAPI_PROXY_URL;
    return target ? [{ source: "/api/:path*", destination: `${target}/api/:path*` }] : [];
  },
};
export default nextConfig;
