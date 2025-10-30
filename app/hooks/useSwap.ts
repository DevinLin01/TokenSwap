// hooks/useSwap.ts
import { useState, useEffect, useCallback } from 'react';
import { useAccount, useBalance, useReadContract, useReadContracts, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseUnits, formatUnits, maxUint256, erc20Abi } from 'viem';
import SWAP_ROUTER_ABI from '../../contracts/abi/SwapRouter.json';
import POOL_MANAGER_ABI from '../../contracts/abi/PoolManager.json';
import { useTokenStore } from '../stores/tokenStore';
import { TokenInfo, PoolInfo } from '../types';

import { simulateContract } from 'viem/actions';
import { toast } from '@/lib/toast';


// ======================== 常量定义 ========================
const CONTRACT_ADDRESSES = {
  poolManager: process.env.NEXT_PUBLIC_POOLMANAGER as `0x${string}`,
  swapRouter: process.env.NEXT_PUBLIC_SWAPROUTER as `0x${string}`,
};

const NATIVE_TOKEN_ADDRESS = '0x0000000000000000000000000000000000000000';

// ======================== 类型定义 ========================
interface SwapState {
  fromToken: TokenInfo | null;
  toToken: TokenInfo | null;
  fromAmount: string;
  toAmount: string;
  slippage: number;
  isLoading: boolean;
  selectedPoolIndex: number | null;
}

