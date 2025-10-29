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
import { Loader2, AlertCircle, CheckCircle2, RotateCcw, AlertCircleIcon, MessagesSquare } from 'lucide-react';
import { parseUnits, formatUnits, maxUint256, erc20Abi } from 'viem';
import JSBI from 'jsbi';
import POSITION_MANAGER_ABI from '../../../contracts/abi/PositionManager.json';
import POOL_MANAGER_ABI from '../../../contracts/abi/PoolManager.json';
import { PoolInfo, AddLiquidityForm, PoolGroup } from '../../types/index';
import { formatAddress } from '../../utils/tools';
import { useTokenStore } from '../../stores/tokenStore';

// ======================== 常量定义 ========================
const POSITION_MANAGER_ADDRESS = process.env.NEXT_PUBLIC_POSITIONMANAGER as `0x${string}`;
const POOL_MANAGER_ADDRESS = process.env.NEXT_PUBLIC_POOLMANAGER as `0x${string}`;

// ======================== 类型定义 ========================
type OperationStep = 'idle' | 'approving' | 'minting';

interface AddLiquidityProps {
    onSuccess?: () => void;
}

// ======================== 主组件 ========================
export default function AddLiquidity({ onSuccess }: AddLiquidityProps) {
    // -------------------- 1. Hooks 和基础状态 --------------------
    const { address, isConnected } = useAccount();
    const { tokens, getTokenSymbol, getTokenName, getTokenDecimals } = useTokenStore();

    // -------------------- 2. 表单状态 --------------------
    const [formData, setFormData] = useState<AddLiquidityForm>({
        token0: '',
        token1: '',
        poolIndex: '',
        amount0: '',
        amount1: '',
        recipient: address || ''
    });

    // -------------------- 3. UI 状态 --------------------
    const [selectedTokenPair, setSelectedTokenPair] = useState<string>('');
    const [currentStep, setCurrentStep] = useState<OperationStep>('idle');
    const [mintError, setMintError] = useState<string | null>(null);

    // -------------------- 4. 池子数据状态 --------------------
    const [pools, setPools] = useState<PoolInfo[]>([]);
    const [poolGroups, setPoolGroups] = useState<PoolGroup[]>([]);

    // -------------------- 5. 交易状态 --------------------
    const [mintHash, setMintHash] = useState<`0x${string}` | null>(null);
    const [approvalHashes, setApprovalHashes] = useState<`0x${string}`[]>([]);

    // ==================== 数据获取 Hook ====================

    // 获取所有池子列表
    const { data: poolsData, isLoading: isPoolsLoading } = useReadContract({
        address: POOL_MANAGER_ADDRESS,
        abi: POOL_MANAGER_ABI,
        functionName: 'getAllPools',
    });

    // 获取用户 Token0 余额
    const { data: token0Balance } = useBalance({
        address,
        token: formData.token0 && formData.token0 !== '0x0000000000000000000000000000000000000000'
            ? formData.token0 as `0x${string}`
            : undefined,
    });

    // 获取用户 Token1 余额
    const { data: token1Balance } = useBalance({
        address,
        token: formData.token1 && formData.token1 !== '0x0000000000000000000000000000000000000000'
            ? formData.token1 as `0x${string}`
            : undefined,
    });

    // 检查代币授权额度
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

    console.log('[888] allowanceData', allowanceData);

    // 合约写入操作
    const { writeContract, data: writeData, isPending: isWritePending } = useWriteContract();

    // 监听 Mint 交易状态
    const { isLoading: isTxLoading, isSuccess: isTxSuccess, error: txError } = useWaitForTransactionReceipt({
        hash: mintHash as `0x${string}`,
    });

    // 监听授权交易状态
    const { isLoading: isApprovalLoading, isSuccess: isApprovalSuccess } = useWaitForTransactionReceipt({
        hash: approvalHashes[approvalHashes.length - 1],
    });

    // ==================== 计算派生数据 ====================

    // 当前选中的池子
    const selectedPool = pools.find(pool => pool.pool === formData.poolIndex);

    // 当前选中的交易对组
    const selectedGroup = poolGroups.find(group =>
        `${group.token0}-${group.token1}` === selectedTokenPair
    );

    // 计算是否需要授权，needsApproval为true时需要授权
    const needsApproval = {
        token0: formData.token0 !== '0x0000000000000000000000000000000000000000' &&
            formData.amount0 &&
            allowanceData?.[0]?.result !== undefined &&
            allowanceData[0].result < parseUnits(formData.amount0, getTokenDecimals(formData.token0)),
        token1: formData.token1 !== '0x0000000000000000000000000000000000000000' &&
            formData.amount1 &&
            allowanceData?.[1]?.result !== undefined &&
            allowanceData[1].result < parseUnits(formData.amount1, getTokenDecimals(formData.token1))
    };

    // ==================== 副作用处理 ====================

    // 【效果1】处理池子数据并分组
    useEffect(() => {
        if (!poolsData) return;

        const pools_ = poolsData as PoolInfo[];
        setPools(pools_);

        // 按交易对分组
        const groups: Record<string, PoolInfo[]> = {};
        pools_.forEach(pool => {
            const key = `${pool.token0}-${pool.token1}`;
            if (!groups[key]) {
                groups[key] = [];
            }
            groups[key].push(pool);
        });

        // 转换为 PoolGroup 数组并按费率排序
        const poolGroups_ = Object.entries(groups).map(([key, poolList]) => ({
            token0: poolList[0].token0,
            token1: poolList[0].token1,
            pools: poolList.sort((a, b) => a.fee - b.fee)
        }));

        setPoolGroups(poolGroups_);
    }, [poolsData]);

    // 【效果2】选择交易对时，自动设置 token 和默认池子
    useEffect(() => {
        if (!selectedGroup) return;

        setFormData(prev => ({
            ...prev,
            token0: selectedGroup.token0,
            token1: selectedGroup.token1,
            poolIndex: selectedGroup.pools[0].pool, // 默认选择第一个池子
            amount0: '', // 清空输入
            amount1: ''
        }));
    }, [selectedGroup]);

    // 【效果3】监听写入操作结果
    useEffect(() => {
        if (!writeData) return;

        if (currentStep === 'approving') {
            setApprovalHashes(prev => [...prev, writeData]);
        } else if (currentStep === 'minting') {
            setMintHash(writeData);
            setCurrentStep('idle');
        }
    }, [writeData, currentStep]);

    // 【效果4】授权成功后继续下一步
    useEffect(() => {
        if (!isApprovalSuccess || currentStep !== 'approving') return;

        // 检查是否还有需要授权的代币
        if (needsApproval.token0 || needsApproval.token1) {
            handleAutoApprove();
        } else {
            // 所有授权完成，开始添加流动性
            setCurrentStep('minting');
            executeMint();
        }
    }, [isApprovalSuccess, currentStep, needsApproval]);

    // 【效果5】添加流动性成功后回调
    useEffect(() => {
        if (isTxSuccess && onSuccess) {
            onSuccess();
        }
    }, [isTxSuccess, onSuccess]);

    // ==================== 业务逻辑函数 ====================

    // 【计算1】计算兑换比例
    const calculateExchangeRate = useCallback((): { token0ToToken1: string, token1ToToken0: string } => {
        if (!selectedPool || !selectedPool.sqrtPriceX96) {
            return { token0ToToken1: '0', token1ToToken0: '0' };
        }

        try {
            const sqrtPriceX96 = JSBI.BigInt(selectedPool.sqrtPriceX96.toString());

            // 计算价格比例: price = (sqrtPriceX96 / 2^96) ^ 2
            const price = JSBI.toNumber(sqrtPriceX96) ** 2 / (2 ** 192);

            // 根据代币小数位数调整价格
            const decimalsAdjustment = 10 ** (getTokenDecimals(selectedPool.token0) - getTokenDecimals(selectedPool.token1));
            const token0ToToken1Price = price * decimalsAdjustment;
            const token1ToToken0Price = 1 / token0ToToken1Price;

            return {
                token0ToToken1: token0ToToken1Price.toFixed(6),
                token1ToToken0: token1ToToken0Price.toFixed(6)
            };
        } catch (error) {
            console.error('计算兑换比例失败:', error);
            return { token0ToToken1: '0', token1ToToken0: '0' };
        }
    }, [selectedPool, getTokenDecimals]);

    const exchangeRates = calculateExchangeRate();

    // 【计算2】根据一个代币数量计算另一个代币数量
    const calculateOtherAmount = useCallback((changedField: 'amount0' | 'amount1', value: string) => {
        if (!selectedPool || !value) return;

        try {
            const amount = parseFloat(value);
            if (isNaN(amount) || amount <= 0) {
                // 清空另一个输入框
                setFormData(prev => ({
                    ...prev,
                    [changedField === 'amount0' ? 'amount1' : 'amount0']: ''
                }));
                return;
            }

            if (changedField === 'amount0') {
                // 计算 token1 数量
                const amount0JSBI = JSBI.BigInt(parseUnits(value, getTokenDecimals(selectedPool.token0)).toString());
                const rateJSBI = JSBI.BigInt(Math.floor(parseFloat(exchangeRates.token0ToToken1) * 1e6));
                const amount1JSBI = JSBI.divide(JSBI.multiply(amount0JSBI, rateJSBI), JSBI.BigInt(1e6));
                const amount1 = formatUnits(BigInt(amount1JSBI.toString()), getTokenDecimals(selectedPool.token1));

                setFormData(prev => ({
                    ...prev,
                    amount1: parseFloat(amount1).toFixed(6)
                }));
            } else {
                // 计算 token0 数量
                const amount1JSBI = JSBI.BigInt(parseUnits(value, getTokenDecimals(selectedPool.token1)).toString());
                const rateJSBI = JSBI.BigInt(Math.floor(parseFloat(exchangeRates.token1ToToken0) * 1e6));
                const amount0JSBI = JSBI.divide(JSBI.multiply(amount1JSBI, rateJSBI), JSBI.BigInt(1e6));
                const amount0 = formatUnits(BigInt(amount0JSBI.toString()), getTokenDecimals(selectedPool.token0));

                setFormData(prev => ({
                    ...prev,
                    amount0: parseFloat(amount0).toFixed(6)
                }));
            }
        } catch (error) {
            console.error('计算代币数量失败:', error);
        }
    }, [selectedPool, exchangeRates, getTokenDecimals]);

    // 【计算3】将 tick 转换为价格
    const tickToPrice = useCallback((tick: number): string => {
        try {
            const price = 1.0001 ** tick;
            return price.toFixed(6);
        } catch (error) {
            console.error('Tick转价格失败:', error);
            return '0';
        }
    }, []);

    // ==================== 交易操作函数 ====================

    // 【操作2】执行添加流动性
    const executeMint = useCallback(() => {
        if (!address || !formData.amount0 || !formData.amount1 || !selectedPool) return;

        const param = {
            token0: formData.token0 as `0x${string}`,
            token1: formData.token1 as `0x${string}`,
            index: selectedPool.index,
            amount0Desired: parseUnits(formData.amount0, getTokenDecimals(formData.token0)),
            amount1Desired: parseUnits(formData.amount1, getTokenDecimals(formData.token1)),
            recipient: (formData.recipient || address) as `0x${string}`,
            deadline: BigInt(Math.floor(Date.now() / 1000) + 60 * 20) // 20分钟截止
        };

        console.log('添加流动性参数:', param);

        try {
            writeContract({
                address: POSITION_MANAGER_ADDRESS as `0x${string}`,
                abi: POSITION_MANAGER_ABI,
                functionName: 'mint',
                args: [param]
            });
        } catch (error) {
            console.error('添加流动性失败:', error);
            setMintError('添加流动性失败');
            setCurrentStep('idle');
        }
    }, [address, formData, selectedPool, writeContract, getTokenDecimals]);

    // 【操作1】自动授权处理
    const handleAutoApprove = useCallback(() => {
        console.log('处理授权，当前状态:', { needsApproval, approvalHashes });

        // 检查哪些代币需要授权但还没有对应的交易哈希
        const tokensToApprove = [];
        // 这里可以根据交易哈希判断是否已经发送了 token0 的授权
        // 简单实现：假设还没有处理 token0
        if (needsApproval.token0 && !approvalHashes.some(hash => true)) {
            tokensToApprove.push({ token: 'token0', address: formData.token0 });
        }

        if (needsApproval.token1 && !approvalHashes.some(hash => true)) {
            tokensToApprove.push({ token: 'token1', address: formData.token1 });
        }

        console.log('需要授权的代币:', tokensToApprove);

        if (tokensToApprove.length === 0) {
            console.log('所有代币都已授权，开始添加流动性');
            setCurrentStep('minting');
            executeMint();
            return;
        }

        // 授权第一个需要授权的代币
        const nextToken = tokensToApprove[0];
        console.log(`授权 ${nextToken.token}: ${nextToken.address}`);

        writeContract({
            address: nextToken.address as `0x${string}`,
            abi: erc20Abi,
            functionName: 'approve',
            args: [POSITION_MANAGER_ADDRESS, maxUint256],
        });

        // if (needsApproval.token0) {
        //     writeContract({
        //         address: formData.token0 as `0x${string}`,
        //         abi: erc20Abi,
        //         functionName: 'approve',
        //         args: [POSITION_MANAGER_ADDRESS as `0x${string}`, maxUint256],
        //     });
        // } else if (needsApproval.token1) {
        //     writeContract({
        //         address: formData.token1 as `0x${string}`,
        //         abi: erc20Abi,
        //         functionName: 'approve',
        //         args: [POSITION_MANAGER_ADDRESS as `0x${string}`, maxUint256],
        //     });
        // }
    }, [needsApproval, formData.token0, formData.token1, writeContract, approvalHashes, executeMint]);



    // 【操作3】主流程：添加流动性
    const handleAddLiquidity = async () => {
        if (!address || !formData.amount0 || !formData.amount1 || !selectedPool) {
            return;
        }

        console.log('[999] 需要授权，开始处理授权', needsApproval.token0, needsApproval.token1);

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

    // ==================== UI 交互函数 ====================

    // 【交互1】输入框变化处理
    const handleInputChange = (field: keyof AddLiquidityForm, value: string) => {
        setFormData(prev => ({
            ...prev,
            [field]: value
        }));

        // 实时计算另一个代币的数量
        if (selectedPool && (field === 'amount0' || field === 'amount1')) {
            calculateOtherAmount(field, value);
        }

        // 重新选择费率时，清空输入框
        if (field === 'poolIndex') {
            setFormData(prev => ({
                ...prev,
                amount0: '',
                amount1: ''
            }));
        }
    };

    // 【交互2】设置最大金额
    const handleSetMaxAmount = (field: 'amount0' | 'amount1', balance: any) => {
        if (balance) {
            handleInputChange(field, formatUnits(balance.value, balance.decimals));
        }
    };

    // 【交互3】重置表单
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

    // ==================== 辅助函数 ====================

    // 格式化余额显示
    const formatBalance = (balance: any) => {
        return balance ? parseFloat(formatUnits(balance.value, balance.decimals)).toFixed(6) : '0';
    };

    // 获取当前操作状态文本
    const getOperationText = () => {
        if (currentStep === 'approving') {
            const approvedCount = approvalHashes.length;
            const totalToApprove = (needsApproval.token0 ? 1 : 0) + (needsApproval.token1 ? 1 : 0);
            return `Authorizing Tokens... (${approvedCount}/${totalToApprove})`;
        }
        if (currentStep === 'minting') return 'Adding Liquidity...';
        if (isWritePending) return 'Confirming...';
        return 'Add Liquidity';
    };

    // ==================== 渲染逻辑 ====================

    // 未连接钱包提示
    if (!isConnected) {
        return (
            <Card className="w-full max-w-2xl mx-auto">
                <CardHeader>
                    <CardTitle>提示：</CardTitle>
                    <CardDescription>
                        <Alert variant="destructive">
                            <AlertCircleIcon />
                            <AlertTitle>当前钱包未连接，请先连接钱包！</AlertTitle>
                        </Alert>
                    </CardDescription>
                </CardHeader>
            </Card>
        );
    }

    // 主界面
    return (
        <div className="w-full max-w-2xl mx-auto space-y-6 animate-in slide-in-from-bottom-4 duration-300">
            <Card className='animate-in slide-in-from-bottom-4 duration-300'>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <MessagesSquare className="h-6 w-6" />
                        Add Liquidity
                    </CardTitle>
                    <CardDescription>
                        Please select the token pair first, then enter the amount of tokens you want to add liquidity.
                    </CardDescription>
                </CardHeader>

                <CardContent className="space-y-6">
                    {/* ========== 步骤1：选择交易对 ========== */}
                    <div className="space-y-2">
                        <Label htmlFor="tokenPair">Select Token Pair</Label>
                        <Select
                            value={selectedTokenPair}
                            onValueChange={setSelectedTokenPair}
                            disabled={isPoolsLoading}
                        >
                            <SelectTrigger className="w-full cursor-pointer">
                                <SelectValue placeholder="Please select a token pair..." />
                            </SelectTrigger>
                            <SelectContent>
                                {poolGroups.map(group => (
                                    <SelectItem
                                        key={`${group.token0}-${group.token1}`}
                                        value={`${group.token0}-${group.token1}`}
                                        className='cursor-pointer'
                                    >
                                        <div className="flex items-center justify-between w-full">
                                            <span>
                                                <span className='text-xs font-bold'>
                                                    {getTokenSymbol(group.token0)} / {getTokenSymbol(group.token1)}
                                                </span>
                                                <span className='text-xs text-muted-foreground pl-2'>
                                                    ({formatAddress(group.token0)} / {formatAddress(group.token1)})
                                                </span>
                                            </span>
                                            <div className="flex gap-1">
                                                {group.pools.slice(0, 5).map(pool => (
                                                    <Badge
                                                        key={pool.pool}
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
                        {isPoolsLoading && (
                            <div className="text-sm text-muted-foreground flex items-center gap-2">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Loading...
                            </div>
                        )}
                    </div>

                    {/* ========== 步骤2：选择费率 ========== */}
                    {selectedGroup && (
                        <div className="space-y-2">
                            <Label>Select Fee Tier</Label>
                            <div className="flex flex-wrap gap-2">
                                {selectedGroup.pools.map(pool => (
                                    <Badge
                                        key={pool.pool}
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

                    {/* ========== 步骤3：显示池子信息和输入表单 ========== */}
                    {selectedPool && (
                        <>
                            {/* 池子基本信息 */}
                            <div className="p-4 border rounded-lg bg-muted/50">
                                <h4 className="font-bold mb-3">Pool Information</h4>
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div className="col-span-2">
                                        <div className="text-muted-foreground">Exchange Rate</div>
                                        <div className="font-bold mb-1 text-lg">
                                            1 <span className='bg-green-700 text-green-200 px-2 rounded-md'>
                                                {getTokenSymbol(selectedPool.token0)}
                                            </span> = {exchangeRates.token0ToToken1} <span className='bg-blue-700 text-blue-200 px-2 rounded-md'>
                                                {getTokenSymbol(selectedPool.token1)}
                                            </span>
                                        </div>
                                        <div className="font-medium text-muted-foreground">
                                            1 {getTokenSymbol(selectedPool.token1)} = {exchangeRates.token1ToToken0} {getTokenSymbol(selectedPool.token0)}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">Price Range</div>
                                        <div className="font-bold">
                                            {tickToPrice(selectedPool.tickLower)} - {tickToPrice(selectedPool.tickUpper)}
                                        </div>
                                        <div className="text-xs text-muted-foreground">
                                            Tick: {selectedPool.tickLower} - {selectedPool.tickUpper}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">Current Price</div>
                                        <div className="font-bold">{tickToPrice(selectedPool.tick)}</div>
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">Liquidity</div>
                                        <div className="font-bold">
                                            {parseFloat(selectedPool.liquidity).toLocaleString()}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">Fee Tier</div>
                                        <div className="font-bold">{selectedPool.fee / 10000}%</div>
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">Pool Index</div>
                                        <div className="font-bold">{selectedPool.index}</div>
                                    </div>
                                    
                                    <div>
                                        <div className="text-muted-foreground">Pool Address</div>
                                        <div className="font-bold">{formatAddress(selectedPool.pool)}</div>
                                    </div>
                                </div>
                            </div>

                            {/* 代币数量输入 */}
                            <div className="space-y-4">
                                {/* Token0 输入 */}
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <Label htmlFor="amount0">
                                            {getTokenSymbol(formData.token0)} amount0
                                            <span className="text-xs text-muted-foreground ml-1">
                                                ({getTokenName(formData.token0)})
                                            </span>
                                        </Label>
                                        <div className="text-sm text-muted-foreground">
                                            Balance: {formatBalance(token0Balance)} {getTokenSymbol(formData.token0)}
                                            <Button
                                                type="button"
                                                variant="link"
                                                className='cursor-pointer pr-0'
                                                onClick={() => handleSetMaxAmount('amount0', token0Balance)}
                                            >
                                                Max
                                            </Button>
                                        </div>
                                    </div>
                                    <Input
                                        id="amount0"
                                        type="number"
                                        placeholder="0.0"
                                        value={formData.amount0}
                                        onChange={(e) => handleInputChange('amount0', e.target.value)}
                                    />
                                </div>

                                {/* Token1 输入 */}
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <Label htmlFor="amount1">
                                            {getTokenSymbol(formData.token1)} amount1
                                            <span className="text-xs text-muted-foreground ml-1">
                                                ({getTokenName(formData.token1)})
                                            </span>
                                        </Label>
                                        <div className="text-sm text-muted-foreground">
                                            Balance: {formatBalance(token1Balance)} {getTokenSymbol(formData.token1)}
                                            <Button
                                                type="button"
                                                variant="link"
                                                className='cursor-pointer pr-0'
                                                onClick={() => handleSetMaxAmount('amount1', token1Balance)}
                                            >
                                                Max
                                            </Button>
                                        </div>
                                    </div>
                                    <Input
                                        id="amount1"
                                        type="number"
                                        placeholder="0.0"
                                        value={formData.amount1}
                                        onChange={(e) => handleInputChange('amount1', e.target.value)}
                                    />
                                </div>
                            </div>

                            {/* 错误和成功提示 */}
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
                                        {/* 流动性添加成功！ */}
                                        Add Liquidity Successful!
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
                                    Reset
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
                                >
                                    {(currentStep !== 'idle' || isWritePending) ? (
                                        <>
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            {getOperationText()}
                                        </>
                                    ) : (
                                        'Add Liquidity'
                                    )}
                                </Button>
                            </div>

                            {/* 交易详情 */}
                            {mintHash && (
                                <div className="text-sm text-muted-foreground">
                                    <div>Transaction Hash: {mintHash.slice(0, 10)}...{mintHash.slice(-8)}</div>
                                    <div>Status: {isTxLoading ? 'Confirming' : isTxSuccess ? 'Success' : 'Pending'}</div>
                                </div>
                            )}

                            {/* 授权交易详情 */}
                            {approvalHashes.length > 0 && (
                                <div className="text-sm text-muted-foreground">
                                    <div>Authorization Transactions:</div>
                                    {approvalHashes.map((hash, index) => (
                                        <div key={hash}>
                                            Authorization Transaction {index + 1}: {hash.slice(0, 10)}...{hash.slice(-8)}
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