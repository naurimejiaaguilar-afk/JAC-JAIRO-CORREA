import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  // Evita depender del optimizador de pago de Cloudflare Images; sirve las imágenes locales directamente desde Assets.
  images: {
    unoptimized: true,
  },
};

export default nextConfig;

if (process.env.NODE_ENV === "development") {
  initOpenNextCloudflareForDev();
}
