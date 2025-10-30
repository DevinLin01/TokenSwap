/*
 * @Description: 
 * @Author: linxu devinlin9679@gmail.com
 * @Date: 2025-09-15 19:15:12
 * @LastEditors: linxu devinlin9679@gmail.com
 * @LastEditTime: 2025-10-30 16:04:58
 */

'use client'

import "./globals.css";

// 导入 RainbowKit 样式文件
import '@rainbow-me/rainbowkit/styles.css';
// 导入 RainbowKit 的默认配置和提供者组件
import { RainbowKitProvider, midnightTheme } from '@rainbow-me/rainbowkit';
import { WagmiProvider } from 'wagmi';
import config from './config';
import Header from "./components/Header";
import { motion } from "framer-motion";
import { usePathname } from "next/navigation"; // ← 关键
import ToastContainer from "./components/common/ToastContainer";

import { QueryClientProvider, QueryClient } from "@tanstack/react-query";

const queryClient = new QueryClient();

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname(); // 动态获取当前路径
  return (
    <html lang="en">
      <body>
        <WagmiProvider config={config}>
          <QueryClientProvider client={queryClient}>
            <RainbowKitProvider theme={midnightTheme()}>
              <Header />
              {/* 关键：用 motion.div 包裹 children */}
              <motion.main
                key={pathname}  // 路径变，key 变，motion 重新挂载
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3, ease: "easeInOut" }}
              >
                {children}
              </motion.main>
              {/* 全局 Toast */}
              <ToastContainer />
            </RainbowKitProvider>
          </QueryClientProvider>
        </WagmiProvider>
      </body>
    </html>
  )
}