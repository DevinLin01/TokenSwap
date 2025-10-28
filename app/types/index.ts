/*
 * @Description: 类型定义
 * @Author: linxu devinlin9679@gmail.com
 * @Date: 2025-10-22 20:31:56
 * @LastEditors: linxu devinlin9679@gmail.com
 * @LastEditTime: 2025-10-28 16:30:07
 */
// types/index.ts
export interface PoolInfo {
  pool: string;
  token0: string;
  token1: string;
  index: number;
  fee: number;
  feeProtocol: number;
  tickLower: number;
  tickUpper: number;
  tick: number;
  sqrtPriceX96: string;
  liquidity: string;
}

export interface AddLiquidityForm {
  token0: string;
  token1: string;
  poolIndex: string;  // 用于 Select 组件
  amount0: string;
  amount1: string;
  recipient: string;
}

export interface TokenInfo {
  address: string;
  symbol: string;
  decimals: number;
  name: string;
}

export interface PoolGroup {
  token0: string;
  token1: string;
  pools: PoolInfo[];
}

export interface PositionInfo {
  id: string;
  owner: string;
  token0: string;
  token1: string;
  index: number;
  fee: number;
  liquidity: string;
  tickLower: number;
  tickUpper: number;
  tokensOwed0: string;
  tokensOwed1: string;
  feeGrowthInside0LastX128: string;
  feeGrowthInside1LastX128: string;
  status: 'Active' | 'Pending' | 'Closed';
}

export type Pair = {
  token0: string;
  token1: string;
}