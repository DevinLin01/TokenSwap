// components/AddLiquidity.tsx
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAccount, useBalance, useReadContract, useReadContracts, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Loader2, Plus, AlertCircle, CheckCircle2, RotateCcw, AlertCircleIcon, MessagesSquare } from 'lucide-react';
import { parseUnits, formatUnits, maxUint256, erc20Abi } from 'viem';
import JSBI from 'jsbi';
import { TickMath, encodeSqrtRatioX96 } from '@uniswap/v3-sdk';
import { Token, Price } from '@uniswap/sdk-core';
import POSITION_MANAGER_ABI from '../../../contracts/abi/PositionManager.json';
import POOL_MANAGER_ABI from '../../../contracts/abi/PoolManager.json';
import { PoolInfo, AddLiquidityForm, TokenInfo, PoolGroup } from '../../types/index';
import { useTokensInfo } from '../../hooks/useTokensInfo';
import { formatAddress } from '../../utils/tools';

// 合约地址和 ABI
const POSITION_MANAGER_ADDRESS = process.env.NEXT_PUBLIC_POSITIONMANAGER || '';

interface AddLiquidityProps {
    onSuccess?: () => void;
}
export default function AddLiquidity({ onSuccess }: AddLiquidityProps) {
    const { address, isConnected } = useAccount();
    const [formData, setFormData] = useState<AddLiquidityForm>({
        token0: '',
        token1: '',
        poolIndex: '',
        amount0: '',
        amount1: '',
        recipient: address || ''
    });
    const [pools, setPools] = useState<PoolInfo[]>([]);
    const [poolGroups, setPoolGroups] = useState<PoolGroup[]>([]);
    const [tokens, setTokens] = useState<Record<string, TokenInfo>>({});
    const [isLoadingPools, setIsLoadingPools] = useState(false);
    const [isLoadingTokens, setIsLoadingTokens] = useState(false);
    const [mintHash, setMintHash] = useState<`0x${string}` | null>(null);
    const [isMintLoading, setIsMintLoading] = useState(false);
    const [mintError, setMintError] = useState<string | null>(null);
    const [currentStep, setCurrentStep] = useState<'idle' | 'approving' | 'minting'>('idle');
    const [approvalHashes, setApprovalHashes] = useState<`0x${string}`[]>([]);
    const [selectedTokenPair, setSelectedTokenPair] = useState<string>('');
    const [uniqueTokenAddresses, setUniqueTokenAddresses] = useState<string[]>([]);

    // 获取池子列表
    const { data: poolsData, isLoading: isPoolsLoading } = useReadContract({
        address: process.env.NEXT_PUBLIC_POOLMANAGER as `0x${string}`,
        abi: POOL_MANAGER_ABI,
        functionName: 'getAllPools',
    });

    // 获取交易对列表
    const { data: pairsData } = useReadContract({
        address: process.env.NEXT_PUBLIC_POOLMANAGER as `0x${string}`,
        abi: POOL_MANAGER_ABI,
        functionName: 'getPairs',
    });

    // 设置池子数据并分组
    useEffect(() => {
        if (poolsData) {
            console.log('Fetched poolsData data:', poolsData);
            const pools_ = poolsData as PoolInfo[];
            setPools(pools_);

            // 按交易对分组池子
            const groups: Record<string, PoolInfo[]> = {};
            pools_.forEach(pool => {
                const key = `${pool.token0}-${pool.token1}`;
                if (!groups[key]) {
                    groups[key] = [];
                }
                groups[key].push(pool);
            });

            console.log('[1] 中间变量 Grouped pools:', groups);

            // 转换为 PoolGroup 数组
            const poolGroups_ = Object.entries(groups).map(([key, poolList]) => ({
                token0: poolList[0].token0,
                token1: poolList[0].token1,
                pools: poolList.sort((a, b) => a.fee - b.fee) // 按费率排序
            }));

            console.log('[2] state变量 Pool groups:', poolGroups_);

            setPoolGroups(poolGroups_);
            setIsLoadingPools(false);
        }
    }, [poolsData]);

    // 使用自定义hook获取代币信息(直接从store中获取，不要重复操作了，一会修改代码)
    const { tokensInfo: uniTokens, isLoading: isUniTokensLoading } = useTokensInfo(uniqueTokenAddresses);
    console.log('[222] uniTokens:', uniTokens);

    // 1
    // 1. 设置 uniqueTokenAddresses
    useEffect(() => {
        if (!pairsData || pools.length === 0) return;

        const tokenAddresses = new Set<string>();
        pools.forEach(pool => {
            tokenAddresses.add(pool.token0);
            tokenAddresses.add(pool.token1);
        });

        const addresses = Array.from(tokenAddresses).filter(addr => addr !== '0x0000000000000000000000000000000000000000');
        setUniqueTokenAddresses(addresses);
        console.log('[3] Set uniqueTokenAddresses:', addresses);
    }, [pairsData, pools]);

    //2
    // 2. 当 uniTokens 更新时设置 tokens
    useEffect(() => {
        if (uniTokens.length === 0) {
            console.log('[4] uniTokens is empty, skipping');
            return;
        }

        console.log('[4] Processing uniTokens:', uniTokens);

        const tokenInfo: Record<string, TokenInfo> = {};

        uniTokens.forEach(token => {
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

        console.log('[56] Setting tokens:', tokenInfo);
        setTokens(tokenInfo);
    }, [uniTokens]); // 关键：监听 uniTokens 的变化

    // 获取选中的池子信息
    const selectedPool = pools.find(pool => pool.pool === formData.poolIndex);
    console.log('[5] Selected pool:', selectedPool);

    // 获取当前选中的交易对组 -->selectedTokenPair是state变量，用户选择交易对时会改变这个state，故selectedGroup也会跟着变化
    const selectedGroup = poolGroups.find(group =>
        `${group.token0}-${group.token1}` === selectedTokenPair
    );
    console.log('[6] Selected group:', selectedGroup);

    // 当选择交易对时，自动设置 token0 和 token1 以及默认选择第一个池子
    useEffect(() => {
        if (selectedGroup) {
            setFormData(prev => ({
                ...prev,
                token0: selectedGroup.token0,
                token1: selectedGroup.token1,
                poolIndex: selectedGroup.pools[0].pool //（默认选择第一个池子）
            }));
        }
    }, [selectedGroup]);

    // 当选择池子时，自动设置 token0 和 token1 （用户选择交易对时，已经默认选择第一个池子了，这里的代码应该是多余了）
    useEffect(() => {
        if (selectedPool) {
            setFormData(prev => ({
                ...prev,
                token0: selectedPool.token0,
                token1: selectedPool.token1
            }));
        }
    }, [selectedPool]);

    // 获取用户token0余额
    const { data: token0Balance } = useBalance({
        address,
        token: formData.token0 && formData.token0 !== '0x0000000000000000000000000000000000000000' ? formData.token0 as `0x${string}` : undefined,
    });
    // 获取用户token1余额
    const { data: token1Balance } = useBalance({
        address,
        token: formData.token1 && formData.token1 !== '0x0000000000000000000000000000000000000000' ? formData.token1 as `0x${string}` : undefined,
    });
    // 调用合约写入函数
    const { writeContract, data: writeData, isPending: isWritePending } = useWriteContract();

    // 根据地址获取代币小数位的函数
    const getTokenDecimals = (address: string): number => {
        if (address === '0x0000000000000000000000000000000000000000') {
            return 18; // ETH decimals
        }
        const token = tokens[address.toLowerCase()];
        return token ? token.decimals : 18;
    };

    // 检查授权状态
    const { data: allowanceData } = useReadContracts({
        contracts: [
            {
                address: formData.token0 as `0x${string}`,
                abi: erc20Abi,
                functionName: 'allowance',
                args: [address as `0x${string}`, POSITION_MANAGER_ADDRESS as `0x${string}`],
            },
            {
                address: formData.token1 as `0x${string}`,
                abi: erc20Abi,
                functionName: 'allowance',
                args: [address as `0x${string}`, POSITION_MANAGER_ADDRESS as `0x${string}`],
            }
        ],
        query: {
            enabled: !!address && !!formData.token0 && !!formData.token1 &&
                formData.token0 !== '0x0000000000000000000000000000000000000000' &&
                formData.token1 !== '0x0000000000000000000000000000000000000000'
        }
    });

    console.log('[7] Allowance data:', allowanceData);

    // 计算需要的授权额度(只要授权过一次就行了，一次授权就是最高额度授权了)
    const needsApproval = {
        token0: formData.token0 !== '0x0000000000000000000000000000000000000000' && formData.amount0 &&
            allowanceData?.[0]?.result && allowanceData[0].result < parseUnits(formData.amount0, getTokenDecimals(formData.token0)),
        token1: formData.token1 !== '0x0000000000000000000000000000000000000000' && formData.amount1 &&
            allowanceData?.[1]?.result && allowanceData[1].result < parseUnits(formData.amount1, getTokenDecimals(formData.token1))
    };

    console.log('[8] Needs approval:', needsApproval);

    // 监听mint函数返回的状态对象
    const { isLoading: isTxLoading, isSuccess: isTxSuccess, error: txError } = useWaitForTransactionReceipt({
        hash: mintHash as `0x${string}`,
    });

    // 监听approval函数授权write的状态对象
    const { isLoading: isApprovalLoading, isSuccess: isApprovalSuccess } = useWaitForTransactionReceipt({
        hash: approvalHashes[approvalHashes.length - 1],
    });

    // 监听写入结果
    useEffect(() => {
        console.log('[9] Write data changed:', writeData, 'Current step:', currentStep);
        if (writeData) {
            if (currentStep === 'approving') {
                setApprovalHashes(prev => [...prev, writeData]);
            } else if (currentStep === 'minting') {
                setMintHash(writeData);
                setIsMintLoading(false);
                setCurrentStep('idle');
            }
        }
    }, [writeData, currentStep]);

    // 当授权成功时，继续下一步
    useEffect(() => {
        if (isApprovalSuccess && currentStep === 'approving') {
            // 检查是否还有需要授权的代币
            if (needsApproval.token0 || needsApproval.token1) {
                // 继续授权下一个代币
                handleAutoApprove();
            } else {
                // 所有授权完成，开始添加流动性
                setCurrentStep('minting');
                executeMint();
            }
        }
    }, [isApprovalSuccess, currentStep, needsApproval]);

    // 监听添加流动性成功后调用回调函数
    useEffect(() => {
        if (isTxSuccess && onSuccess) {
            onSuccess();
        }
    }, [isTxSuccess, onSuccess]);

    // 自动授权处理(首次授权需要在metamask钱包中确认)
    const handleAutoApprove = useCallback(() => {
        if (needsApproval.token0) {
            // 授权 token0
            writeContract({
                address: formData.token0 as `0x${string}`,
                abi: erc20Abi,
                functionName: 'approve',
                args: [
                    POSITION_MANAGER_ADDRESS as `0x${string}`,
                    maxUint256
                ],
            });
        } else if (needsApproval.token1) {
            // 授权 token1
            writeContract({
                address: formData.token1 as `0x${string}`,
                abi: erc20Abi,
                functionName: 'approve',
                args: [
                    POSITION_MANAGER_ADDRESS as `0x${string}`,
                    maxUint256
                ],
            });
        }
    }, [needsApproval, formData.token0, formData.token1, writeContract]);

    // 执行添加流动性
    const executeMint = useCallback(() => {
        if (!address || !formData.amount0 || !formData.amount1 || !selectedPool) return;

        const param = {
            token0: formData.token0 as `0x${string}`,
            token1: formData.token1 as `0x${string}`,
            index: selectedPool.index, // 使用池子的 index 而不是 pool 地址
            amount0Desired: parseUnits(formData.amount0, getTokenDecimals(formData.token0)),
            amount1Desired: parseUnits(formData.amount1, getTokenDecimals(formData.token1)),
            recipient: (formData.recipient || address) as `0x${string}`,
            deadline: BigInt(Math.floor(Date.now() / 1000) + 60 * 20) // 20分钟  https://x.com/i/grok?conversation=1981276287672221709
        };

        console.log('Add liquidity params:', param);

        try {
            writeContract({
                address: POSITION_MANAGER_ADDRESS as `0x${string}`,
                abi: POSITION_MANAGER_ABI,
                functionName: 'mint',
                args: [param]
            });
        } catch (error) {
            console.error('Add liquidity failed:', error);
            setMintError('添加流动性失败');
            setIsMintLoading(false);
            setCurrentStep('idle');
        }
    }, [address, formData, selectedPool, writeContract]);

    // 添加流动性交易 - 自动处理授权
    const handleAddLiquidity = async () => {
        if (!address || !formData.amount0 || !formData.amount1 || !selectedPool) {
            return;
        }

        setIsMintLoading(true);
        setMintError(null);
        setApprovalHashes([]);

        // 检查是否需要授权
        if (needsApproval.token0 || needsApproval.token1) {
            setCurrentStep('approving');
            handleAutoApprove();
        } else {
            setCurrentStep('minting');
            executeMint();
        }
    };

    // 输入框变化
    const handleInputChange = (field: keyof AddLiquidityForm, value: string) => {
        setFormData(prev => ({
            ...prev,
            [field]: value
        }));

        // 实时计算另一个代币的数量
        if (selectedPool && (field === 'amount0' || field === 'amount1')) {
            calculateOtherAmount(field, value);
        }
    };

    // 根据地址获取代币符号的函数
    const getTokenSymbol = (address: string): string => {
        if (address === '0x0000000000000000000000000000000000000000') {
            return 'ETH';
        }
        const token = tokens[address.toLowerCase()];
        return token ? token.symbol : `${address.slice(0, 6)}...${address.slice(-4)}`;
    };

    // 根据地址获取代币名称的函数
    const getTokenName = (address: string): string => {
        if (address === '0x0000000000000000000000000000000000000000') {
            return 'Ethereum';
        }
        const token = tokens[address.toLowerCase()];
        return token ? token.name : 'Unknown Token';
    };

    // 创建 Uniswap Token 对象 --> chainId = 1这里写死了chainId，需要改成动态获取当前区块链id --> getCurrentChainId()
    // 这个是为了使用@uniswap/sdk-core来计算token价格比例，并无他用
    const createToken = (address: string, chainId = 1): Token => {
        return new Token(
            chainId,
            address,
            getTokenDecimals(address),
            getTokenSymbol(address),
            getTokenName(address)
        );
    };

    // 计算兑换比例 - 使用 JSBI 保证精度
    // const calculateExchangeRate = useCallback((): { token0ToToken1: string, token1ToToken0: string } => {
    //     if (!selectedPool || !selectedPool.sqrtPriceX96) return { token0ToToken1: '0', token1ToToken0: '0' };

    //     try {
    //         const token0 = createToken(selectedPool.token0);
    //         const token1 = createToken(selectedPool.token1);

    //         // 使用 JSBI 处理大数计算
    //         const sqrtPriceX96 = JSBI.BigInt(selectedPool.sqrtPriceX96);
    //         const Q96 = JSBI.exponentiate(JSBI.BigInt(2), JSBI.BigInt(96));

    //         // 计算价格: price = (sqrtPriceX96 / Q96) ^ 2
    //         const ratio = JSBI.divide(sqrtPriceX96, Q96);
    //         const ratioSquared = JSBI.multiply(ratio, ratio);

    //         // 调整小数位数差异
    //         const decimalsDifference = JSBI.BigInt(10 ** Math.abs(token0.decimals - token1.decimals));

    //         let price0, price1;

    //         if (token0.decimals >= token1.decimals) {
    //             price0 = JSBI.divide(ratioSquared, decimalsDifference);
    //             price1 = JSBI.divide(decimalsDifference, ratioSquared);
    //         } else {
    //             price0 = JSBI.multiply(ratioSquared, decimalsDifference);
    //             price1 = JSBI.divide(JSBI.BigInt(1), JSBI.multiply(ratioSquared, decimalsDifference));
    //         }

    //         // 转换为可读格式
    //         const price0Number = Number(price0.toString()) / (10 ** (token1.decimals - token0.decimals));
    //         const price1Number = Number(price1.toString()) / (10 ** (token0.decimals - token1.decimals));

    //         return {
    //             token0ToToken1: price0Number.toFixed(6),
    //             token1ToToken0: price1Number.toFixed(6)
    //         };
    //     } catch (error) {
    //         console.error('Error calculating exchange rate:', error);
    //         return { token0ToToken1: '0', token1ToToken0: '0' };
    //     }
    // }, [selectedPool, tokens]);

    // 计算兑换比例 - 使用 JSBI 保证精度
    // const calculateExchangeRate = useCallback((): { token0ToToken1: string, token1ToToken0: string } => {
    //     if (!selectedPool || !selectedPool.sqrtPriceX96) return { token0ToToken1: '0', token1ToToken0: '0' };

    //     try {
    //         const token0 = createToken(selectedPool.token0);
    //         const token1 = createToken(selectedPool.token1);

    //         // 确保 sqrtPriceX96 以字符串形式传递，避免数字精度丢失
    //         const sqrtPriceX96Str = selectedPool.sqrtPriceX96.toString();
    //         const sqrtPriceX96 = JSBI.BigInt(sqrtPriceX96Str);
    //         const Q96 = JSBI.exponentiate(JSBI.BigInt(2), JSBI.BigInt(96));

    //         // 计算价格: price = (sqrtPriceX96 / Q96) ^ 2
    //         const ratio = JSBI.divide(sqrtPriceX96, Q96);
    //         const ratioSquared = JSBI.multiply(ratio, ratio);

    //         // 调整小数位数差异
    //         const decimalsDiff = Math.abs(token0.decimals - token1.decimals);
    //         const decimalsFactor = JSBI.BigInt(10 ** decimalsDiff);

    //         let price0, price1;

    //         if (token0.decimals >= token1.decimals) {
    //             price0 = JSBI.divide(ratioSquared, decimalsFactor);
    //             // 计算倒数价格
    //             const price1Numerator = JSBI.multiply(decimalsFactor, Q96);
    //             const price1Denominator = JSBI.multiply(sqrtPriceX96, sqrtPriceX96);
    //             price1 = JSBI.divide(price1Numerator, price1Denominator);
    //         } else {
    //             price0 = JSBI.multiply(ratioSquared, decimalsFactor);
    //             // 计算倒数价格
    //             const price1Numerator = JSBI.BigInt(1);
    //             const price1Denominator = JSBI.multiply(ratioSquared, decimalsFactor);
    //             price1 = JSBI.divide(price1Numerator, price1Denominator);
    //         }

    //         // 转换为可读格式，使用更安全的方式处理大数
    //         const formatPrice = (price: JSBI, decimals: number): string => {
    //             try {
    //                 // 将价格转换为浮点数，但使用更安全的方法
    //                 const priceStr = price.toString();
    //                 if (priceStr.length > 15) {
    //                     // 对于非常大的数字，使用科学计数法或简化显示
    //                     const num = Number(priceStr) / (10 ** decimals);
    //                     return num.toExponential(6);
    //                 } else {
    //                     const num = Number(priceStr) / (10 ** decimals);
    //                     return num.toFixed(6);
    //                 }
    //             } catch (error) {
    //                 console.error('Error formatting price:', error);
    //                 return '0';
    //             }
    //         };

    //         return {
    //             token0ToToken1: formatPrice(price0, token1.decimals - token0.decimals),
    //             token1ToToken0: formatPrice(price1, token0.decimals - token1.decimals)
    //         };
    //     } catch (error) {
    //         console.error('Error calculating exchange rate:', error);
    //         return { token0ToToken1: '0', token1ToToken0: '0' };
    //     }
    // }, [selectedPool]);

    // 计算兑换比例 - 使用 Uniswap SDK 方法
    const calculateExchangeRate = useCallback((): { token0ToToken1: string, token1ToToken0: string } => {
        if (!selectedPool || !selectedPool.sqrtPriceX96) return { token0ToToken1: '0', token1ToToken0: '0' };

        try {
            const token0 = createToken(selectedPool.token0);
            const token1 = createToken(selectedPool.token1);

            console.log('[10] Calculating exchange rate for tokens:', token0, token1);

            // 使用 Uniswap SDK 的价格计算
            const sqrtPriceX96 = JSBI.BigInt(selectedPool.sqrtPriceX96.toString());

            // 计算价格比例
            const price = JSBI.toNumber(sqrtPriceX96) ** 2 / (2 ** 192);

            // 根据代币小数位数调整价格
            const decimalsAdjustment = 10 ** (token0.decimals - token1.decimals);
            const token0ToToken1Price = price * decimalsAdjustment;
            const token1ToToken0Price = 1 / token0ToToken1Price;

            return {
                // 这里需要toFixed(6)来限制小数位数吗？会不会影响精度？
                // 答案：不会影响精度，只是为了显示时限制小数位数
                token0ToToken1: token0ToToken1Price.toFixed(6),
                token1ToToken0: token1ToToken0Price.toFixed(6)
            };
        } catch (error) {
            console.error('Error calculating exchange rate:', error);
            return { token0ToToken1: '0', token1ToToken0: '0' };
        }
    }, [selectedPool]);

    const exchangeRates = calculateExchangeRate();

    // 计算另一个代币的数量 - 使用 JSBI 保证精度
    const calculateOtherAmount = useCallback((changedField: 'amount0' | 'amount1', value: string) => {
        if (!selectedPool || !value) return;

        try {
            if (changedField === 'amount0') {
                // 计算 token1 数量
                const amount0 = parseFloat(value);
                if (!isNaN(amount0) && amount0 > 0) {
                    // 使用 JSBI 进行精确计算
                    const amount0JSBI = JSBI.BigInt(parseUnits(value, getTokenDecimals(selectedPool.token0)).toString());
                    const rateJSBI = JSBI.BigInt(Math.floor(parseFloat(exchangeRates.token0ToToken1) * 1e6));

                    const amount1JSBI = JSBI.divide(
                        JSBI.multiply(amount0JSBI, rateJSBI),
                        JSBI.BigInt(1e6)
                    );

                    const amount1 = formatUnits(BigInt(amount1JSBI.toString()), getTokenDecimals(selectedPool.token1));

                    setFormData(prev => ({
                        ...prev,
                        amount1: parseFloat(amount1).toFixed(6)
                    }));
                } else {
                    setFormData(prev => ({
                        ...prev,
                        amount1: ''
                    }));
                }
            } else {
                // 计算 token0 数量
                const amount1 = parseFloat(value);
                if (!isNaN(amount1) && amount1 > 0) {
                    // 使用 JSBI 进行精确计算
                    const amount1JSBI = JSBI.BigInt(parseUnits(value, getTokenDecimals(selectedPool.token1)).toString());
                    const rateJSBI = JSBI.BigInt(Math.floor(parseFloat(exchangeRates.token1ToToken0) * 1e6));

                    const amount0JSBI = JSBI.divide(
                        JSBI.multiply(amount1JSBI, rateJSBI),
                        JSBI.BigInt(1e6)
                    );

                    const amount0 = formatUnits(BigInt(amount0JSBI.toString()), getTokenDecimals(selectedPool.token0));

                    setFormData(prev => ({
                        ...prev,
                        amount0: parseFloat(amount0).toFixed(6)
                    }));
                } else {
                    setFormData(prev => ({
                        ...prev,
                        amount0: ''
                    }));
                }
            }
        } catch (error) {
            console.error('Error calculating other amount:', error);
        }
    }, [selectedPool, calculateExchangeRate]);

    // 将 tick 转换为实际价格 - 使用 JSBI 保证精度
    // const tickToPrice = useCallback((tick: number, isToken0ToToken1 = true): string => {
    //     try {
    //         const sqrtPriceX96 = TickMath.getSqrtRatioAtTick(tick);
    //         const sqrtPriceJSBI = JSBI.BigInt(sqrtPriceX96.toString());
    //         const Q96 = JSBI.exponentiate(JSBI.BigInt(2), JSBI.BigInt(96));

    //         // price = (sqrtPriceX96 / Q96) ^ 2
    //         const ratio = JSBI.divide(sqrtPriceJSBI, Q96);
    //         const price = JSBI.multiply(ratio, ratio);

    //         if (isToken0ToToken1) {
    //             return Number(price.toString()).toFixed(6);
    //         } else {
    //             const inversePrice = JSBI.divide(JSBI.BigInt(1), price);
    //             return Number(inversePrice.toString()).toFixed(6);
    //         }
    //     } catch (error) {
    //         console.error('Error converting tick to price:', error);
    //         return '0';
    //     }
    // }, []);

    // 将 tick 转换为实际价格 - 简化版本避免大数问题
    const tickToPrice = useCallback((tick: number, isToken0ToToken1 = true): string => {
        try {
            // 直接使用 tick 计算价格，避免使用 JSBI 处理大数
            const price = 1.0001 ** tick;

            if (isToken0ToToken1) {
                return price.toFixed(6);
            } else {
                return (1 / price).toFixed(6);
            }
        } catch (error) {
            console.error('Error converting tick to price:', error);
            return '0';
        }
    }, []);


    // 重置表单
    const handleReset = () => {
        setFormData({
            token0: '',
            token1: '',
            poolIndex: '',
            amount0: '',
            amount1: '',
            recipient: address || ''
        });
        setSelectedTokenPair('');
        setMintHash(null);
        setMintError(null);
        setCurrentStep('idle');
        setApprovalHashes([]);
    };

    // 格式化balance显示
    const formatBalance = (balance: any) => {
        return balance ? parseFloat(formatUnits(balance.value, balance.decimals)).toFixed(6) : '0';
    };

    // 获取当前操作状态文本(用于显示“添加流动性”按钮的文本，根据不同状态来展示不同的文字)
    const getOperationText = () => {
        if (currentStep === 'approving') {
            const approvedCount = approvalHashes.length;
            const totalToApprove = (needsApproval.token0 ? 1 : 0) + (needsApproval.token1 ? 1 : 0);
            return `授权代币中... (${approvedCount}/${totalToApprove})`;
        } else if (currentStep === 'minting') {
            return '添加流动性中...';
        } else if (isMintLoading || isWritePending) {
            return '确认中...';
        }
        return '添加流动性';
    };

    if (!isConnected) {
        return (
            <Card className="w-full max-w-2xl mx-auto">
                <CardHeader>
                    <CardTitle>提示：</CardTitle>
                    <CardDescription>
                        {/* 连接钱包以添加流动性 */}
                        <Alert variant="destructive">
                            <AlertCircleIcon />
                            <AlertTitle>当前钱包未连接！请先连接钱包！</AlertTitle>
                        </Alert>
                    </CardDescription>
                </CardHeader>
            </Card>
        );
    }

    return (
        <div className="w-full max-w-2xl mx-auto space-y-6">
            <Card>
                <CardHeader >
                    <CardTitle className="flex items-center gap-2">
                        <MessagesSquare className="h-6 w-6" />
                        操作指引
                    </CardTitle>
                    <CardDescription>
                        请先选择交易对已进行后续添加流动性操作！
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    {/* 交易对选择 */}
                    <div className="space-y-2">
                        <Label htmlFor="tokenPair">选择交易对</Label>
                        <Select
                            value={selectedTokenPair}
                            onValueChange={setSelectedTokenPair}
                            disabled={isLoadingPools || isLoadingTokens}
                        >
                            <SelectTrigger className="w-full cursor-pointer">
                                <SelectValue placeholder="请选择......" />
                            </SelectTrigger>
                            <SelectContent>
                                {poolGroups.map(group => (
                                    <SelectItem
                                        key={`${group.token0}-${group.token1}-${group.pools[0].fee}`}  // 组合多个属性确保唯一性
                                        value={`${group.token0}-${group.token1}`}
                                        className='cursor-pointer'
                                    >
                                        <div className="flex items-center justify-between w-full">
                                            <span>
                                                <span className='text-xs font-bold'>{getTokenSymbol(group.token0)} / {getTokenSymbol(group.token1)}</span>
                                                <span className='text-xs text-muted-foreground pl-2'>({formatAddress(group.token0)} / {formatAddress(group.token1)})</span>
                                            </span>
                                            <div className="flex gap-1">
                                                {group.pools.slice(0, 5).map(pool => (
                                                    <Badge
                                                        key={`${pool.pool}-${pool.fee}`}  // 使用池子地址和费率组合作为唯一key
                                                        variant="secondary"
                                                        className="bg-green-100 text-green-700 text-xs ml-2"
                                                    >
                                                        {pool.fee / 10000}%
                                                    </Badge>
                                                ))}
                                                {group.pools.length > 5 && (
                                                    <Badge variant="outline" className="text-xs">
                                                        +{group.pools.length - 5}
                                                    </Badge>
                                                )}
                                            </div>
                                        </div>
                                    </SelectItem>
                                ))}

                            </SelectContent>
                        </Select>
                        {(isLoadingPools || isLoadingTokens) && (
                            <div className="text-sm text-muted-foreground flex items-center gap-2">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                加载中...
                            </div>
                        )}
                    </div>

                    {/* 费率选择 - 只在选择交易对后显示（应该可以删除掉这部分代码了，因为已经设置为选择交易对时，默认选择第一个池子，所以这里的费率选择应该是没有用的） */}
                    {selectedGroup && (
                        <div className="space-y-2">
                            <Label>选择费率</Label>
                            <div className="flex flex-wrap gap-2">
                                {selectedGroup.pools.map(pool => (
                                    <Badge
                                        key={`${pool.pool}-${pool.fee}`}  // 使用池子地址和费率组合作为唯一key
                                        variant={formData.poolIndex === pool.pool ? "default" : "outline"}
                                        className={`cursor-pointer px-3 py-1 ${formData.poolIndex === pool.pool
                                            ? 'bg-green-600 text-white font-bold'
                                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                            }`}
                                        onClick={() => handleInputChange('poolIndex', pool.pool)}
                                    >
                                        {pool.fee / 10000}%
                                    </Badge>
                                ))}

                            </div>
                        </div>
                    )}

                    {/* 池子信息和输入表单 - 只在选择池子后显示 */}
                    {selectedPool && (
                        <>
                            {/* 池子基本信息 */}
                            <div className="p-4 border rounded-lg bg-muted/50">
                                <h4 className="font-medium mb-3">池子信息</h4>
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div className="col-span-2">
                                        <div className="text-muted-foreground">兑换比例</div>
                                        <div className="font-bold mb-1 text-lg">
                                            1 <span className='bg-green-700 text-green-200 px-2 rounded-md'>{getTokenSymbol(selectedPool.token0)}</span> = {exchangeRates.token0ToToken1} <span className='bg-blue-700 text-blue-200 px-2 rounded-md'>{getTokenSymbol(selectedPool.token1)}</span>
                                        </div>
                                        <div className="font-medium">
                                            <span className='text-muted-foreground'>1 {getTokenSymbol(selectedPool.token1)} = {exchangeRates.token1ToToken0} {getTokenSymbol(selectedPool.token0)}</span>
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">价格范围</div>
                                        <div className="font-bold">
                                            {tickToPrice(selectedPool.tickLower, true)} - {tickToPrice(selectedPool.tickUpper, true)}
                                        </div>
                                        <div className="text-xs text-muted-foreground">
                                            Tick: {selectedPool.tickLower} - {selectedPool.tickUpper}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">流动性</div>
                                        <div className="font-bold">
                                            {parseFloat(selectedPool.liquidity).toLocaleString()}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">PoolIndex</div>
                                        <div className="font-bold">
                                            {selectedPool.index}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">费率</div>
                                        <div className="font-bold">
                                            {selectedPool.fee / 10000}%
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">池子地址</div>
                                        <div className="font-medium font-mono text-xs">
                                            {selectedPool.pool.slice(0, 8)}...{selectedPool.pool.slice(-6)}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* 代币数量输入 */}
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <Label htmlFor="amount0">
                                            {getTokenSymbol(formData.token0)} 数量
                                            <span className="text-xs text-muted-foreground ml-1">
                                                ({getTokenName(formData.token0)})
                                            </span>
                                        </Label>
                                        <div className="text-sm text-muted-foreground">
                                            余额: {formatBalance(token0Balance)} <span className='text-xs text-muted-foreground'>{getTokenSymbol(formData.token0)}</span>
                                            <Button
                                                type="button"
                                                variant="link"
                                                className='cursor-pointer pr-0'
                                                onClick={() => {
                                                    if (token0Balance) {
                                                        handleInputChange('amount0', formatUnits(token0Balance.value, token0Balance.decimals));
                                                    }
                                                }}
                                            >
                                                Max
                                            </Button>
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <Input
                                            id="amount0"
                                            type="number"
                                            placeholder="0.0"
                                            value={formData.amount0}
                                            onChange={(e) => handleInputChange('amount0', e.target.value)}
                                            className="flex-1"
                                        />

                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <Label htmlFor="amount1">
                                            {getTokenSymbol(formData.token1)} 数量
                                            <span className="text-xs text-muted-foreground ml-1">
                                                ({getTokenName(formData.token1)})
                                            </span>
                                        </Label>
                                        <div className="text-sm text-muted-foreground">
                                            余额: {formatBalance(token1Balance)} <span className='text-xs text-muted-foreground'>{getTokenSymbol(formData.token1)}</span>
                                            <Button
                                                type="button"
                                                variant="link"
                                                className='cursor-pointer pr-0'
                                                onClick={() => {
                                                    if (token1Balance) {
                                                        handleInputChange('amount1', formatUnits(token1Balance.value, token1Balance.decimals));
                                                    }
                                                }}
                                            >
                                                Max
                                            </Button>
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <Input
                                            id="amount1"
                                            type="number"
                                            placeholder="0.0"
                                            value={formData.amount1}
                                            onChange={(e) => handleInputChange('amount1', e.target.value)}
                                            className="flex-1"
                                        />

                                    </div>
                                </div>
                            </div>

                            {/* 状态和错误显示 */}
                            {(mintError || txError) && (
                                <Alert variant="destructive">
                                    <AlertCircle className="h-4 w-4" />
                                    <AlertDescription>
                                        {mintError || txError?.message}
                                    </AlertDescription>
                                </Alert>
                            )}

                            {isTxSuccess && (
                                <Alert>
                                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                                    <AlertDescription className="text-green-600">
                                        流动性添加成功！
                                    </AlertDescription>
                                </Alert>
                            )}

                            {/* 操作按钮 */}
                            <div className="flex gap-3">
                                <Button
                                    onClick={handleReset}
                                    variant="outline"
                                    className="flex-1 cursor-pointer"
                                    disabled={currentStep !== 'idle'}
                                >
                                    <RotateCcw className="h-4 w-4 mr-2" />
                                    重置
                                </Button>

                                <Button
                                    onClick={handleAddLiquidity}
                                    disabled={
                                        !address ||
                                        !formData.amount0 ||
                                        !formData.amount1 ||
                                        currentStep !== 'idle'
                                    }
                                    className="flex-1 cursor-pointer"
                                    size="lg"
                                >
                                    {(currentStep !== 'idle' || isMintLoading || isWritePending) ? (
                                        <>
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            {getOperationText()}
                                        </>
                                    ) : (
                                        '添加流动性'
                                    )}
                                </Button>
                            </div>

                            {/* 交易详情 */}
                            {mintHash && (
                                <div className="text-sm text-muted-foreground">
                                    <div>交易哈希: {mintHash.slice(0, 10)}...{mintHash.slice(-8)}</div>
                                    <div>状态: {isTxLoading ? '确认中' : isTxSuccess ? '成功' : '等待中'}</div>
                                </div>
                            )}

                            {/* 授权交易详情 */}
                            {approvalHashes.length > 0 && (
                                <div className="text-sm text-muted-foreground">
                                    <div>授权交易:</div>
                                    {approvalHashes.map((hash, index) => (
                                        <div key={hash}>
                                            交易 {index + 1}: {hash.slice(0, 10)}...{hash.slice(-8)}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}