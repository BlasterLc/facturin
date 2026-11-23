import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  transpilePackages: ["@facturin/core"],
  agentRules: false
};

export default nextConfig;
