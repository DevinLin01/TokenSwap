// components/AddLiquidity.tsx
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAccount, useBalance, useReadContract, useReadContracts } from 'wagmi';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Plus, AlertCircle, CheckCircle2, RotateCcw } from 'lucide-react';
import { parseUnits, formatUnits, maxUint256, erc20Abi } from 'viem';
import POSITION_MANAGER_ABI from '../../../contracts/abi/PositionManager.json';
import POOL_MANAGER_ABI from '../../../contracts/abi/PoolManager.json';
import { PoolInfo, AddLiquidityForm } from '../../types/index';

// 合约地址和 ABI
const POSITION_MANAGER_ADDRESS = process.env.NEXT_PUBLIC_POSITIONMANAGER || '';

// Token 配置(需要通过接口获取链上的Token列表)
const TOKENS = {
    ETH: {
        address: '0x0000000000000000000000000000000000000000',
        symbol: 'ETH',
        decimals: 18,
        name: 'Ethereum'
    },
    USDC: {
        address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
        symbol: 'USDC',
        decimals: 6,
        name: 'USD Coin'
    },
    DAI: {
        address: '0x6B175474E89094C44Da98b954EedeAC495271d0F',
        symbol: 'DAI',
        decimals: 18,
        name: 'Dai Stablecoin'
    }
};

// 根据地址获取代币符号的函数
const getTokenSymbol = (address: string): string => {
    const token = Object.values(TOKENS).find(
        token => token.address.toLowerCase() === address.toLowerCase()
    );
    return token ? token.symbol : `${address.slice(0, 6)}...${address.slice(-4)}`;
};

// 根据地址获取代币小数位的函数
const getTokenDecimals = (address: string): number => {
    const token = Object.values(TOKENS).find(
        token => token.address.toLowerCase() === address.toLowerCase()
    );
    return token ? token.decimals : 18;
};

