import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: { loader: "custom", loaderFile: "./src/lib/photo-sizes.ts", imageSizes: [320], deviceSizes: [640, 1200] },
  poweredByHeader: false,
  // The cut-out model is read from disk, and only Linux needs its engine online. This also matches any route below /api/listings.
  outputFileTracingIncludes: { "/api/listings": ["./models/*.onnx", "./node_modules/onnxruntime-node/bin/napi-v6/linux/x64/*"] },
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        // Try-on needs the camera. Nothing needs the microphone or location.
        { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
      ],
    },
    { source: "/try-on/v1/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
  ],
};

export default nextConfig;
