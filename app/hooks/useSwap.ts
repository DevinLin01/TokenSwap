import { useState, useEffect, useCallback } from 'react';
import { useAccount, useBalance, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseUnits, formatUnits, maxUint256, erc20Abi } from 'viem';
import SWAP_ROUTER_ABI  from '../../contracts/abi/SwapRouter.json';
import POOL_MANAGER_ABI  from '../../contracts/abi/PoolManager.json';
import { TokenInfo } from '../types';

// 合约地址配置
const CONTRACT_ADDRESSES = {
  poolManager: process.env.NEXT_PUBLIC_POOLMANAGER as `0x${string}`, 
  swapRouter: process.env.NEXT_PUBLIC_SWAPROUTER as `0x${string}`, 
};

// 代币配置
const TOKENS = {
  ETH: {
    address: '0x0000000000000000000000000000000000000000',
    symbol: 'ETH',
    name: 'Ethereum',
    decimals: 18,
  },
  USDC: {
    address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
    symbol: 'USDC',
    name: 'USD Coin',
    decimals: 6,
  },
  USDT: {
    address: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
    symbol: 'USDT',
    name: 'Tether USD',
    decimals: 6,
  },
  DAI: {
    address: '0x6B175474E89094C44Da98b954EedeAC495271d0F',
    symbol: 'DAI',
    name: 'Dai Stablecoin',
    decimals: 18,
  },
};

