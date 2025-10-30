/*
 * @Description: 
 * @Author: linxu devinlin9679@gmail.com
 * @Date: 2025-10-21 11:12:09
 * @LastEditors: linxu devinlin9679@gmail.com
 * @LastEditTime: 2025-10-30 12:37:54
 */
'use client';

import { useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { useState, useEffect } from 'react';
import { parseEther } from 'viem';
import poolManagerABI from '@/contracts/abi/PoolManager.json';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue, } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { priceToTick, tickToPrice, alignToSpacing, priceToSqrtPriceX96, getTickSpacing, getFeeTier } from '../../utils/tick_utilsx';
import { ArrowUpFromDot } from "lucide-react";
import { formatAddress } from '../../utils/tools';
import { useTokenStore } from '@/app/stores/tokenStore';


interface AddPoolProps {
    contractAddress: `0x${string}`;
    onSuccess?: () => void; // 添加成功回调函数
}

export default function AddPool({ contractAddress, onSuccess }: AddPoolProps) {
    const [formData, setFormData] = useState({
        token0: '',
        token1: '',
        fee: '3000',
        initPrice: '1.0',
        lowerPrice: '0.8',
        upperPrice: '1.2'
    });

    const [mounted, setMounted] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [inTokenList, setInTokenList] = useState(false);

    // 计算得出的值
    const [calculatedValues, setCalculatedValues] = useState({
        sqrtPriceX96: '0',
        tickLower: 0,
        tickUpper: 0,
        currentTick: 0
    });

    // 价格范围（用于滑块）
    const [priceRange, setPriceRange] = useState<[number, number]>([0.8, 1.2]);

    const { writeContract, data: hash, isPending: isWriting, error: writeError, reset: resetWrite } = useWriteContract();
    const { isLoading: isConfirming, isSuccess: isConfirmed, error: receiptError } = useWaitForTransactionReceipt({ hash });

    const { tokens, tokensArray, getTokenSymbol } = useTokenStore();

    useEffect(() => {
        setMounted(true);
    }, []);

    console.log('[777] formData', formData);
    console.log('[78] tokens[formData.token0]', tokens[formData.token0.toLowerCase()], formData.token0);

    // ✅ 核心：自动计算所有派生值
    useEffect(() => {
        try {
            const initPrice = parseFloat(formData.initPrice);
            const lowerPrice = parseFloat(formData.lowerPrice);
            const upperPrice = parseFloat(formData.upperPrice);
            const tickSpacing = getTickSpacing(formData.fee);

            if (initPrice > 0 && lowerPrice > 0 && upperPrice > 0) {
                // 计算 sqrtPriceX96
                const sqrtPriceX96 = priceToSqrtPriceX96(initPrice);

                // 计算 tick 值
                const tickLowerRaw = priceToTick(lowerPrice);
                const tickUpperRaw = priceToTick(upperPrice);
                const currentTickRaw = priceToTick(initPrice);

                // 对齐到 tickSpacing  alignToSpacing这个函数精度不够有问题
                const tickLower = alignToSpacing(tickLowerRaw, tickSpacing);
                const tickUpper = alignToSpacing(tickUpperRaw, tickSpacing);
                const currentTick = alignToSpacing(currentTickRaw, tickSpacing);

                setCalculatedValues({
                    sqrtPriceX96: sqrtPriceX96.toString(),
                    tickLower,
                    tickUpper,
                    currentTick
                });

                // 更新价格区间
                setPriceRange([lowerPrice, upperPrice]);

                // 修改当前价格--->更新slider
                // setSliderValues([lowerPrice, upperPrice]);
            }
        } catch (error) {
            console.error('计算派生值失败:', error);
        }
    }, [formData.initPrice, formData.lowerPrice, formData.upperPrice, formData.fee]);

    useEffect(() => {
        if (isConfirmed && onSuccess) {
            onSuccess();
        }
    }, [isConfirmed, onSuccess]);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
        setErrorMessage('');
    };

    const handleFeeChange = (value: string) => {
        setFormData(prev => ({
            ...prev,
            fee: value
        }));
        setErrorMessage('');
    };

    // ✅ 处理滑块变化
    const handleSliderChange = (values: number[]) => {
        const [lower, upper] = values;
        setFormData(prev => ({
            ...prev,
            lowerPrice: lower.toFixed(6),
            upperPrice: upper.toFixed(6)
        }));
    };

    // 验证价格区间
    const validatePriceRange = (): boolean => {
        const initPrice = parseFloat(formData.initPrice);
        const lowerPrice = parseFloat(formData.lowerPrice);
        const upperPrice = parseFloat(formData.upperPrice);

        if (lowerPrice >= upperPrice) {
            setErrorMessage('最低价必须小于最高价');
            return false;
        }

        if (initPrice < lowerPrice || initPrice > upperPrice) {
            setErrorMessage('初始化价格必须在价格区间内');
            return false;
        }

        if (calculatedValues.tickLower >= calculatedValues.tickUpper) {
            setErrorMessage('tick_lower必须小于tick_upper');
            return false;
        }

        return true;
    };

    const handleCreatePool = async (e: React.FormEvent) => {
        e.preventDefault();

        // 验证代币地址
        if (!formData.token0 || !formData.token1) {
            setErrorMessage('请填写完整的代币地址');
            return;
        }

        const addressRegex = /^0x[a-fA-F0-9]{40}$/;
        if (!addressRegex.test(formData.token0) || !addressRegex.test(formData.token1)) {
            setErrorMessage('代币地址格式不正确');
            return;
        }

        if (formData.token0.toLowerCase() === formData.token1.toLowerCase()) {
            setErrorMessage('Token0和Token1不能相同');
            return;
        }

        // 验证价格区间
        if (!validatePriceRange()) {
            return;
        }

        // 确保token0 < token1
        let token0 = formData.token0;
        let token1 = formData.token1;
        if (token0.toLowerCase() > token1.toLowerCase()) {
            [token0, token1] = [token1, token0];
        }

        const params = {
            token0: token0 as `0x${string}`,
            token1: token1 as `0x${string}`,
            fee: parseInt(formData.fee),
            tickLower: calculatedValues.tickLower,
            tickUpper: calculatedValues.tickUpper,
            sqrtPriceX96: BigInt(calculatedValues.sqrtPriceX96)
        };

        console.log('调用合约参数:', params);

        try {
            writeContract({
                address: contractAddress,
                abi: poolManagerABI,
                functionName: 'createAndInitializePoolIfNecessary',
                args: [params],
                value: parseEther('0.01')
            });
        } catch (error) {
            console.error('调用合约失败:', error);
            if (error instanceof Error) {
                setErrorMessage(`合约调用失败: ${error.message}`);
            }
        }
    };

    const resetForm = () => {
        setFormData({
            token0: '',
            token1: '',
            fee: '3000',
            initPrice: '1.0',
            lowerPrice: '0.8',
            upperPrice: '1.2'
        });
        resetWrite();
        setErrorMessage('');
    };

    // 计算滑块的合理范围（基于初始价格的±50%）
    const getSliderBounds = () => {
        const initPrice = parseFloat(formData.initPrice) || 1.0;
        const minBound = initPrice * 0.5;
        const maxBound = initPrice * 1.5;
        return { min: minBound, max: maxBound };
    };

    const sliderBounds = getSliderBounds();

    if (!mounted) {
        return <div className="p-4">初始化中...</div>;
    }

    return (
        <div className="max-w-2xl mx-auto p-8 bg-white rounded-lg shadow-lg">
            <form onSubmit={handleCreatePool} className="space-y-6">
                {inTokenList ?
                    // {/* 代币地址输入 */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Token0 地址 *
                            </label>
                            <input
                                type="text"
                                name="token0"
                                value={formData.token0}
                                onChange={handleInputChange}
                                placeholder="0x..."
                                className="w-full h-12! px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Token1 地址 *
                            </label>
                            <input
                                type="text"
                                name="token1"
                                value={formData.token1}
                                onChange={handleInputChange}
                                placeholder="0x..."
                                className="w-full h-12! px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                required
                            />
                        </div>
                    </div>
                    :
                    // {/* 代币select */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Token0 地址 *
                            </label>
                            <Select
                                name="token0"
                                value={formData.token0 || ''}
                                onValueChange={(value) => {
                                    const token = tokensArray.find(t => t.address === value);
                                    if (token) setFormData(prev => ({ ...prev, token0: token.address }));
                                }}
                            >
                                <SelectTrigger className="w-full !h-12 !min-h-12 rounded-md flex items-center px-3 cursor-pointer">
                                    <SelectValue placeholder="选择Token0...">
                                        {tokens[formData.token0.toLowerCase()] && (
                                            <div className="flex items-center gap-2">
                                                <div className="h-6 w-6 rounded-full bg-gradient-to-br from-gray-300 to-black flex items-center justify-center text-white text-xs font-bold">
                                                    {tokens[formData.token0.toLowerCase()].symbol[0]}
                                                </div>
                                                <div className="flex flex-col items-start pl-1">
                                                    <p className="font-semibold">{tokens[formData.token0.toLowerCase()].symbol}</p>
                                                    <p className="text-xs text-gray-500">{formatAddress(tokens[formData.token0.toLowerCase()].address)}</p>
                                                </div>
                                            </div>
                                        )}
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    {tokensArray.map((token) => (
                                        <SelectItem
                                            key={token.address}
                                            value={token.address}
                                            disabled={token.address === tokens[formData.token1.toLowerCase()]?.address}
                                        >
                                            <div className="flex items-center gap-3 cursor-pointer">
                                                <div className="h-8 w-8 rounded-full bg-gradient-to-br from-gray-300 to-black flex items-center justify-center text-white text-sm font-bold">
                                                    {token.symbol[0]}
                                                </div>
                                                <div>
                                                    <div className="font-semibold">{token.symbol}</div>
                                                    <div className="text-xs text-gray-500">{token.name}</div>
                                                </div>
                                            </div>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Token1 地址 *
                            </label>
                            <Select
                                name="token1"
                                value={formData.token1 || ''}
                                onValueChange={(value) => {
                                    const token = tokensArray.find(t => t.address === value);
                                    if (token) setFormData(prev => ({ ...prev, token1: token.address }));
                                }}
                            >
                                <SelectTrigger className="w-full !h-12 !min-h-12 rounded-md flex items-center px-3 cursor-pointer">
                                    <SelectValue placeholder="选择Token1...">
                                        {tokens[formData.token1.toLowerCase()] && (
                                            <div className="flex items-center gap-2">
                                                <div className="h-6 w-6 rounded-full bg-gradient-to-br from-gray-300 to-black flex items-center justify-center text-white text-xs font-bold">
                                                    {tokens[formData.token1.toLowerCase()].symbol[0]}
                                                </div>
                                                <div className="flex flex-col items-start pl-1">
                                                    <p className="font-semibold">{tokens[formData.token1.toLowerCase()].symbol}</p>
                                                    <p className="text-xs text-gray-500">{formatAddress(tokens[formData.token1.toLowerCase()].address)}</p>
                                                </div>
                                            </div>
                                        )}
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    {tokensArray.map((token) => (
                                        <SelectItem
                                            key={token.address}
                                            value={token.address}
                                            disabled={token.address === tokens[formData.token0.toLowerCase()]?.address}
                                        >
                                            <div className="flex items-center gap-3 cursor-pointer">
                                                <div className="h-8 w-8 rounded-full bg-gradient-to-br from-gray-300 to-black flex items-center justify-center text-white text-sm font-bold">
                                                    {token.symbol[0]}
                                                </div>
                                                <div>
                                                    <div className="font-semibold">{token.symbol}</div>
                                                    <div className="text-xs text-gray-500">{token.name}</div>
                                                </div>
                                            </div>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                }
                {/**switch 选择 */}
                <div className="flex items-center space-x-2 justify-end">
                    <Switch checked={inTokenList} onCheckedChange={setInTokenList} id="token-address" className='cursor-pointer' />
                    <Label htmlFor="token-address">自定义Token地址</Label>
                </div>
                {/* 费率选择 */}
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        费率等级
                    </label>
                    <Select value={formData.fee} onValueChange={handleFeeChange}>
                        <SelectTrigger className="w-full px-3 py-4 text-md cursor-pointer !h-10">
                            <SelectValue placeholder="费率等级" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                <SelectLabel>费率等级</SelectLabel>
                                <SelectItem value="100"><b>0.01%</b> <span className="text-xs text-gray-500">(Tick Spacing: 1)</span></SelectItem>
                                <SelectItem value="500"><b>0.05%</b> <span className="text-xs text-gray-500">(Tick Spacing: 10)</span></SelectItem>
                                <SelectItem value="3000"><b>0.3%</b> <span className="text-xs text-gray-500">(Tick Spacing: 60)</span></SelectItem>
                                <SelectItem value="10000"><b>1%</b> <span className="text-xs text-gray-500">(Tick Spacing: 200)</span></SelectItem>
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                </div>

                {/* 初始化价格 */}
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        初始化价格 (Token1/Token0) *
                    </label>
                    <input
                        type="number"
                        name="initPrice"
                        value={formData.initPrice}
                        onChange={handleInputChange}
                        placeholder="1.0"
                        step="0.000001"
                        min="0.000001"
                        className="w-full px-3 py-2 font-bold border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        required
                    />
                    <p className="text-xs text-gray-500 mt-1">
                        当前Tick: {calculatedValues.currentTick}
                    </p>
                </div>

                {/* ✅ 价格区间滑块 */}
                <div className="space-y-4">
                    <label className="block text-sm font-medium text-gray-700">
                        价格区间选择
                    </label>

                    <div className="px-2 py-4">
                        <Slider
                            value={priceRange}
                            onValueChange={handleSliderChange}
                            min={sliderBounds.min}
                            max={sliderBounds.max}
                            step={0.000001}
                            minStepsBetweenThumbs={1}
                            className="w-full"
                        />

                        {/* 滑块刻度显示 */}
                        <div className="flex justify-between mt-2 text-xs text-gray-500">
                            <span>{sliderBounds.min.toFixed(6)}</span>
                            <div className='flex flex-col items-center'>
                                <ArrowUpFromDot className="w-8 h-8 text-gray-400 font-bold" />
                                <span className="text-xs text-gray-400 mt-0.5">
                                    {parseFloat(formData.initPrice).toFixed(6)}
                                </span>
                            </div>
                            <span>{sliderBounds.max.toFixed(6)}</span>
                        </div>
                    </div>

                    {/* ✅ 最低价和最高价输入框（与滑块联动） */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                最低价 (Lower Price)
                            </label>
                            <input
                                type="number"
                                name="lowerPrice"
                                value={formData.lowerPrice}
                                onChange={handleInputChange}
                                step="0.000001"
                                min="0.000001"
                                className="w-full font-bold px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                            <p className="text-xs text-gray-600 mt-1 font-medium">
                                tick_lower: {calculatedValues.tickLower}
                            </p>
                            <p className="text-xs text-gray-400 mt-0.5">
                                实际价格: {tickToPrice(calculatedValues.tickLower).toFixed(6)}
                            </p>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                最高价 (Upper Price)
                            </label>
                            <input
                                type="number"
                                name="upperPrice"
                                value={formData.upperPrice}
                                onChange={handleInputChange}
                                step="0.000001"
                                min="0.000001"
                                className="w-full font-bold px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                            <p className="text-xs text-gray-600 mt-1 font-medium">
                                tick_upper: {calculatedValues.tickUpper}
                            </p>
                            <p className="text-xs text-gray-400 mt-0.5">
                                实际价格: {tickToPrice(calculatedValues.tickUpper).toFixed(6)}
                            </p>
                        </div>
                    </div>
                </div>

                {/* sqrtPriceX96显示 */}
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        sqrtPriceX96 (自动计算)
                    </label>
                    <input
                        type="text"
                        value={calculatedValues.sqrtPriceX96}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50 text-sm text-gray-600 font-bold"
                        readOnly
                    />
                </div>

                {/* 错误信息显示 */}
                {errorMessage && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-md">
                        <p className="text-red-600 text-sm">{errorMessage}</p>
                    </div>
                )}

                {/* 操作按钮 */}
                <div className="flex space-x-4 pt-4">
                    <button
                        type="button"
                        onClick={resetForm}
                        className="px-6 py-3 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-500 transition-colors cursor-pointer"
                    >
                        重置
                    </button>
                    <button
                        type="submit"
                        disabled={isWriting || isConfirming}
                        className="flex-1 bg-black text-white cursor-pointer py-3 px-4 rounded-md hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-500 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
                    >
                        {isWriting ? '发送交易...' :
                            isConfirming ? '确认中...' :
                                '创建流动性池'}
                    </button>
                </div>

                {/* 状态显示 */}
                <div className="mt-6 space-y-4">
                    {writeError && (
                        <div className="p-4 bg-red-50 border border-red-200 rounded-md">
                            <h3 className="text-red-800 font-medium">交易错误</h3>
                            <p className="text-red-600 text-sm mt-1">{writeError.message}</p>
                        </div>
                    )}

                    {receiptError && (
                        <div className="p-4 bg-red-50 border border-red-200 rounded-md">
                            <h3 className="text-red-800 font-medium">交易失败</h3>
                            <p className="text-red-600 text-sm mt-1">{receiptError.message}</p>
                        </div>
                    )}

                    {hash && (
                        <div className="p-4 bg-blue-50 border border-blue-200 rounded-md">
                            <h3 className="text-blue-800 font-medium">交易已发送</h3>
                            <p className="text-blue-600 text-sm break-all mt-1">
                                交易哈希: {hash}
                            </p>
                        </div>
                    )}

                    {isConfirmed && (
                        <div className="p-4 bg-green-50 border border-green-200 rounded-md">
                            <h3 className="text-green-800 font-medium">✅ 交易确认成功！</h3>
                            <p className="text-green-600 text-sm mt-1">
                                流动性池已成功创建并初始化
                            </p>
                        </div>
                    )}
                </div>

                {/* 参数说明 */}
                <div className="mt-8 p-4 bg-green-100 rounded-md">
                    <h3 className="font-bold text-gray-800 mb-2">📋 Pool配置信息</h3>
                    <ul className="text-sm text-gray-600 space-y-1">
                        <li>• <strong>Pair: </strong><span className="font-bold">{getTokenSymbol(formData.token0.toLowerCase())}</span>/<span className="font-bold">{getTokenSymbol(formData.token1.toLowerCase())}</span><span className="text-xs text-gray-500 ml-2">{formatAddress(formData.token0)}/{formatAddress(formData.token1)}</span></li>
                        <li>• <strong>价格区间: </strong>({tickToPrice(calculatedValues.tickLower).toFixed(6)}-{tickToPrice(calculatedValues.tickUpper).toFixed(6)})</li>
                        {/* <li>• <strong>tick值</strong>: ({calculatedValues.tickLower}-{calculatedValues.tickUpper})</li> */}
                        <li>• <strong>费率Fee: </strong>{getFeeTier(Number(formData.fee))}</li>
                        <li>• <strong>初始价格: </strong>{formData.initPrice}</li>
                    </ul>
                </div>
            </form>
        </div>
    );
}