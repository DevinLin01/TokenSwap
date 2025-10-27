// components/PositionTable.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Loader2, Trash2, CircleCheckBig, SquareX, HandCoins, Flame, Loader } from 'lucide-react';
import { formatUnits } from 'viem';
import POSITION_MANAGER_ABI from '../../contracts/abi/PositionManager.json';
import { PositionInfo, TokenInfo } from '../types/index';
import { Suspense } from 'react';
const AddLiquidity = React.lazy(() => import('../components/positionManager/AddLiquidity'));
import { useTokensInfo } from '../hooks/useTokensInfo';
import { useTokenStore } from '../stores/tokenStore';

const POSITION_MANAGER_ADDRESS = process.env.NEXT_PUBLIC_POSITIONMANAGER || '';

export default function PositionTable() {
    const { address, isConnected } = useAccount();
    const [positions, setPositions] = useState<PositionInfo[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [tokenSymbols, setTokenSymbols] = useState<Record<string, string>>({});
    // 添加状态变量存储交易哈希
    const [removeLiquidityHash, setRemoveLiquidityHash] = useState<`0x${string}` | null>(null);
    const [collectFeesHash, setCollectFeesHash] = useState<`0x${string}` | null>(null);
    const itemsPerPage = 10;
    const [currentOperation, setCurrentOperation] = useState<'remove' | 'collect' | null>(null);
    const [showAddPool, setShowAddPool] = useState(false)
    // const [tokenInfo, SetTokenInfo] = useState<Record<string, TokenInfo>>({});
    const [uniqueTokenAddresses, setUniqueTokenAddresses] = useState<string[]>([]);

    // 从 store 中获取状态和方法
    const { tokens: store_tokens, isLoading: isTokensLoading, setTokens, getTokenSymbol, getTokenName, getTokenDecimals } = useTokenStore();

    const { writeContract, data: writeData } = useWriteContract();

    // 刷新头寸数据
    const handleRefreshPositions = () => {
        setShowAddPool(false);
        refetchPositions();
    };

    // 获取所有头寸
    const { data: allPositions, refetch: refetchPositions } = useReadContract({
        address: POSITION_MANAGER_ADDRESS as `0x${string}`,
        abi: POSITION_MANAGER_ABI,
        functionName: 'getAllPositions',
    });

    // // 获取用户拥有的 NFT 数量
    // const { data: userBalance } = useReadContract({
    //     address: POSITION_MANAGER_ADDRESS as `0x${string}`,
    //     abi: POSITION_MANAGER_ABI,
    //     functionName: 'balanceOf',
    //     args: [address!],
    //     query: {
    //         enabled: !!address,
    //     },
    // });

    // 处理头寸数据
    useEffect(() => {
        if (allPositions && address) {
            setIsLoading(true);
            try {
                // 过滤出属于当前用户的头寸
                const userPositions = (allPositions as any[]).filter(
                    (position: any) => position.owner.toLowerCase() === address.toLowerCase()
                );

                // 转换为 PositionInfo 格式
                const formattedPositions: PositionInfo[] = userPositions.map((position: any) => ({
                    id: position.id.toString(),
                    owner: position.owner,
                    token0: position.token0,
                    token1: position.token1,
                    index: position.index,
                    fee: position.fee,
                    liquidity: position.liquidity.toString(),
                    tickLower: position.tickLower,
                    tickUpper: position.tickUpper,
                    tokensOwed0: position.tokensOwed0.toString(),
                    tokensOwed1: position.tokensOwed1.toString(),
                    feeGrowthInside0LastX128: position.feeGrowthInside0LastX128.toString(),
                    feeGrowthInside1LastX128: position.feeGrowthInside1LastX128.toString(),
                    status: formatPositionStatus(position.liquidity.toString(), position.tokensOwed0.toString(), position.tokensOwed1.toString()), // 根据实际情况判断状态(添加了流动性就是Active, remove后可以改为Pending, Collect操作后变为Closed)
                }));

                console.log('[1] formattedPositions:', formattedPositions);
                setPositions(formattedPositions);

                // 收集代币地址以获取符号
                const tokens = new Set<string>();
                formattedPositions.forEach(position => {
                    tokens.add(position.token0);
                    tokens.add(position.token1);
                });

                const addresses = Array.from(tokens).filter(addr => addr !== '0x0000000000000000000000000000000000000000');
                setUniqueTokenAddresses(addresses);

                // 这里应该调用代币合约获取符号，暂时使用简化版本
                const symbols: Record<string, string> = {};
                Array.from(tokens).forEach(token => {
                    symbols[token] = `${token.slice(0, 6)}...${token.slice(-4)}`;
                });
                setTokenSymbols(symbols);

            } catch (error) {
                console.error('Error processing positions:', error);
            } finally {
                setIsLoading(false);
            }
        }
    }, [allPositions, address]);

    // 移除流动性的交易监控
    const { isLoading: isRemoveLoading, isSuccess: isRemoveSuccess } = useWaitForTransactionReceipt({
        hash: removeLiquidityHash as `0x${string}`, // 这里需要传入实际的交易哈希
    });

    // 收集费用的交易监控
    const { isLoading: isCollectLoading, isSuccess: isCollectSuccess } = useWaitForTransactionReceipt({
        hash: collectFeesHash as `0x${string}`, // 这里需要传入实际的交易哈希
    });

    // 监听写入结果
    useEffect(() => {
        if (writeData) {
            // 根据当前操作类型设置对应的哈希
            if (currentOperation === 'remove') {
                setRemoveLiquidityHash(writeData);
            } else if (currentOperation === 'collect') {
                setCollectFeesHash(writeData);
            }
        }
    }, [writeData]);

    // 交易完成后重置状态
    useEffect(() => {
        if (isRemoveSuccess || isCollectSuccess) {
            setCurrentOperation(null);
            refetchPositions();
        }
    }, [isRemoveSuccess, isCollectSuccess]);

    // 使用自定义hook获取代币信息
    const { tokensInfo: uniTokens, isLoading: isUniTokensLoading } = useTokensInfo(uniqueTokenAddresses);
    useEffect(() => {
        if (uniTokens.length === 0) {
            return;
        }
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
        // SetTokenInfo(tokenInfo);
        // store 中设置代币信息
        setTokens(tokenInfo);
    }, [uniTokens, setTokens]); // 关键：监听 uniTokens 的变化

    // 统计不同状态的头寸数量
    const activePositions = positions.filter(p => p.status === 'Active').length;
    const pendingPositions = positions.filter(p => p.status === 'Pending').length;
    const closedPositions = positions.filter(p => p.status === 'Closed').length;

    // 分页计算
    const totalPages = Math.ceil(positions.length / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const currentPositions = positions.slice(startIndex, startIndex + itemsPerPage);

    // 将 tick 转换为价格范围
    const tickToPriceRange = (tickLower: number, tickUpper: number): string => {
        const priceLower = (1.0001 ** tickLower).toFixed(6);
        const priceUpper = (1.0001 ** tickUpper).toFixed(6);
        return `${priceLower} – ${priceUpper}`;
    };

    // 格式化头寸状态显示
    const formatPositionStatus = (liquidity: string, tokensOwed0: string, tokensOwed1: string): 'Active' | 'Pending' | 'Closed' => {
        console.log(liquidity, tokensOwed0, tokensOwed1)
        return liquidity !== '0' ? 'Active' : (tokensOwed0 !== '0' || tokensOwed1 !== '0' ? 'Pending' : 'Closed');
    };

    // 格式化流动性数量
    const formatLiquidity = (liquidity: string): string => {
        try {
            const num = BigInt(liquidity);
            if (num > BigInt(1e18)) {
                return (Number(num) / 1e18).toExponential(4);
            }
            return num.toString();
        } catch {
            return liquidity;
        }
    };

    // 获取代币符号
    const formatTokenSymbol = (address: string): string => {
        return tokenSymbols[address] || `${address.slice(0, 6)}...${address.slice(-4)}`;
    };

    // 格式化费率显示
    const formatFee = (fee: number): string => {
        return (fee / 10000).toFixed(2) + '%';
    };

    // 格式化代币数量
    const formatTokenAmount = (amount: string, decimals: number = 18): string => {
        try {
            return parseFloat(formatUnits(BigInt(amount), decimals)).toFixed(6);
        } catch {
            return amount;
        }
    };

    // 移除流动性
    const handleRemoveLiquidity = (positionId: string) => {
        if (!address) return;

        try {
            setCurrentOperation('remove');
            writeContract({
                address: POSITION_MANAGER_ADDRESS as `0x${string}`,
                abi: POSITION_MANAGER_ABI,
                functionName: 'burn',
                args: [BigInt(positionId)],
            });
        } catch (error) {
            console.error('Error removing liquidity:', error);
            setCurrentOperation(null);
        }
    };

    // 收集费用
    const handleCollectFees = (positionId: string) => {
        if (!address) return;

        try {
            setCurrentOperation('collect');
            writeContract({
                address: POSITION_MANAGER_ADDRESS as `0x${string}`,
                abi: POSITION_MANAGER_ABI,
                functionName: 'collect',
                args: [BigInt(positionId), address],
            });
        } catch (error) {
            console.error('Error collecting fees:', error);
            setCurrentOperation(null);

        }
    };

    if (!isConnected) {
        return (
            <Card className="w-full">
                <CardHeader>
                    <CardTitle>Your Positions</CardTitle>
                    <CardDescription>
                        Connect your wallet to view your liquidity positions
                    </CardDescription>
                </CardHeader>
            </Card>
        );
    }

    return (
        <div className="p-6 space-y-6">
            {/* title信息 */}
            {/* <div className="flex items-center justify-between">
                <div className="text-xl font-bold px-4">Your Positions</div>
            </div> */}

            {/* 头寸表格 */}
            <Card>
                <CardHeader className="flex items-center justify-between px-4">
                    <div className='flex items-center justify-between'>
                        <div>
                            <CardTitle className="text-xl font-bold px-4">All Positions</CardTitle>
                            <CardDescription className='px-4'>
                                {positions.length > 0 ? `You own ${positions.length} position(s)` : 'Loading...'}
                            </CardDescription>
                        </div>
                        <CardContent>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <div className="text-center bg-green-50 p-2 rounded-lg">
                                    <div className="text-xl font-bold text-green-600">{activePositions}</div>
                                    <div className="text-sm text-muted-foreground">Active</div>
                                </div>
                                <div className="text-center bg-yellow-50 p-2 rounded-lg">
                                    <div className="text-xl font-bold text-yellow-600">{pendingPositions}</div>
                                    <div className="text-sm text-muted-foreground">Pending Collection</div>
                                </div>
                                <div className="text-center bg-gray-50 p-2 rounded-lg">
                                    <div className="text-xl font-bold text-gray-600">{closedPositions}</div>
                                    <div className="text-sm text-muted-foreground">Closed</div>
                                </div>
                                <div className="text-center bg-blue-50 p-2 rounded-lg">
                                    <div className="text-xl font-bold text-blue-600">{positions.length}</div>
                                    <div className="text-sm text-muted-foreground">Total</div>
                                </div>
                            </div>
                        </CardContent>
                    </div>
                    <Button onClick={() => setShowAddPool(true)} className="cursor-pointer">Add Position</Button>
                </CardHeader>
                <CardContent>
                    {isLoading ? (
                        <div className="flex justify-center items-center py-8">
                            <Loader2 className="h-8 w-8 animate-spin" />
                            <span className="ml-2">Loading positions...</span>
                        </div>
                    ) : positions.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                            No liquidity positions found
                        </div>
                    ) : (
                        <>
                            <Table className='mt-4'>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className='font-bold'>Position ID</TableHead>
                                        <TableHead className='font-bold'>Token Pair</TableHead>
                                        <TableHead className='font-bold'>Fee Tier</TableHead>
                                        <TableHead className='font-bold'>Price Range</TableHead>
                                        <TableHead className='font-bold'>Liquidity</TableHead>
                                        <TableHead className='font-bold'>Status</TableHead>
                                        <TableHead className='font-bold'>Pending Fees</TableHead>
                                        <TableHead className='font-bold'>Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {currentPositions.map((position) => (
                                        <TableRow key={position.id}>
                                            <TableCell className="font-medium">
                                                {position.id}
                                            </TableCell>
                                            <TableCell className="font-medium">
                                                <p>{getTokenSymbol(position.token0.toLowerCase())} / {getTokenSymbol(position.token1.toLowerCase())}</p>
                                                <span className='text-muted-foreground text-xs'>{formatTokenSymbol(position.token0)} / {formatTokenSymbol(position.token1)}</span>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="secondary" className="bg-green-100 text-green-700">
                                                    {formatFee(position.fee)}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>
                                                {tickToPriceRange(position.tickLower, position.tickUpper)}
                                            </TableCell>
                                            <TableCell>{formatLiquidity(position.liquidity)}</TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant="outline"
                                                    className={
                                                        position.status === 'Active'
                                                            ? 'bg-green-100 text-green-700 border-green-200'
                                                            : (position.status === 'Pending' ? 'bg-yellow-100 text-yellow-700 border-yellow-200' : 'bg-gray-100 text-gray-700')
                                                    }
                                                >
                                                    {position.status === 'Active' ? <Flame className="inline-block w-4 h-4 text-green-500 mr-1" /> : position.status === 'Pending' ? <Loader className="inline-block w-4 h-4 text-yellow-500 mr-1" /> : <CircleCheckBig className="inline-block w-4 h-4 text-gray-500 mr-1" />} {position.status}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>
                                                {position.tokensOwed0 !== '0' || position.tokensOwed1 !== '0' ? (
                                                    <div className="text-sm text-gray-700 py-2">
                                                        <div>{formatTokenAmount(position.tokensOwed0)}<span className="text-muted-foreground text-xs pl-2">{getTokenSymbol(position.token0.toLowerCase())}</span></div>
                                                        <div>{formatTokenAmount(position.tokensOwed1)}<span className="text-muted-foreground text-xs pl-2">{getTokenSymbol(position.token1.toLowerCase())}</span></div>
                                                    </div>
                                                ) : (
                                                    <div className="text-sm text-gray-500 py-2">0</div>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex space-x-2">
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => handleRemoveLiquidity(position.id)}
                                                        disabled={isRemoveLoading || position.status !== 'Active'}
                                                        className="text-red-600 border-red-200 hover:bg-red-50 cursor-pointer disabled:cursor-not-allowed"
                                                    >
                                                        {isRemoveLoading ? (
                                                            <Loader2 className="h-4 w-4 animate-spin" />
                                                        ) : (
                                                            <Trash2 className="h-4 w-4 mr-1" />
                                                        )}
                                                        Remove
                                                    </Button>
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => handleCollectFees(position.id)}
                                                        disabled={isCollectLoading || (position.tokensOwed0 === '0' && position.tokensOwed1 === '0')}
                                                        className="text-green-600 border-green-200 hover:bg-green-50 cursor-pointer disabled:cursor-not-allowed"
                                                    >
                                                        {isCollectLoading ? (
                                                            <Loader2 className="h-4 w-4 animate-spin" />
                                                        ) : (
                                                            <HandCoins className="h-4 w-4 mr-1" />
                                                        )}
                                                        Collect
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>

                            {/* 分页控件 */}
                            {totalPages > 1 && (
                                <div className="flex items-center justify-between mt-4">
                                    <div className="text-sm text-muted-foreground">
                                        {startIndex + 1}-{Math.min(startIndex + itemsPerPage, positions.length)} of {positions.length} Items
                                    </div>
                                    <div className="flex space-x-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            disabled={currentPage === 1}
                                            onClick={() => setCurrentPage(currentPage - 1)}
                                            className="cursor-pointer"
                                        >
                                            Previous
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            disabled={currentPage === totalPages}
                                            onClick={() => setCurrentPage(currentPage + 1)}
                                            className="cursor-pointer"
                                        >
                                            Next
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </CardContent>
            </Card>

            {/* 弹窗添加池子 */}
            {!!showAddPool && (
                <div className="fixed inset-0 bg-black/50 bg-opacity-50 flex items-center justify-center">
                    <div className="bg-white p-6 rounded-lg shadow-lg overflow-y-auto max-h-full w-full max-w-2xl">
                        <div className='flex items-center justify-between mb-4'>
                            <h2 className="text-xl font-bold">添加流动性</h2>
                            <Button className='cursor-pointer hover:bg-red-100 rounded-full' variant="ghost" size="icon-lg" onClick={() => setShowAddPool(false)}>
                                <SquareX className='h-4 w-4 hover:font-bold' />
                            </Button>
                        </div>
                        {/* <AddPool contractAddress={process.env.NEXT_PUBLIC_POOLMANAGER as `0x${string}`}
                                        onSuccess={handleRefreshPools} /> */}
                        <Suspense fallback={<div>加载中...</div>}>
                            <AddLiquidity onSuccess={handleRefreshPositions} />
                        </Suspense>
                    </div>
                </div>
            )}
        </div>
    );
}