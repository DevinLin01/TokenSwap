/*
 * @Description: `获取多个代币的信息（名称、符号、小数位数、总供应量）`
 * @Author: linxu devinlin9679@gmail.com
 * @Date: 2025-10-27 09:34:03
 * @LastEditors: linxu devinlin9679@gmail.com
 * @LastEditTime: 2025-10-28 17:16:05
 */

import { useReadContract, useReadContracts } from 'wagmi';
import { erc20Abi } from 'viem';
import { useEffect, useMemo, useState } from 'react';
import { Pair, TokenInfo } from '../types/index';
import POOL_MANAGER_ABI from '../../contracts/abi/PoolManager.json'
import { useTokenStore } from '../stores/tokenStore';


// 自定义 Hook
export const useTokens = () => {

  const [uniqueTokenAddressArray, setUniqueTokenAddressArray] = useState<string[]>([])
  const { setTokens, setTokensArray } = useTokenStore(); // add


  // 1. 获取pairs
  const { data: pairs } = useReadContract({
    address: process.env.NEXT_PUBLIC_POOLMANAGER as `0x${string}`,
    abi: POOL_MANAGER_ABI,
    functionName: 'getPairs',
  });

  // 2. 从pairs中过滤出所有唯一的token地址
  useEffect(() => {
    if (pairs && Array.isArray(pairs)) {
      const tokens_ = new Set<string>();
      pairs.forEach((pair: Pair) => {
        tokens_.add(pair.token0);
        tokens_.add(pair.token1);
      });
      setUniqueTokenAddressArray(Array.from(tokens_));
    }
  }, [pairs])

  // 3. 为每个token地址创建合约调用
  const contracts = uniqueTokenAddressArray.flatMap(addr => [
    { address: addr as `0x${string}`, abi: erc20Abi, functionName: 'name' as const },
    { address: addr as `0x${string}`, abi: erc20Abi, functionName: 'symbol' as const },
    { address: addr as `0x${string}`, abi: erc20Abi, functionName: 'decimals' as const },
    // { address: addr as `0x${string}`, abi: erc20Abi, functionName: 'totalSupply' as const },
  ]);

  // 4. 执行合约调用，返回结果
  const { data, isLoading, error } = useReadContracts({ contracts });

  // 5. 处理合约调用结果，返回代币信息数组
  const tokens = useMemo(() => {
    if (!data) return [];
    return uniqueTokenAddressArray.map((address, index) => {
      const baseIndex = index * 3;
      return {
        address,
        name: data[baseIndex]?.result as string || '',
        symbol: data[baseIndex + 1]?.result as string || '',
        decimals: data[baseIndex + 2]?.result as number || 18,
        // totalSupply: data[baseIndex + 3]?.result as bigint || 0n,
      };
    });
  }, [data, uniqueTokenAddressArray]);

  // 6. 将获取到的tokens数组转换成符合TokenInfo格式的对象，并使用zustand存储到tokenStore中供全局使用
  useEffect(() => {
    if (tokens.length === 0) return;

    const tokenInfo: Record<string, TokenInfo> = {};
    tokens.forEach(token => {
      if (token && token.address) {
        const lowerAddr = token.address.toLowerCase();
        tokenInfo[lowerAddr] = {
          address: token.address,
          name: token.name || '',
          symbol: token.symbol || '',
          decimals: token.decimals || 18,
        };
      }
    });
    // 7. 更新tokenStore中的tokens状态，更新tokenStore中的tokensArray状态
    setTokensArray(tokens);
    setTokens(tokenInfo);
  }, [tokens, setTokens, setTokensArray]);

  return { tokens, isLoading, error };
};

// 注意区分从useTokens获取的tokens与从tokenStore中获取的tokens
/**
 * @description: `useTokens获取的tokens是实时更新的，而tokenStore中的tokens是持久化存储的，
 * 这意味着useTokens获取的tokens在页面刷新后会丢失，而tokenStore中的tokens会被保存下来，
 * 可以在其他组件中通过useTokenStore获取tokenStore中的tokens`
 * 
 * 二者的获取的数据结构分别为：
 * 
1、useTokens获取的tokens：
```typescript
{
  address: string;
  name: string;
  symbol: string;
  decimals: number;
}[]
```
2、tokenStore中的tokens：
```typescript
以address为key，TokenInfo为value的对象
Record<string, TokenInfo>
eg:
{
  '0x1c674bf0d074dc54bb13d1e6291c0ce88054c5b5':{address: '0x1C674bf0d074Dc54bb13D1e6291C0cE88054C5b5', name: 'MNTokenD', symbol: 'MNTD', decimals: 18}
  '0x6ad448bf2adbf3a7aa9bfe411ed908315566ae24':{address: '0x6ad448bF2AdbF3A7Aa9BfE411eD908315566aE24', name: 'MNTokenB', symbol: 'MNTB', decimals: 18}
}
```
备注：已经在useTokens中更新了tokenStore中的tokensArray状态，可以在其他组件中通过useTokenStore获取tokenStore中的tokensArray
 */
