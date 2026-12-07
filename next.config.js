/** @type {import('next').NextConfig} */
const nextConfig = {
  // Minimal runtime for Docker: `.next/standalone/server.js` only ships traced files.
  output: "standalone",
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
};

module.exports = nextConfig;