export default function AddLiquidity() {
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
    const [isLoadingPools, setIsLoadingPools] = useState(false);
    const [mintHash, setMintHash] = useState<`0x${string}` | null>(null);
    const [isMintLoading, setIsMintLoading] = useState(false);
    const [mintError, setMintError] = useState<string | null>(null);
    const [currentStep, setCurrentStep] = useState<'idle' | 'approving' | 'minting'>('idle');
    const [approvalHashes, setApprovalHashes] = useState<`0x${string}`[]>([]);

    // 获取池子列表
    const { data: poolsData, isLoading: isPoolsLoading } = useReadContract({
        address: process.env.NEXT_PUBLIC_POOLMANAGER as `0x${string}`,
        abi: POOL_MANAGER_ABI,
        functionName: 'getAllPools',
    });

    // 设置池子数据
    useEffect(() => {
        if (poolsData) {
            console.log('Fetched poolsData data:', poolsData);
            const pools_ = poolsData as PoolInfo[];
            setPools(pools_);
            setIsLoadingPools(false);
        }
    }, [poolsData]);

    // 获取选中的池子信息
    const selectedPool = pools.find(pool => pool.pool === formData.poolIndex);

    // 当选择池子时，自动设置 token0 和 token1
    useEffect(() => {
        if (selectedPool) {
            setFormData(prev => ({
                ...prev,
                token0: selectedPool.token0,
                token1: selectedPool.token1
            }));
        }
    }, [selectedPool]);

    // 获取用户余额
    const { data: token0Balance } = useBalance({
        address,
        token: formData.token0 && formData.token0 !== TOKENS.ETH.address ? formData.token0 as `0x${string}` : undefined,
    });

    const { data: token1Balance } = useBalance({
        address,
        token: formData.token1 && formData.token1 !== TOKENS.ETH.address ? formData.token1 as `0x${string}` : undefined,
    });

    const { writeContract, data: writeData, isPending: isWritePending } = useWriteContract();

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
            enabled: !!address && !!formData.token0 && !!formData.token1 && formData.token0 !== TOKENS.ETH.address && formData.token1 !== TOKENS.ETH.address
        }
    });

    // 计算需要的授权额度
    const needsApproval = {
        token0: formData.token0 !== TOKENS.ETH.address && 
                formData.amount0 && 
                allowanceData?.[0]?.result && 
                allowanceData[0].result < parseUnits(formData.amount0, getTokenDecimals(formData.token0)),
        token1: formData.token1 !== TOKENS.ETH.address && 
                formData.amount1 && 
                allowanceData?.[1]?.result && 
                allowanceData[1].result < parseUnits(formData.amount1, getTokenDecimals(formData.token1))
    };

    // 修改：使用 hook 返回的状态对象
    const { isLoading: isTxLoading, isSuccess: isTxSuccess, error: txError } = useWaitForTransactionReceipt({
        hash: mintHash as `0x${string}`,
    });

    // 监听授权交易
    const { isLoading: isApprovalLoading, isSuccess: isApprovalSuccess } = useWaitForTransactionReceipt({
        hash: approvalHashes[approvalHashes.length - 1],
    });

    // 监听写入结果
    useEffect(() => {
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

    // 自动授权处理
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
            deadline: BigInt(Math.floor(Date.now() / 1000) + 60 * 20) // 20分钟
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

    // 计算兑换比例
    const calculateExchangeRate = useCallback((): { token0ToToken1: string, token1ToToken0: string } => {
        if (!selectedPool || !selectedPool.sqrtPriceX96) return { token0ToToken1: '0', token1ToToken0: '0' };
        
        try {
            const sqrtPrice = BigInt(selectedPool.sqrtPriceX96);
            const Q96 = BigInt(2) ** BigInt(96);
            const price = (sqrtPrice * sqrtPrice) / (Q96 * Q96);
            
            const token0ToToken1 = formatUnits(price, getTokenDecimals(selectedPool.token1) - getTokenDecimals(selectedPool.token0));
            const token1ToToken0 = formatUnits(BigInt(1) * (Q96 * Q96) / (sqrtPrice * sqrtPrice), getTokenDecimals(selectedPool.token0) - getTokenDecimals(selectedPool.token1));
            
            return {
                token0ToToken1: parseFloat(token0ToToken1).toFixed(6),
                token1ToToken0: parseFloat(token1ToToken0).toFixed(6)
            };
        } catch {
            return { token0ToToken1: '0', token1ToToken0: '0' };
        }
    }, [selectedPool]);

    // 计算另一个代币的数量
    const calculateOtherAmount = useCallback((changedField: 'amount0' | 'amount1', value: string) => {
        if (!selectedPool || !value) return;

        const exchangeRates = calculateExchangeRate();
        
        if (changedField === 'amount0') {
            // 计算 token1 数量
            const amount0 = parseFloat(value);
            if (!isNaN(amount0)) {
                const amount1 = amount0 * parseFloat(exchangeRates.token0ToToken1);
                setFormData(prev => ({
                    ...prev,
                    amount1: amount1.toFixed(6)
                }));
            }
        } else {
            // 计算 token0 数量
            const amount1 = parseFloat(value);
            if (!isNaN(amount1)) {
                const amount0 = amount1 * parseFloat(exchangeRates.token1ToToken0);
                setFormData(prev => ({
                    ...prev,
                    amount0: amount0.toFixed(6)
                }));
            }
        }
    }, [selectedPool, calculateExchangeRate]);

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
        setMintHash(null);
        setMintError(null);
        setCurrentStep('idle');
        setApprovalHashes([]);
    };

    const formatBalance = (balance: any) => {
        return balance ? parseFloat(formatUnits(balance.value, balance.decimals)).toFixed(6) : '0';
    };

    // 获取当前操作状态文本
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
                    <CardTitle>添加流动性</CardTitle>
                    <CardDescription>
                        连接钱包以添加流动性
                    </CardDescription>
                </CardHeader>
            </Card>
        );
    }

    const exchangeRates = calculateExchangeRate();

    return (
        <div className="w-full max-w-2xl mx-auto space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Plus className="h-6 w-6" />
                        添加流动性
                    </CardTitle>
                    <CardDescription>
                        为交易对提供流动性并赚取手续费
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    {/* 池子选择 */}
                    <div className="space-y-2">
                        <Label htmlFor="pool">选择流动性池</Label>
                        <Select
                            value={formData.poolIndex}
                            onValueChange={(value) => handleInputChange('poolIndex', value)}
                            disabled={isLoadingPools}
                        >
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="请选择流动性池..." />
                            </SelectTrigger>
                            <SelectContent>
                                {pools.map(pool => (
                                    <SelectItem key={pool.pool} value={pool.pool}>
                                        <div className="flex items-center justify-between w-full">
                                            <span>
                                                {getTokenSymbol(pool.token0)}/{getTokenSymbol(pool.token1)}
                                            </span>
                                            <Badge variant="secondary" className="ml-2 bg-green-100 text-green-700">
                                                {pool.fee / 10000}%
                                            </Badge>
                                        </div>
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        {isLoadingPools && (
                            <div className="text-sm text-muted-foreground flex items-center gap-2">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                加载池子中...
                            </div>
                        )}
                    </div>

                    {/* 池子信息和输入表单 - 只在选择池子后显示 */}
                    {selectedPool && (
                        <>
                            {/* 池子基本信息 */}
                            <div className="p-4 border rounded-lg bg-muted/50">
                                <h4 className="font-medium mb-3">池子信息</h4>
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div>
                                        <div className="text-muted-foreground">兑换比例</div>
                                        <div className="font-medium">
                                            1 {getTokenSymbol(selectedPool.token0)} = {exchangeRates.token0ToToken1} {getTokenSymbol(selectedPool.token1)}
                                        </div>
                                        <div className="font-medium text-xs text-muted-foreground mt-1">
                                            1 {getTokenSymbol(selectedPool.token1)} = {exchangeRates.token1ToToken0} {getTokenSymbol(selectedPool.token0)}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">价格范围</div>
                                        <div className="font-medium">
                                            {selectedPool.tickLower} / {selectedPool.tickUpper}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">流动性</div>
                                        <div className="font-medium">
                                            {parseFloat(selectedPool.liquidity).toLocaleString()}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">池子ID</div>
                                        <div className="font-medium font-mono text-xs">
                                            {selectedPool.pool.slice(0, 8)}...{selectedPool.pool.slice(-6)}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">费率</div>
                                        <div className="font-medium">
                                            {selectedPool.fee / 10000}%
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">Index</div>
                                        <div className="font-medium">
                                            {selectedPool.index}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* 代币数量输入 */}
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <Label htmlFor="amount0">{getTokenSymbol(formData.token0)} 数量</Label>
                                        <div className="text-sm text-muted-foreground">
                                            余额: {formatBalance(token0Balance)}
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
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => {
                                                if (token0Balance) {
                                                    handleInputChange('amount0', formatUnits(token0Balance.value, token0Balance.decimals));
                                                }
                                            }}
                                        >
                                            最大
                                        </Button>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <Label htmlFor="amount1">{getTokenSymbol(formData.token1)} 数量</Label>
                                        <div className="text-sm text-muted-foreground">
                                            余额: {formatBalance(token1Balance)}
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
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => {
                                                if (token1Balance) {
                                                    handleInputChange('amount1', formatUnits(token1Balance.value, token1Balance.decimals));
                                                }
                                            }}
                                        >
                                            最大
                                        </Button>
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
                                    className="flex-1"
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
                                    className="flex-1"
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