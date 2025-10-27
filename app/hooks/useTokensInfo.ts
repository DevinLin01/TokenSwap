/*
 * @Description: `获取多个代币的信息（名称、符号、小数位数、总供应量）`
 * @Author: linxu devinlin9679@gmail.com
 * @Date: 2025-10-27 09:34:03
 * @LastEditors: linxu devinlin9679@gmail.com
 * @LastEditTime: 2025-10-27 10:45:38
 */

import { useReadContracts } from 'wagmi';
import { erc20Abi } from 'viem';
import { useMemo } from 'react';

// 自定义 Hook
export const useTokensInfo = (addresses: string[]) => {
  const contracts = addresses.flatMap(addr => [
    { address: addr as `0x${string}`, abi: erc20Abi, functionName: 'name' as const },
    { address: addr as `0x${string}`, abi: erc20Abi, functionName: 'symbol' as const },
    { address: addr as `0x${string}`, abi: erc20Abi, functionName: 'decimals' as const },
    // { address: addr as `0x${string}`, abi: erc20Abi, functionName: 'totalSupply' as const },
  ]);

  const { data, isLoading, error } = useReadContracts({ contracts });

  const tokensInfo = useMemo(() => {
    if (!data) return [];
    return addresses.map((address, index) => {
      const baseIndex = index * 3;
      return {
        address,
        name: data[baseIndex]?.result as string || '',
        symbol: data[baseIndex + 1]?.result as string || '',
        decimals: data[baseIndex + 2]?.result as number || 18,
        // totalSupply: data[baseIndex + 3]?.result as bigint || 0n,
      };
    });
  }, [data, addresses]);

  return { tokensInfo, isLoading, error };
};

// 使用自定义 Hook
// const { tokensInfo: uniTokens, isLoading: isUniTokensLoading } = useTokenInfo(uniqueTokenAddresses);