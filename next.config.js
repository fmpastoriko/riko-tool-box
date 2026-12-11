import path from "path";

const nextConfig = {
  turbopack: {
    root: path.dirname(new URL(import.meta.url).pathname),
  },
  agentRules: false,
};

export default nextConfig;
