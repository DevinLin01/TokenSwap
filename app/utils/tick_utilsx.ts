// 对应 Uniswap V3 中的数学定义
const LOG_BASE = Math.log(1.0001);
const Q96 = 2n ** 96n; // 使用BigInt确保精度

// ✅ 1️⃣ price 转 tick
export function priceToTick(price: number): number {
  return Math.floor(Math.log(price) / LOG_BASE);
}

// ✅ 2️⃣ tick 转 price
export function tickToPrice(tick: number): number {
  return Math.pow(1.0001, tick);
}

// ✅ 3️⃣ 对齐 tickSpacing（必须为 tickSpacing 整倍数）
export function alignToSpacing(tick: number, tickSpacing: number): number {
  return Math.floor(tick / tickSpacing) * tickSpacing;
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

// ✅ 5️⃣ 计算 sqrtPriceX96（用于 createAndInitializePoolIfNecessary）
export function priceToSqrtPriceX96(price: number): bigint {
  // 使用更精确的计算方法
  const sqrtPrice = Math.sqrt(price);
  return BigInt(Math.floor(sqrtPrice * Number(Q96)));
}

// 计算 sqrtPriceX96 转回 price
export function sqrtPriceX96ToPrice(sqrtPriceX96: bigint): number {
  const sqrtPrice = Number(sqrtPriceX96) / Number(Q96);
  return sqrtPrice * sqrtPrice;
}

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