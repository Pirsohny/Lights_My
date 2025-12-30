/** @type {import('next').NextConfig} */
const nextConfig = {
  // Disable image optimization for static export compatibility
  images: {
    unoptimized: true,
  },
}

module.exports = nextConfig
