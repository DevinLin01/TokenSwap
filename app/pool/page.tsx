'use client'

import React, { useState, useEffect } from 'react'
import { MoreHorizontal, ArrowUpDown, SquareX } from "lucide-react"
import { useReadContract } from 'wagmi'
import poolManagerAbi from '../../contracts/abi/PoolManager.json'
// 在组件中添加Suspense组件以处理加载状态
import { Suspense } from 'react';
const AddPool = React.lazy(() => import('../components/poolManager/AddPool'));
import MiniPriceChart from '../components/common/MiniPriceChart'
import { useReactTable, getCoreRowModel, getFilteredRowModel, getPaginationRowModel, ColumnDef, flexRender } from '@tanstack/react-table'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue, } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, } from '@/components/ui/table'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, } from "@/components/ui/dropdown-menu"
import { priceToTick, tickToPrice, alignToSpacing, priceToSqrtPriceX96, getTickSpacing, getFeeTier } from '../utils/tick_utilsx';
import { formatAddress } from '../utils/tools';
import { useTokensInfo } from '../hooks/useTokensInfo'
import { TokenInfo } from '../types'
import { useTokenStore } from '../stores/tokenStore'


// 1️⃣ Pool类型
type Pool = {
    poolId: string
    token0: string
    token1: string
    currentPrice?: string
    priceRange?: string
    liquidity: number
    fee: number
}



