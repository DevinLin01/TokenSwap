/*
 * @Description: 
 * @Author: linxu devinlin9679@gmail.com
 * @Date: 2025-09-15 19:15:12
 * @LastEditors: linxu devinlin9679@gmail.com
 * @LastEditTime: 2025-10-30 17:49:49
 */
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
   typescript: {
    ignoreBuildErrors: true, // 临时忽略 TypeScript 错误
  },
  eslint: {
    ignoreDuringBuilds: true, // 临时忽略 ESLint 错误
  },
};

export default nextConfig;
