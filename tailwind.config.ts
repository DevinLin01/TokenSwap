/*
 * @Description: 配置tailwindcss
 * @Author: linxu devinlin9679@gmail.com
 * @Date: 2025-10-20 21:25:45
 * @LastEditors: linxu devinlin9679@gmail.com
 * @LastEditTime: 2025-10-20 21:35:15
 */
import type { Config } from "tailwindcss"

const config: Config = {
  content: [
    "./pages/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./app/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
}

export default config

