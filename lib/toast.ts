/*
 * @Description: 全局 Toast 工具函数
 * @Author: linxu devinlin9679@gmail.com
 * @Date: 2025-10-30 16:05:27
 * @LastEditors: linxu devinlin9679@gmail.com
 * @LastEditTime: 2025-10-30 16:19:52
 */
// lib/toast.ts
import { useToast } from "./useToast";

export const toast = {
  success: (title: string, message: string, duration?: number) =>
    useToast.getState().addToast("success", title, message, duration),
  error: (title: string, message: string, duration?: number) =>
    useToast.getState().addToast("error", title, message, duration),
  warning: (title: string, message: string, duration?: number) =>
    useToast.getState().addToast("warning", title, message, duration),
  info: (title: string, message: string, duration?: number) =>
    useToast.getState().addToast("info", title, message, duration),
};

// 使用实例：
// toast.success("Pool 创建成功", "流动性已添加，交易已开启");
// toast.error("创建失败", "余额不足，请检查钱包");
// toast.warning("警告", "滑点过高，建议调整");
// toast.info("提示", "正在连接钱包，请稍候...");