'use client';

import React, { useState, useEffect } from 'react';
import { useAccount, useBalance, useReadContract } from 'wagmi';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Plus, AlertCircle, CheckCircle2 } from 'lucide-react';
import { parseEther, parseUnits, formatUnits } from 'viem';
import { MaxUint256 } from 'ethers';
import POSITION_MANAGER_ABI from '../../../contracts/abi/PositionManager.json';
import POOL_MANAGER_ABI from '../../../contracts/abi/PoolManager.json';
import { erc20Abi } from 'viem';
import { PoolInfo, AddLiquidityForm } from '../../types/index';
import {formatAddress} from '../../utils/tools';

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

export default function AddLiquidity() {
    const { address, isConnected } = useAccount();
    const [formData, setFormData] = useState<AddLiquidityForm>({
        token0: TOKENS.ETH.address,
        token1: TOKENS.USDC.address,
        poolIndex: '',
        amount0: '',
        amount1: '',
        recipient: address || ''
    });
    const [pools, setPools] = useState<PoolInfo[]>([]);
    const [isLoadingPools, setIsLoadingPools] = useState(false);
    const [needsApproval, setNeedsApproval] = useState({ token0: false, token1: false });
    const [mintHash, setMintHash] = useState<`0x${string}` | null>(null);
    const [isMintLoading, setIsMintLoading] = useState(false);
    const [mintError, setMintError] = useState<string | null>(null);

    // 获取用户余额
    const { data: token0Balance } = useBalance({
        address,
        token: formData.token0 !== TOKENS.ETH.address ? formData.token0 as `0x${string}` : undefined,
    });

    const { data: token1Balance } = useBalance({
        address,
        token: formData.token1 !== TOKENS.ETH.address ? formData.token1 as `0x${string}` : undefined,
    });

    const { writeContract, data: writeData, isPending: isWritePending } = useWriteContract();

    // 获取pool列表
    const { data: poolsData } = useReadContract({
        address: process.env.NEXT_PUBLIC_POOLMANAGER as `0x${string}`,
        abi: POOL_MANAGER_ABI,
        functionName: 'getAllPools',
    });

    // 模拟获取池子列表
    useEffect(() => {
        const fetchPools = async () => {
            setIsLoadingPools(true);
            try {
                // 这里应该是从合约获取池子列表的实际调用
                // 暂时使用模拟数据
                console.log('Fetched poolsData data========:', poolsData);
                const pools_: PoolInfo[] = poolsData as PoolInfo[];
                setPools(pools_);
            } catch (error) {
                console.error('Failed to fetch pools:', error);
            } finally {
                setIsLoadingPools(false);
            }
        };

        if (isConnected) {
            fetchPools();
        }
    }, [isConnected]);

    // 检查授权状态
    useEffect(() => {
        const checkAllowance = async () => {
            if (!address) return;

            // 检查 token0 授权
            if (formData.token0 !== TOKENS.ETH.address && formData.amount0) {
                // 这里应该调用合约检查授权状态
                // 暂时模拟逻辑
                setNeedsApproval(prev => ({ ...prev, token0: true }));
            }

            // 检查 token1 授权
            if (formData.token1 !== TOKENS.ETH.address && formData.amount1) {
                // 这里应该调用合约检查授权状态
                // 暂时模拟逻辑
                setNeedsApproval(prev => ({ ...prev, token1: true }));
            }
        };

        checkAllowance();
    }, [address, formData.token0, formData.token1, formData.amount0, formData.amount1]);

    // 修改：使用 hook 返回的状态对象
    const { isLoading: isTxLoading, isSuccess: isTxSuccess, error: txError } = useWaitForTransactionReceipt({
        hash: mintHash as `0x${string}`,
    });

    // 监听写入结果
    useEffect(() => {
        if (writeData) {
            setMintHash(writeData);
            setIsMintLoading(false);
        }
    }, [writeData]);

    // 添加流动性交易
    const handleAddLiquidity = async () => {
        if (!address || !formData.amount0 || !formData.amount1 || needsApproval.token0 || needsApproval.token1) {
            return;
        }

        setIsMintLoading(true);
        setMintError(null);

        writeContract({
            address: POSITION_MANAGER_ADDRESS as `0x${string}`,
            abi: POSITION_MANAGER_ABI,
            functionName: 'mint',
            args: [{
                token0: formData.token0 as `0x${string}`,
                token1: formData.token1 as `0x${string}`,
                pool: formData.poolIndex as `0x${string}`,
                amount0Desired: formData.amount0 ? parseUnits(formData.amount0, TOKENS.ETH.decimals).toString() : '0',
                amount1Desired: formData.amount1 ? parseUnits(formData.amount1, TOKENS.USDC.decimals).toString() : '0',
                recipient: (formData.recipient || address) as `0x${string}`,
                deadline: Math.floor(Date.now() / 1000) + 60 * 20 // 20分钟
            }]
        });
    };

    // Token 授权
    const handleApproveToken0 = async () => {
        try {
            writeContract({
                address: formData.token0 as `0x${string}`,
                abi: erc20Abi,
                functionName: 'approve',
                args: [
                    POSITION_MANAGER_ADDRESS as `0x${string}`,
                    MaxUint256
                ],
            });
        } catch (error) {
            console.error('Approve token0 failed:', error);
        }
    };

    const handleApproveToken1 = async () => {
        try {
            writeContract({
                address: formData.token1 as `0x${string}`,
                abi: erc20Abi,
                functionName: 'approve',
                args: [
                    POSITION_MANAGER_ADDRESS as `0x${string}`,
                    MaxUint256
                ],
            });
        } catch (error) {
            console.error('Approve token1 failed:', error);
        }
    };

    // 输入框变化
    const handleInputChange = (field: keyof AddLiquidityForm, value: string) => {
        setFormData(prev => ({
            ...prev,
            [field]: value
        }));
    };

    // token0 / token1 互换按钮
    const handleTokenReserve = () => {
        setFormData(prev => ({
            ...prev,
            token0: prev.token1,
            token1: prev.token0,
            amount0: prev.amount1,
            amount1: prev.amount0
        }));
    };

    const getTokenSymbol = (address: string) => {
        return Object.values(TOKENS).find(token => token.address === address)?.symbol || 'UNKNOWN';
    };

    const getTokenDecimals = (address: string) => {
        return Object.values(TOKENS).find(token => token.address === address)?.decimals || 18;
    };

    const formatBalance = (balance: any) => {
        return balance ? parseFloat(formatUnits(balance.value, balance.decimals)).toFixed(6) : '0';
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
                    {/* 交易对选择 */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <Label htmlFor="token0">选择交易对</Label>
                            <div className="text-sm text-muted-foreground">
                                余额: {formatBalance(token0Balance)} {getTokenSymbol(formData.token0)} / {formatBalance(token1Balance)} {getTokenSymbol(formData.token1)}
                            </div>
                        </div>

                        <div className="flex items-center gap-4">
                            <Select
                                value={formData.token0}
                                onValueChange={(value) => handleInputChange('token0', value)}
                            >
                                <SelectTrigger className="flex-1">
                                    <SelectValue placeholder="选择代币" />
                                </SelectTrigger>
                                <SelectContent>
                                    {Object.values(TOKENS).map(token => (
                                        <SelectItem key={token.address} value={token.address}>
                                            {token.symbol}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                onClick={handleTokenReserve}
                                className="shrink-0"
                            >
                                ⇄
                            </Button>

                            <Select
                                value={formData.token1}
                                onValueChange={(value) => handleInputChange('token1', value)}
                            >
                                <SelectTrigger className="flex-1">
                                    <SelectValue placeholder="选择代币" />
                                </SelectTrigger>
                                <SelectContent>
                                    {Object.values(TOKENS).map(token => (
                                        <SelectItem key={token.address} value={token.address}>
                                            {token.symbol}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {/* 池子选择 */}
                    <div className="space-y-2">
                        <Label htmlFor="pool">选择池子</Label>
                        <Select
                            value={formData.poolIndex}
                            onValueChange={(value) => handleInputChange('poolIndex', value)}
                            disabled={isLoadingPools}
                        >
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="选择流动性池..." />
                            </SelectTrigger>
                            <SelectContent>
                                {pools.map(pool => (
                                    <SelectItem key={pool.pool} value={pool.pool}>
                                        {formatAddress(pool.token0)}/{formatAddress(pool.token1)} <Badge variant="secondary" className="bg-green-100 text-green-700 ml-2">{pool.fee / 10000}%</Badge>
                                        {/* {getTokenSymbol(pool.token0)}/{getTokenSymbol(pool.token1)} - 费率: {pool.fee / 10000}% */}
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

                    {/* 输入数量 */}
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="amount0">{getTokenSymbol(formData.token0)} 数量</Label>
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
                            <Label htmlFor="amount1">{getTokenSymbol(formData.token1)} 数量</Label>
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
                    <div className="space-y-3">
                        {needsApproval.token0 && (
                            <Button
                                onClick={handleApproveToken0}
                                className="w-full"
                                variant="outline"
                            >
                                授权 {getTokenSymbol(formData.token0)}
                            </Button>
                        )}

                        {needsApproval.token1 && (
                            <Button
                                onClick={handleApproveToken1}
                                className="w-full"
                                variant="outline"
                            >
                                授权 {getTokenSymbol(formData.token1)}
                            </Button>
                        )}

                        <Button
                            onClick={handleAddLiquidity}
                            disabled={!address || !formData.amount0 || !formData.amount1 || needsApproval.token0 || needsApproval.token1 || isMintLoading || isWritePending}
                            className="w-full"
                            size="lg"
                        >
                            {(isMintLoading || isWritePending) ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    {isWritePending ? '确认中...' : '添加流动性...'}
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
                </CardContent>
            </Card>

            {/* 价格信息卡片 */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-lg">价格信息</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                            <div className="text-muted-foreground">当前价格</div>
                            <div className="font-medium">1 {getTokenSymbol(formData.token0)} = 2000 {getTokenSymbol(formData.token1)}</div>
                        </div>
                        <div>
                            <div className="text-muted-foreground">价格范围</div>
                            <div className="font-medium">1800 - 2200 {getTokenSymbol(formData.token1)}</div>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}