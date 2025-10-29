/*
 * @Description: 
 * @Author: linxu devinlin9679@gmail.com
 * @Date: 2025-09-17 22:20:56
 * @LastEditors: linxu devinlin9679@gmail.com
 * @LastEditTime: 2025-10-29 21:29:20
 */
// components/Header.tsx
'use client'; // 如果需要在组件中使用 React 状态或事件处理，则需添加

import Link from 'next/link';
import { WalletConnect } from './RainbowKit';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';

export default function Header() {
  const pathname = usePathname();
  const [prevPath, setPrevPath] = useState(pathname);
  
  // 监听路径变化，用于动画过渡
  useEffect(() => {
    setPrevPath(pathname);
  }, [pathname]);
  
  // 根据当前路径判断是否为活动状态的辅助函数
  const isActive = (route: string) => pathname === route;
  
  return (
    <header className="flex items-center w-full px-4 py-3 bg-black shadow-sm">
      {/* Logo 部分，占据 1/4，使用 next/link 包裹以实现客户端导航 */}
      <div className="w-1/4 flex-shrink-0">
        <Link href="/" passHref>
          <h2
            className="text-2xl font-bold px-4 
             bg-gradient-to-t from-[#ffffff] via-[#777777] to-[#000000]
             bg-clip-text text-transparent"
          >
            MetaNodeSwap
          </h2>
        </Link>
      </div>

      {/* 空白占位，占据 1/4 */}
      <div className="w-1/4 hidden md:block"></div> {/* 中等屏幕及以上显示 */}

      {/* 导航栏，占据 1/4，居中对齐 */}
      <nav className="w-1/4 flex justify-center gap-x-6">
        {/* 使用自定义的导航链接组件，添加平滑过渡效果 */}
        {[
          { href: '/', label: 'Swap' },
          { href: '/pool', label: 'Pool' },
          { href: '/positions', label: 'Positions' },
          // { href: '/test', label: 'Pool_x' },
          // { href: '/swap', label: 'Swap_x' }
        ].map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            className={`px-2 py-2 font-bold relative overflow-hidden transition-all duration-300 ease-in-out ${isActive(href) ? 'text-gray-400' : 'text-white hover:text-gray-400'}`}
          >
            {label}
            {/* 下划线动画元素 */}
            <span 
              className={`absolute left-0 right-0 bottom-0 h-0.5 bg-gray-400 transform transition-all duration-300 ease-in-out ${isActive(href) ? 'scale-x-100 origin-center' : 'scale-x-0'}`}
            />
          </Link>
        ))}
      </nav>

      {/* WalletConnect 按钮，占据 1/4，右对齐 */}
      <div className="w-1/4 flex justify-end">
        <WalletConnect />
      </div>
    </header>
  );
}