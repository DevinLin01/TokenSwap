/*
 * @Description: 
 * @Author: linxu devinlin9679@gmail.com
 * @Date: 2025-10-30 16:01:54
 * @LastEditors: linxu devinlin9679@gmail.com
 * @LastEditTime: 2025-10-30 16:17:19
 */
// lib/useToast.ts
import { create } from "zustand";

type ToastType = "success" | "error" | "warning" | "info";

interface Toast {
  id: string;
  type: ToastType;
  title: string;
  message: string;
}

interface ToastStore {
  toasts: Toast[];
  addToast: (type: ToastType, title: string, message: string, duration?: number) => void;
  removeToast: (id: string) => void;
}

export const useToast = create<ToastStore>((set, get) => ({
  toasts: [],
  addToast: (type, title, message, duration = 3000) => {
    const id = Math.random().toString(36).substr(2, 9);
    set((state) => ({
      toasts: [...state.toasts, { id, type, title, message }],
    }));
    setTimeout(() => {
      get().removeToast(id);
    }, duration);
  },
  removeToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },
}));