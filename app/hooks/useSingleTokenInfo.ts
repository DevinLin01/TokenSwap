/*
 * @Description: `获取多个代币的信息（名称、符号、小数位数、总供应量）`
 * @Author: linxu devinlin9679@gmail.com
 * @Date: 2025-10-27 09:34:03
 * @LastEditors: linxu devinlin9679@gmail.com
 * @LastEditTime: 2025-10-27 12:31:46
 */

import { useReadContracts } from 'wagmi';
import { erc20Abi } from 'viem';
import { useMemo } from 'react';

// 自定义 Hook
export const useTokenInfo = (address: string) => {
  const contracts = [
    { address: address as `0x${string}`, abi: erc20Abi, functionName: 'name' as const },
    { address: address as `0x${string}`, abi: erc20Abi, functionName: 'symbol' as const },
    { address: address as `0x${string}`, abi: erc20Abi, functionName: 'decimals' as const },
  ];

  const { data, isLoading, error } = useReadContracts({ contracts });

  const token = useMemo(() => {
    if (!data) return {};
      return {
        address,
        name: data[0]?.result as string || '',
        symbol: data[1]?.result as string || '',
        decimals: data[2]?.result as number || 18,
      };
  }, [data, address]);

  return { token, isLoading, error };
};

// 使用自定义 Hook
// const { token: uniToken, isLoading: isUniTokenLoading } = useTokenInfo(address);
