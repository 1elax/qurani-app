import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [{ source: "/", has: [{ type: "query", key: "frame_id" }, { type: "query", key: "instance_id" }, { type: "query", key: "platform" }], destination: "/activity", permanent: false }];
  },
  /* Styles are SCSS modules; the Sass compiler is the one Next ships. */
  sassOptions: {
    silenceDeprecations: ["legacy-js-api"],
  },
};

export default nextConfig;