export default function PoolManager() {
    const [filter, setFilter] = useState('')
    const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 })
    // 添加状态来存储处理后的合约数据
    const [contractPools, setContractPools] = useState<Pool[]>([])
    const [showAddPool, setShowAddPool] = useState(false)
    // 新增：存储唯一的token地址
    const [uniqueTokenAddresses, setUniqueTokenAddresses] = useState<string[]>([])
    // 添加刷新列表的状态触发器
    const [refreshTrigger, setRefreshTrigger] = useState(0);

    // 2️⃣ 定义表头
    const columns: ColumnDef<Pool>[] = [
        {
            accessorKey: 'poolId',
            header: 'Pool ID',
            cell: ({ row }) => <div>{formatAddress(row.getValue('poolId'))}</div>,
        },
        {
            accessorKey: 'token0',
            header: 'Token0',
            // 使 token0 字体加粗,省略显示address, 例如: 0x1234...5678
            cell: ({ row }) => <div className="font-medium">
                <p>{getTokenSymbol(row.getValue('token0'))}</p>
                <span className="text-xs text-gray-500">
                    {formatAddress(row.getValue('token0'))}
                </span>
            </div>,
        },
        {
            accessorKey: 'token1',
            header: 'Token1',
            // 使 token1 字体加粗,省略显示address, 例如: 0x1234...5678
            cell: ({ row }) => <div className="font-medium">
                <p>{getTokenSymbol(row.getValue('token1'))}</p>
                <span className="text-xs text-gray-500">
                    {formatAddress(row.getValue('token1'))}
                </span>
            </div>,
        },
        {
            accessorKey: 'currentPrice',
            header: 'Current Price',
            cell: ({ row }) => <div className="font-medium">{row.getValue('currentPrice')}</div>,
        },
        {
            accessorKey: 'priceRange',
            header: 'Price Range',
            cell: ({ row }) => <div>{row.getValue('priceRange')}</div>,
        },
        {
            accessorKey: 'liquidity',
            header: 'Liquidity',
            cell: ({ row }) => <div>{row.getValue('liquidity')}</div>,
        },
        {
            accessorKey: 'fee',
            header: 'Fee (%)',
            cell: ({ row }) => <div>{row.getValue('fee') as number > 3000 ? <Badge variant="secondary" className="bg-red-100 text-red-700">
                {getFeeTier(row.getValue('fee'))}
            </Badge> : <Badge variant="secondary" className="bg-green-100 text-green-700">
                {getFeeTier(row.getValue('fee'))}
            </Badge>}</div>,
        },
        // ✅ 新增：价格曲线列
        {
            accessorKey: 'priceChart',
            header: 'Price Chart',
            cell: ({ row }) => {
                // 根据价格变化生成趋势
                const generateTrend = (): 'up' | 'down' | 'neutral' => {
                    const random = Math.random();
                    if (random > 0.6) return 'up';
                    if (random < 0.4) return 'down';
                    return 'neutral';
                };

                return (
                    <div>
                        <MiniPriceChart trend={generateTrend()} />
                    </div>
                );
            },
        },
    ]

    // 2. 修改useReadContract调用，添加refreshTrigger依赖
    const { data: pools, isLoading, refetch } = useReadContract({
        address: process.env.NEXT_PUBLIC_POOLMANAGER as `0x${string}`,
        abi: poolManagerAbi,
        functionName: 'getAllPools',
        query: {
            refetchInterval: refreshTrigger > 0 ? undefined : 10000, // 可选：成功后停止自动刷新
        },
    });
    // 3. 创建刷新列表的函数
    const handleRefreshPools = () => {
        setShowAddPool(false); // 关闭弹窗
        setRefreshTrigger(prev => prev + 1); // 触发重新渲染
        refetch(); // 立即重新获取数据
    };
    // 4.处理合约Pools数据
    useEffect(() => {
        if (pools && Array.isArray(pools)) {
            console.log('Pools from contract:', pools)
            // 这里需要根据实际的合约返回结构进行适配
            const processedPools: Pool[] = pools.map((pool: any, index: number) => ({
                poolId: pool.pool || 'Unknown',
                token0: pool.token0 || 'Unknown',
                token1: pool.token1 || 'Unknown',
                currentPrice: tickToPrice(pool.tick) ? tickToPrice(pool.tick).toFixed(6) : undefined,
                priceRange: tickToPrice(pool.tickLower) && tickToPrice(pool.tickUpper) ?
                    `${tickToPrice(pool.tickLower).toFixed(6)} - ${tickToPrice(pool.tickUpper).toFixed(6)}` : 'N/A',
                liquidity: Number(pool.liquidity || 0),
                fee: Number(pool.fee || 0)
            }))
            setContractPools(processedPools)
        }
    }, [pools])

    // 2. 创建池子pool，writeContract createAndInitializePoolIfNecessary

    // 创建table实例
    const table = useReactTable({
        data: contractPools,
        columns,
        state: {
            globalFilter: filter,
            pagination,
        },
        onGlobalFilterChange: setFilter,
        onPaginationChange: setPagination,
        getCoreRowModel: getCoreRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
    })

    type Pair = {
        token0: string;
        token1: string;
    }

    // 读取getPairs函数
    const { data: pairs } = useReadContract({
        address: process.env.NEXT_PUBLIC_POOLMANAGER as `0x${string}`,
        abi: poolManagerAbi,
        functionName: 'getPairs',
    });

    console.log('现有Pairs数据:', pairs);

    // 存储所有唯一的token地址
    useEffect(() => {
        if (pairs && Array.isArray(pairs)) {
            const tokens = new Set<string>();
            pairs.forEach((pair: Pair) => {
                tokens.add(pair.token0);
                tokens.add(pair.token1);
            });
            setUniqueTokenAddresses(Array.from(tokens));
        }
    }, [pairs])

    // 使用zustand状态管理代币信息
    const { tokens: store_tokens, isLoading: isTokensLoading, setTokens, getTokenSymbol, getTokenName, getTokenDecimals } = useTokenStore();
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
        setTokens(tokenInfo);
    }, [uniTokens, setTokens]);

    return (
        <div className="p-6 space-y-6">
            <div className="flex items-center justify-between">
                <div className="text-xl font-bold px-4">Pool List</div>
                <div className="flex items-center space-x-8">
                    <Input
                        placeholder="filter token0 or token1..."
                        value={filter ?? ''}
                        onChange={(e) => setFilter(e.target.value)}
                        className="w-64"
                    />
                    <Button onClick={() => setShowAddPool(true)} className="cursor-pointer">Add Pool</Button>
                </div>
            </div>

            <div className="p-4">
                {/* 添加加载状态显示 */}
                {isLoading && <div className="text-center py-4">Loading...</div>}
                <Table>
                    <TableHeader>
                        {table.getHeaderGroups().map((headerGroup) => (
                            <TableRow key={headerGroup.id}>
                                {headerGroup.headers.map((header) => (
                                    <TableHead key={header.id} className='px-4 py-4 font-bold'>
                                        {flexRender(header.column.columnDef.header, header.getContext())}
                                    </TableHead>
                                ))}
                                <TableHead className="text-right font-bold">Actions</TableHead>
                            </TableRow>
                        ))}
                    </TableHeader>
                    <TableBody>
                        {table.getRowModel().rows?.length ? (
                            table.getRowModel().rows.map((row) => (
                                <TableRow key={row.id}>
                                    {row.getVisibleCells().map((cell) => (
                                        <TableCell key={cell.id} className='px-4 py-4'>
                                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                        </TableCell>
                                    ))}
                                    <TableCell className="text-right">
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="icon" className="cursor-pointer">
                                                    <MoreHorizontal className="h-4 w-4" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                {/* <DropdownMenuLabel>Detail</DropdownMenuLabel> */}
                                                <DropdownMenuItem>View Detail</DropdownMenuItem>
                                                <DropdownMenuItem>Add Position</DropdownMenuItem>
                                                <DropdownMenuSeparator />
                                                <DropdownMenuItem className="text-red-500">
                                                    Delete
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </TableCell>
                                </TableRow>
                            ))
                        ) : (
                            <TableRow className='px-4 py-4'>
                                <TableCell colSpan={columns.length} className="text-center">
                                    No data available
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>

            {/* 分页控制区 */}
            <div className="flex items-center justify-between p-4">
                <div className="text-sm text-muted-foreground space-x-4">
                    {/* <span>当前第 {table.getState().pagination.pageIndex + 1} /{' '}
                        {table.getPageCount()} 页</span>
                    <span>共 {table.getRowCount()} 条</span> */}
                    {table.getState().pagination.pageIndex + 1}-{Math.min(table.getState().pagination.pageIndex + table.getState().pagination.pageSize, table.getRowCount())} of {table.getRowCount()} Items
                </div>

                <div className="flex space-x-2">
                    {/* 可选：切换每页条数 */}
                    <div>
                        <Select value={pagination.pageSize.toString()} onValueChange={(v) =>
                            setPagination((p) => ({ ...p, pageSize: Number(v) }))
                        }>
                            <SelectTrigger className="w-[80px] mr-2 cursor-pointer" size="sm">
                                <SelectValue placeholder="每页条数" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    <SelectLabel>PageSize</SelectLabel>
                                    <SelectItem value="5">5</SelectItem>
                                    <SelectItem value="10">10</SelectItem>
                                    <SelectItem value="15">15</SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </div>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => table.previousPage()}
                        disabled={!table.getCanPreviousPage()}
                        className="cursor-pointer"
                    >
                        Previous
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => table.nextPage()}
                        disabled={!table.getCanNextPage()}
                        className="cursor-pointer"
                    >
                        Next
                    </Button>
                </div>
            </div>

            {/* 弹窗添加池子 */}
            {!!showAddPool && (
                <div className="fixed inset-0 bg-black/50 bg-opacity-50 flex items-center justify-center">
                    <div className="bg-white p-6 rounded-lg shadow-lg overflow-y-auto max-h-full w-full max-w-2xl">
                        <div className='flex items-center justify-between mb-4'>
                            <h2 className="text-xl font-bold">创建流动性池</h2>
                            <Button className='cursor-pointer hover:bg-red-100 rounded-full' variant="ghost" size="icon-lg" onClick={() => setShowAddPool(false)}>
                                <SquareX className='h-4 w-4 hover:font-bold' />
                            </Button>
                        </div>
                        {/* <AddPool contractAddress={process.env.NEXT_PUBLIC_POOLMANAGER as `0x${string}`}
                            onSuccess={handleRefreshPools} /> */}
                        <Suspense fallback={<div>Loading...</div>}>
                            <AddPool contractAddress={process.env.NEXT_PUBLIC_POOLMANAGER as `0x${string}`}
                                onSuccess={handleRefreshPools} />
                        </Suspense>
                    </div>
                </div>
            )}
        </div>
    )
}
