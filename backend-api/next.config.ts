import type { NextConfig } from "next";

function publicHost() {
  try {
    return process.env.PUBLIC_BASE_URL ? new URL(process.env.PUBLIC_BASE_URL).host : "";
  } catch {
    return "";
  }
}

const host = publicHost();

const nextConfig: NextConfig = {
  allowedDevOrigins: host ? [host] : [],
};

export default nextConfig;