export function useSwap() {
  const { address, isConnected } = useAccount();
  const { writeContract, data: hash, error: writeError } = useWriteContract();
  
  const [fromToken, setFromToken] = useState<TokenInfo>(TOKENS.ETH);
  const [toToken, setToToken] = useState<TokenInfo>(TOKENS.USDC);
  const [fromAmount, setFromAmount] = useState('');
  const [toAmount, setToAmount] = useState('');
  const [slippage, setSlippage] = useState(0.5);
  const [isLoading, setIsLoading] = useState(false);
  const [indexPath, setIndexPath] = useState<number[]>([0]);

  // 获取用户代币余额
  const { data: fromTokenBalance } = useReadContract({
    address: fromToken.address !== TOKENS.ETH.address ? fromToken.address as `0x${string}` : undefined,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: [address!],
    query: { enabled: isConnected && fromToken.address !== TOKENS.ETH.address },
  });

  const { data: toTokenBalance } = useReadContract({
    address: toToken.address !== TOKENS.ETH.address ? toToken.address as `0x${string}` : undefined,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: [address!],
    query: { enabled: isConnected && toToken.address !== TOKENS.ETH.address },
  });

  // 获取 ETH 余额 这个直接使用 wagmi 提供的 useBalance
  const { data: ethBalance } = useBalance({
    address: address!,
    query: { enabled: isConnected },
  });

  // 获取授权状态
  const { data: allowance } = useReadContract({
    address: fromToken.address !== TOKENS.ETH.address ? fromToken.address as `0x${string}` : undefined,
    abi: erc20Abi,
    functionName: 'allowance',
    args: [address!, CONTRACT_ADDRESSES.swapRouter as `0x${string}`],
    query: { enabled: isConnected && fromToken.address !== TOKENS.ETH.address },
  });

  // 获取所有池子信息
  const { data: allPools } = useReadContract({
    address: CONTRACT_ADDRESSES.poolManager as `0x${string}`,
    abi: POOL_MANAGER_ABI,
    functionName: 'getAllPools',
  });

  // 获取最佳池子索引
  useEffect(() => {
    if (!allPools || !Array.isArray(allPools) || !fromToken || !toToken) return;

    const sortTokens = (tokenA: string, tokenB: string): [string, string] => {
      const tokenALower = tokenA.toLowerCase();
      const tokenBLower = tokenB.toLowerCase();
      return tokenALower < tokenBLower ? [tokenA, tokenB] : [tokenB, tokenA];
    };

    const [token0, token1] = sortTokens(fromToken.address, toToken.address);
    
    let bestPool = null;
    let maxLiquidity = BigInt(0);

    for (const pool of allPools) {
      if (pool.token0 === token0 && pool.token1 === token1) {
        if (pool.liquidity > maxLiquidity) {
          maxLiquidity = pool.liquidity;
          bestPool = pool;
        }
      }
    }

    if (bestPool) {
      setIndexPath([bestPool.index]);
    }
  }, [allPools, fromToken, toToken]);

  // 获取报价，需要调用合约进行
  const getQuote = useCallback(async (amount: string) => {
    if (!amount || parseFloat(amount) <= 0 || !indexPath.length) {
      setToAmount('');
      return;
    }

    try {
      setIsLoading(true);
      
      // 这里模拟报价，实际应该调用 quoteExactInput
      // 注意: 由于 wagmi 的 useReadContract 对复杂参数支持有限，这里使用模拟数据
      const simulatedRate = fromToken.symbol === 'ETH' && toToken.symbol === 'USDC' ? 3000 : 
                           fromToken.symbol === 'USDC' && toToken.symbol === 'ETH' ? 0.000333 : 1;
      
      const estimatedAmount = parseFloat(amount) * simulatedRate;
      setToAmount(estimatedAmount.toFixed(6));
    } catch (error) {
      console.error('获取报价失败:', error);
      setToAmount('');
    } finally {
      setIsLoading(false);
    }
  }, [fromToken, toToken, indexPath]);

  // 当输入金额变化时获取报价
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      getQuote(fromAmount);
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [fromAmount, getQuote]);

  // 代币授权
  const approveToken = useCallback(async () => {
    if (!address || fromToken.address === TOKENS.ETH.address) return;

    try {
      writeContract({
        address: fromToken.address as `0x${string}`,
        abi: erc20Abi,
        functionName: 'approve',
        args: [CONTRACT_ADDRESSES.swapRouter as `0x${string}`, maxUint256],
      });
    } catch (error) {
      console.error('授权失败:', error);
    }
  }, [address, fromToken, writeContract]);

  const needsApproval = fromToken.address !== TOKENS.ETH.address && 
    allowance !== undefined && 
    typeof allowance === 'bigint' && 
    parseFloat(fromAmount) > 0 && 
    allowance < parseUnits(fromAmount, fromToken.decimals);

  // 执行交换
  const executeSwap = useCallback(async () => {
    if (!address || !fromAmount || !toAmount || !indexPath.length) return;

    try {
      setIsLoading(true);
      
      const amountIn = parseUnits(fromAmount, fromToken.decimals);
      const amountOutMin = parseUnits(
        (parseFloat(toAmount) * (100 - slippage) / 100).toString(),
        toToken.decimals
      );

      const params = {
        tokenIn: fromToken.address as `0x${string}`,
        tokenOut: toToken.address as `0x${string}`,
        indexPath: indexPath,
        recipient: address as `0x${string}`,
        deadline: BigInt(Math.floor(Date.now() / 1000) + 20 * 60), // 20分钟
        amountIn: amountIn,
        amountOutMinimum: amountOutMin,
        sqrtPriceLimitX96: BigInt(0),
      };

      writeContract({
        address: CONTRACT_ADDRESSES.swapRouter as `0x${string}`,
        abi: SWAP_ROUTER_ABI,
        functionName: 'exactInput',
        args: [params],
        value: fromToken.address === TOKENS.ETH.address ? amountIn : BigInt(0),
      });
    } catch (error) {
      console.error('交换失败:', error);
    } finally {
      setIsLoading(false);
    }
  }, [address, fromToken, toToken, fromAmount, toAmount, slippage, indexPath, writeContract]);

  // 监听交易状态
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    hash,
  });

  // 交易确认后重置状态
  useEffect(() => {
    if (isConfirmed) {
      setFromAmount('');
      setToAmount('');
    }
  }, [isConfirmed]);

  // 切换代币
  const switchTokens = useCallback(() => {
    setFromToken(toToken);
    setToToken(fromToken);
    setFromAmount(toAmount);
    setToAmount(fromAmount);
  }, [fromToken, toToken, fromAmount, toAmount]);

  // 设置最大金额
  const setMaxAmount = useCallback(() => {
    if (!isConnected) return;

    let balance;
    if (fromToken.address === TOKENS.ETH.address) {
      balance = ethBalance && typeof ethBalance === 'bigint' ? parseFloat(formatUnits(ethBalance, 18)) * 0.99 : 0; // 留一点 ETH 作为 gas
    } else {
      balance = fromTokenBalance && typeof fromTokenBalance === 'bigint' ? parseFloat(formatUnits(fromTokenBalance, fromToken.decimals)) : 0;
    }

    setFromAmount(balance.toString());
  }, [isConnected, fromToken, ethBalance, fromTokenBalance]);

  // 格式化余额显示
  const formatBalance = (balance: string) => {
    const num = parseFloat(balance);
    if (num === 0) return '0';
    if (num < 0.001) return '<0.001';
    return num.toFixed(6);
  };

  return {
    fromToken,
    setFromToken,
    toToken,
    setToToken,
    fromAmount,
    setFromAmount,
    toAmount,
    slippage,
    setSlippage,
    isLoading: isLoading || isConfirming,
    isConnected,
    fromTokenBalance: fromTokenBalance && typeof fromTokenBalance === 'bigint' ? formatUnits(fromTokenBalance, fromToken.decimals) : '0',
    toTokenBalance: toTokenBalance && typeof toTokenBalance === 'bigint' ? formatUnits(toTokenBalance, toToken.decimals) : '0',
    ethBalance: ethBalance && typeof ethBalance === 'bigint' ? formatUnits(ethBalance, 18) : '0',
    needsApproval,
    approveToken,
    executeSwap,
    switchTokens,
    setMaxAmount,
    isConfirmed,
    writeError,
    formatBalance,
    tokens: TOKENS,
  };
}