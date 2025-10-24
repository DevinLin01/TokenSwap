/*
 * @Description: 价格计算工具
 * @Author: linxu devinlin9679@gmail.com
 * @Date: 2025-10-21 11:08:53
 * @LastEditors: linxu devinlin9679@gmail.com
 * @LastEditTime: 2025-10-21 11:11:00
 */
// utils/priceCalculation.ts
/**
 * 将价格转换为 sqrtPriceX96 格式
 * @param price 价格（token1/token0）
 * @returns sqrtPriceX96 值
 */
export function priceToSqrtPriceX96(price: number): bigint {
  const sqrtPrice = Math.sqrt(price);
  // 乘以 2^96 并取整
  return BigInt(Math.floor(sqrtPrice * 2 ** 96));
}

/**
 * 将 sqrtPriceX96 转换回价格
 * @param sqrtPriceX96 sqrtPriceX96 值
 * @returns 价格
 */
export function sqrtPriceX96ToPrice(sqrtPriceX96: bigint): number {
  const sqrtPrice = Number(sqrtPriceX96) / 2 ** 96;
  return sqrtPrice * sqrtPrice;
}
/**
 * @Description: 计算默认的 tick 范围（基于价格）
 * @param currentPrice 当前价格（token1/token0）
 * @param rangePercentage 价格范围百分比（默认10%）
 * @returns 包含 tickLower 和 tickUpper 的对象
 */
export function calculateDefaultTicks(currentPrice: number, rangePercentage: number = 10) {
  const tickSpacing = 60; // 对于0.3%费率的典型tick间距
  const price = Math.log(currentPrice);
  const range = price * (rangePercentage / 100);
  
  const tickLower = Math.floor((price - range) / Math.log(1.0001)) * tickSpacing;
  const tickUpper = Math.ceil((price + range) / Math.log(1.0001)) * tickSpacing;
  
  return { tickLower, tickUpper };
}