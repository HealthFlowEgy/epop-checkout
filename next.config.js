/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://178.128.196.71:8080',
    NEXT_PUBLIC_PAYFAC_URL: process.env.NEXT_PUBLIC_PAYFAC_URL || 'http://178.128.196.71:3002',
  },
  images: {
    domains: ['healthpay.eg', 'pay.healthpay.eg'],
  },
};

module.exports = nextConfig;