// ======================== 主 Hook ========================
export function useSwap() {
  const { address, isConnected } = useAccount();
  const { tokens, tokensArray, getTokenDecimals } = useTokenStore();

  // -------------------- 1. 状态管理 --------------------
  const [state, setState] = useState<SwapState>({
    fromToken: null,
    toToken: null,
    fromAmount: '',
    toAmount: '',
    slippage: 0.5,
    isLoading: false,
    selectedPoolIndex: null,
  });

  const [selectedPool, setSelectedPool] = useState<PoolInfo | null>(null);

  // -------------------- 2. 初始化默认代币 --------------------
  useEffect(() => {
    if (Array.isArray(tokensArray) && tokensArray.length >= 2 && !state.fromToken && !state.toToken) {
      setState(prev => ({
        ...prev,
        fromToken: tokensArray[0],
        toToken: tokensArray[1],
      }));
    }
  }, [tokensArray, state.fromToken, state.toToken]);

  // ==================== 数据获取 ====================


  // 【数据1】获取所有池子信息
  const { data: allPools } = useReadContract({
    address: CONTRACT_ADDRESSES.poolManager,
    abi: POOL_MANAGER_ABI,
    functionName: 'getAllPools',
  });

  // 【数据2】获取用户代币余额
  const { data: fromTokenBalance } = useBalance({
    address: address,
    token: state.fromToken?.address !== NATIVE_TOKEN_ADDRESS
      ? state.fromToken?.address as `0x${string}`
      : undefined,
    query: {
      enabled: isConnected && !!state.fromToken
    },
  });

  const { data: toTokenBalance } = useBalance({
    address: address,
    token: state.toToken?.address !== NATIVE_TOKEN_ADDRESS
      ? state.toToken?.address as `0x${string}`
      : undefined,
    query: {
      enabled: isConnected && !!state.toToken
    },
  });

  // 【数据3】检查代币授权状态
  const { data: allowance } = useReadContract({
    address: state.fromToken?.address as `0x${string}`,
    abi: erc20Abi,
    functionName: 'allowance',
    args: [address!, CONTRACT_ADDRESSES.swapRouter],
    query: {
      enabled: isConnected &&
        !!state.fromToken &&
        state.fromToken.address !== NATIVE_TOKEN_ADDRESS
    },
  });

  // 【错误写法】计算 sqrtPriceLimitX96_，按不同情况考虑token0和token1的顺序
  // const getSqrtPriceLimitX96 = useCallback(() => {
  //   if (!selectedPool || !state.fromToken || !state.toToken) return BigInt(0);
  //   const sqrtPriceX96_Big = BigInt(selectedPool.sqrtPriceX96);
  //   const res = state.fromToken.address.toLowerCase() < state.toToken.address.toLowerCase()
  //     ? sqrtPriceX96_Big * BigInt(9) / BigInt(10)
  //     : ((BigInt(1) / sqrtPriceX96_Big) * BigInt(9) / BigInt(10));
  //   return res;
  // }, [selectedPool, state.fromToken, state.toToken]);

  // 你完全不需要去 1 / sqrtPriceX96，因为对于 swap 来说，方向只是 “价格往上或往下移动” 而已。
  const getSqrtPriceLimitX96 = useCallback(() => {
    if (!selectedPool || !state.fromToken || !state.toToken) return BigInt(0);

    const sqrtPriceX96_Big = BigInt(selectedPool.sqrtPriceX96);

    // 判断 swap 方向
    const zeroForOne =
      state.fromToken.address.toLowerCase() <
      state.toToken.address.toLowerCase();

    // zeroForOne => 价格下降, 取略小值; 反之略大值
    const delta = sqrtPriceX96_Big / BigInt(20); // ±5%
    const res = zeroForOne
      ? sqrtPriceX96_Big - delta
      : sqrtPriceX96_Big + delta;

    console.log('√ 当前sqrtPriceX96:', sqrtPriceX96_Big.toString());
    console.log('√ sqrtPriceLimitX96:', res.toString());
    return res;
  }, [selectedPool, state.fromToken, state.toToken]);


  // 【数据4】获取真实报价（调用合约）
  const { data: quoteData, refetch: refetchQuote, isLoading: quoteLoading, error } = useReadContract({
    address: CONTRACT_ADDRESSES.swapRouter,
    abi: SWAP_ROUTER_ABI,
    functionName: 'quoteExactInput',
    args: state.fromToken && state.toToken && state.fromAmount && state.selectedPoolIndex !== null
      ? [
        {
          tokenIn: state.fromToken.address as `0x${string}`,
          tokenOut: state.toToken.address as `0x${string}`,
          indexPath: [state.selectedPoolIndex],//需要过滤掉无效的池子
          amountIn: parseUnits(state.fromAmount, state.fromToken.decimals),
          // 踩坑了，这里不能一概传0，必须要根据当前价格计算一个合理的限制
          sqrtPriceLimitX96: getSqrtPriceLimitX96(), // ✅ 合理限制
        }
      ]
      : undefined,
    query: {
      enabled: !!state.fromToken &&
        !!state.toToken &&
        !!state.fromAmount &&
        parseFloat(state.fromAmount) > 0 &&
        state.selectedPoolIndex !== null,
    },
  });

  // ==================== 合约操作 ====================

  const { writeContract, data: txHash, error: writeError } = useWriteContract();

  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    hash: txHash,
  });

  // ==================== 业务逻辑 ====================

  // 【逻辑1】查找最佳池子。流动性最大的
  const findBestPool = useCallback((tokenA: string, tokenB: string): PoolInfo | null => {
    if (!allPools || !Array.isArray(allPools)) return null;

    // 排序代币地址（Uniswap 要求 token0 < token1）
    const [token0, token1] = tokenA.toLowerCase() < tokenB.toLowerCase()
      ? [tokenA, tokenB]
      : [tokenB, tokenA];

    let bestPool: PoolInfo | null = null;
    let maxLiquidity = BigInt(0);

    for (const pool of allPools as PoolInfo[]) {
      if (pool.token0.toLowerCase() === token0.toLowerCase() &&
        pool.token1.toLowerCase() === token1.toLowerCase()) {
        const liquidity = BigInt(pool.liquidity.toString());
        if (liquidity > maxLiquidity) {
          maxLiquidity = liquidity;
          bestPool = pool;
        }
      }
    }

    return bestPool;
  }, [allPools]);

  // 【逻辑2】自动选择最佳池子
  useEffect(() => {
    if (!state.fromToken || !state.toToken) return;

    const bestPool = findBestPool(state.fromToken.address, state.toToken.address);
    console.log('[001] bestPool', bestPool)

    if (bestPool) {
      setState(prev => ({
        ...prev,
        selectedPoolIndex: bestPool.index,
      }));
      setSelectedPool(bestPool);
    } else {
      setState(prev => ({
        ...prev,
        selectedPoolIndex: null,
        toAmount: '',
      }));
    }
  }, [state.fromToken, state.toToken, findBestPool]);

  // 【逻辑3】更新报价结果
  useEffect(() => {
    if (quoteData && state.toToken) {
      const amountOut = formatUnits(
        quoteData as bigint,
        state.toToken.decimals
      );
      setState(prev => ({
        ...prev,
        toAmount: parseFloat(amountOut).toFixed(6),
        isLoading: false,
      }));
    } else if (!state.fromAmount || parseFloat(state.fromAmount) <= 0) {
      setState(prev => ({
        ...prev,
        toAmount: '',
        isLoading: false,
      }));
    }
  }, [quoteData, state.toToken, state.fromAmount]);

  // 【逻辑4】输入金额变化时获取报价
  useEffect(() => {
    if (!state.fromAmount || parseFloat(state.fromAmount) <= 0) {
      setState(prev => ({ ...prev, toAmount: '', isLoading: false }));
      return;
    }

    setState(prev => ({ ...prev, }));

    const timeoutId = setTimeout(() => {
      refetchQuote();
    }, 500); // 防抖 500ms

    return () => clearTimeout(timeoutId);
  }, [state.fromAmount, state.selectedPoolIndex, refetchQuote]);

  // 【逻辑5】计算是否需要授权
  const needsApproval =
    state.fromToken?.address !== NATIVE_TOKEN_ADDRESS &&
    allowance !== undefined &&
    typeof allowance === 'bigint' &&
    parseFloat(state.fromAmount) > 0 &&
    state.fromToken &&
    allowance < parseUnits(state.fromAmount, state.fromToken.decimals);

  // ==================== 操作函数 ====================

  // 【操作1】设置输入金额
  const setFromAmount = useCallback((value: string) => {
    // 只允许数字和小数点
    if (!/^\d*\.?\d*$/.test(value)) return;

    setState(prev => ({
      ...prev,
      fromAmount: value,
    }));
  }, []);

  // 【操作2】设置代币
  const setFromToken = useCallback((token: TokenInfo) => {
    setState(prev => ({
      ...prev,
      fromToken: token,
      fromAmount: '',
      toAmount: '',
    }));
  }, []);

  const setToToken = useCallback((token: TokenInfo) => {
    setState(prev => ({
      ...prev,
      toToken: token,
      toAmount: '',
    }));
  }, []);

  // 【操作3】切换代币
  const switchTokens = useCallback(() => {
    setState(prev => ({
      ...prev,
      fromToken: prev.toToken,
      toToken: prev.fromToken,
      fromAmount: prev.toAmount,
      toAmount: prev.fromAmount,
    }));
  }, []);

  // 【操作4】设置最大金额
  const setMaxAmount = useCallback(() => {
    if (!fromTokenBalance) return;

    let maxAmount = parseFloat(formatUnits(
      fromTokenBalance.value,
      fromTokenBalance.decimals
    ));

    // 如果是原生代币，留一些作为 gas
    if (state.fromToken?.address === NATIVE_TOKEN_ADDRESS) {
      maxAmount = maxAmount * 0.99;
    }

    setState(prev => ({
      ...prev,
      fromAmount: maxAmount.toFixed(6),
    }));

    toast.warning("Warning", `You have set max amount to ${maxAmount.toFixed(6)}`);
  }, [fromTokenBalance, state.fromToken]);

  // 【操作5】设置滑点
  const setSlippage = useCallback((value: number) => {
    setState(prev => ({
      ...prev,
      slippage: value,
    }));
  }, []);

  // 【操作6】授权代币
  const approveToken = useCallback(async () => {
    if (!address || !state.fromToken || state.fromToken.address === NATIVE_TOKEN_ADDRESS) {
      return;
    }

    try {
      writeContract({
        address: state.fromToken.address as `0x${string}`,
        abi: erc20Abi,
        functionName: 'approve',
        args: [CONTRACT_ADDRESSES.swapRouter, maxUint256],
      });
    } catch (error) {
      toast.error("Error", "Authorization failed");
      console.error('授权失败:', error);
      throw error;
    }
  }, [address, state.fromToken, writeContract]);

  // 【操作7】执行交换
  const executeSwap = useCallback(async () => {
    if (!address ||
      !state.fromToken ||
      !state.toToken ||
      !state.fromAmount ||
      !state.toAmount ||
      state.selectedPoolIndex === null) {
      return;
    }

    try {
      const amountIn = parseUnits(state.fromAmount, state.fromToken.decimals);
      const amountOutMin = parseUnits(
        (parseFloat(state.toAmount) * (100 - state.slippage) / 100).toString(),
        state.toToken.decimals
      );

      const params = {
        tokenIn: state.fromToken.address as `0x${string}`,
        tokenOut: state.toToken.address as `0x${string}`,
        indexPath: [state.selectedPoolIndex],
        recipient: address as `0x${string}`,
        deadline: BigInt(Math.floor(Date.now() / 1000) + 20 * 60), // 20分钟
        amountIn: amountIn,
        // 这里是不是有了amountOutMinimum就可以将sqrtPriceLimitX96设置为0了？？实践证明是错误的，也不能为0，还要考虑token0和token1的顺序：sqrtPriceLimitX96 或者 1/sqrtPriceLimitX96
        amountOutMinimum: amountOutMin,
        sqrtPriceLimitX96: getSqrtPriceLimitX96(), // ✅ 合理限制
      };

      console.log('[swap params]', params)

      writeContract({
        address: CONTRACT_ADDRESSES.swapRouter,
        abi: SWAP_ROUTER_ABI,
        functionName: 'exactInput',
        args: [params],
        value: state.fromToken.address === NATIVE_TOKEN_ADDRESS ? amountIn : BigInt(0),
      });
    } catch (error) {
      toast.error("Error", "Transaction failed");
      console.error('交换失败:', error);
      throw error;
    }
  }, [address, state, writeContract]);

  // 【操作8】交易确认后重置
  useEffect(() => {
    if (isConfirmed) {
      setState(prev => ({
        ...prev,
        fromAmount: '',
        toAmount: '',
      }));
      toast.success("Success", "Transaction confirmed");
    }
  }, [isConfirmed]);

  // ==================== 辅助函数 ====================

  const formatBalance = useCallback((balance: string): string => {
    const num = parseFloat(balance);
    if (num === 0) return '0';
    if (num < 0.000001) return '<0.000001';
    return num.toFixed(6);
  }, []);

  const getExchangeRate = useCallback((): string => {
    if (!state.fromAmount || !state.toAmount ||
      parseFloat(state.fromAmount) === 0 ||
      parseFloat(state.toAmount) === 0) {
      return '0';
    }

    const rate = parseFloat(state.toAmount) / parseFloat(state.fromAmount);
    return rate.toFixed(6);
  }, [state.fromAmount, state.toAmount]);

  // ==================== 返回值 ====================
  return {
    // 状态
    fromToken: state.fromToken,
    toToken: state.toToken,
    fromAmount: state.fromAmount,
    toAmount: state.toAmount,
    slippage: state.slippage,
    isLoading: state.isLoading || isConfirming,
    isConnected,
    selectedPoolIndex: state.selectedPoolIndex,

    // 余额
    fromTokenBalance: fromTokenBalance
      ? formatUnits(fromTokenBalance.value, fromTokenBalance.decimals)
      : '0',
    toTokenBalance: toTokenBalance
      ? formatUnits(toTokenBalance.value, toTokenBalance.decimals)
      : '0',

    // 授权和交易状态
    needsApproval,
    isConfirmed,
    txHash,
    writeError,

    // 操作函数
    setFromToken,
    setToToken,
    setFromAmount,
    setSlippage,
    switchTokens,
    setMaxAmount,
    approveToken,
    executeSwap,

    // 辅助函数
    formatBalance,
    getExchangeRate,

    // 数据
    tokens,
    tokensArray,
    allPools: allPools as PoolInfo[] | undefined,
  };
}