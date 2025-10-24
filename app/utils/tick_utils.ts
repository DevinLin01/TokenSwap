// tick_utils.ts
import { TickMath } from '@uniswap/v3-sdk';
import JSBI from 'jsbi';

// 对应 Uniswap V3 中的数学定义
const LOG_BASE = Math.log(1.0001);
// 常量定义
const MIN_TICK = -887272;
const MAX_TICK = 887272;

// // ✅ 1️⃣ price 转 tick
// export function priceToTick(price: number): number {
//   return Math.floor(Math.log(price) / LOG_BASE);
// }

// ✅ 1️⃣ price 转 tick
// export function priceToTick(price: number): number {
//   // 使用TickMath的getTickAtSqrtRatio方法进行精确计算
//   // 先将价格转换为sqrtPriceX96
//   const sqrtPriceX96 = Math.sqrt(price) * (2 ** 96);
//   return TickMath.getTickAtSqrtRatio(BigInt(Math.floor(sqrtPriceX96)));
// }

/**
 * 将价格转换为对应的tick值
 * @param price - 价格值
 * @returns 对应的tick值
 */
export function priceToTick(price: number): number {
  // 处理边界情况
  if (price <= 0) {
    throw new Error('价格必须大于0');
  }
  
  // 使用JSBI进行高精度计算
  const priceJSBI = JSBI.BigInt(Math.round(price * 1000000000000000000));
  const numerator = JSBI.BigInt(1000000000000000000);
  
  // 计算以2为底的对数（通过自然对数转换）
  const log2Price = Math.log2(price);
  const tick = Math.floor(log2Price * 2 ** 48) >> 0;
  
  // 确保tick在有效范围内
  return Math.max(MIN_TICK, Math.min(MAX_TICK, tick));
}

// // ✅ 2️⃣ tick 转 price
// export function tickToPrice(tick: number): number {
//   return Math.pow(1.0001, tick);
// }

// ✅ 2️⃣ tick 转 price
// export function tickToPrice(tick: number): number {
//   // 使用TickMath的getSqrtRatioAtTick方法获取精确的sqrtPriceX96
//   const sqrtRatioX96 = TickMath.getSqrtRatioAtTick(tick);
//   // 从sqrtPriceX96计算回price
//   const sqrtPrice = Number(sqrtRatioX96) / (2 ** 96);
//   return sqrtPrice * sqrtPrice;
// }

/**
 * 将tick值转换为对应的价格
 * @param tick - tick值
 * @returns 对应的价格值
 */
export function tickToPrice(tick: number): number {
  // 验证tick值在有效范围内
  if (tick < MIN_TICK || tick > MAX_TICK) {
    throw new Error(`Tick必须在${MIN_TICK}和${MAX_TICK}之间`);
  }
  
  // 计算价格 = 1.0001^tick
  return Math.pow(1.0001, tick);
}

// ✅ 3️⃣ 对齐 tickSpacing（必须为 tickSpacing 整倍数）精度不够
// export function alignToSpacing(tick: number, tickSpacing: number): number {
//   return Math.floor(tick / tickSpacing) * tickSpacing;
// }

/**
 * 将tick值对齐到指定的间距
 * @param tick - 原始tick值
 * @param tickSpacing - tick间距
 * @returns 对齐后的tick值
 */
export function alignToSpacing(tick: number, tickSpacing: number): number {
  if (tickSpacing <= 0) {
    throw new Error('tickSpacing必须大于0');
  }
  
  const alignedTick = Math.round(tick / tickSpacing) * tickSpacing;
  return Math.max(MIN_TICK, Math.min(MAX_TICK, alignedTick));
}

// ✅ 4️⃣ 综合计算 tickLower/tickUpper
export function computeTickRange({
  price,
  lowerPrice,
  upperPrice,
  tickSpacing
}: {
  price: number;
  lowerPrice: number;
  upperPrice: number;
  tickSpacing: number;
}) {
  const tickLowerRaw = priceToTick(lowerPrice);
  const tickUpperRaw = priceToTick(upperPrice);

  const tickLower = alignToSpacing(tickLowerRaw, tickSpacing);
  const tickUpper = alignToSpacing(tickUpperRaw, tickSpacing);

  // 验证逻辑
  if (tickUpper <= tickLower) {
    throw new Error('tickUpper 必须大于 tickLower');
  }

  return { tickLower, tickUpper };
}

// // ✅ 5️⃣ 计算 sqrtPriceX96（用于 createAndInitializePoolIfNecessary）
// export function priceToSqrtPriceX96(price: number): bigint {
//   const sqrtPrice = Math.sqrt(price);
//   const Q96 = 2 ** 96;
//   return BigInt(Math.floor(sqrtPrice * Q96));
// }

// ✅ 5️⃣ 计算 sqrtPriceX96（用于 createAndInitializePoolIfNecessary）
// export function priceToSqrtPriceX96(price: number): bigint {
//   // 使用TickMath的getSqrtRatioAtTick方法确保精度
//   const tick = priceToTick(price);
//   return TickMath.getSqrtRatioAtTick(tick);
// }

/**
 * 将价格转换为Q96格式的平方根价格
 * @param price - 价格值
 * @returns Q96格式的平方根价格（使用JSBI保持精度）
 */
export function priceToSqrtPriceX96(price: number): JSBI {
  try {
    const tick = priceToTick(price);
    return TickMath.getSqrtRatioAtTick(tick);
  } catch (error) {
    throw new Error(`转换价格到Q96格式失败: ${error instanceof Error ? error.message : '未知错误'}`);
  }
}


// 其他辅助函数可以根据需要添加


// 根据费率获取tickSpacing
export function getTickSpacing(fee: string): number {
  switch (fee) {
    case '100': return 1;
    case '500': return 10;
    case '3000': return 60;
    case '10000': return 200;
    default: return 60;
  }
}

// 根据费率获取feeTier
export function getFeeTier(fee: number): string {
  switch (fee) {
    case 100: return '0.01%';
    case 500: return '0.05%';
    case 3000: return '0.3%';
    case 10000: return '1%';
    default: return '0.3%';
  }
}

// 计算价格区间的百分比
export function calculatePriceRangePercentage(price: number, lowerPrice: number, upperPrice: number): {
  lowerPercent: number;
  upperPercent: number;
} {
  const lowerPercent = ((price - lowerPrice) / price) * 100;
  const upperPercent = ((upperPrice - price) / price) * 100;
  return { lowerPercent, upperPercent };
}

// 从百分比计算价格区间
export function calculatePriceFromPercentage(price: number, lowerPercent: number, upperPercent: number): {
  lowerPrice: number;
  upperPrice: number;
} {
  const lowerPrice = price * (1 - lowerPercent / 100);
  const upperPrice = price * (1 + upperPercent / 100);
  return { lowerPrice, upperPrice };
}

// 验证tick是否有效
export function isValidTick(tick: number): boolean {
  try {
    TickMath.getSqrtRatioAtTick(tick);
    return true;
  } catch {
    return false;
  }
}

/**
 * 验证tick值是否有效
 * @param tick - 要验证的tick值
 * @returns 是否有效
 */
// export function isValidTick(tick: number): boolean {
//   return Number.isInteger(tick) && tick >= MIN_TICK && tick <= MAX_TICK;
// }