import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  output: process.env.NOTEFORM_STANDALONE === "1" ? "standalone" : undefined,
};

export default config;
