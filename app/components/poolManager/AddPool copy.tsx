'use client';

import { useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { useState, useEffect } from 'react';
import { parseUnits, parseEther } from 'viem';
import poolManagerABI from '@/contracts/abi/PoolManager.json';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { calculateDefaultTicks, sqrtPriceX96ToPrice } from '../../utils/priceCalculation';

interface AddPoolProps {
  contractAddress: `0x${string}`;
}

export default function AddPool({ contractAddress }: AddPoolProps) {
  const [formData, setFormData] = useState({
      token0: '0x2731e51aFF4615796D44B37a9d2E7970d88E331a',
      token1: '0xa4F9a0FCAce423B1AC9497705c4470A713cF839c',
      fee: '3000',
      tickLower: '-780',
      tickUpper: '960',
      sqrtPriceX96: '79228162514264337593543950336',
      price: '1.0' // 添加价格输入字段
  });

  const [mounted, setMounted] = useState(false);
  const [calculatedSqrtPrice, setCalculatedSqrtPrice] = useState('0');
  const [errorMessage, setErrorMessage] = useState('');

  // 根据费率获取tick间距
  const getTickSpacing = (fee: string): number => {
    switch (fee) {
      case '100': return 1;
      case '500': return 10;
      case '3000': return 60;
      case '10000': return 200;
      default: return 60;
    }
  };

  // 计算sqrtPriceX96的辅助函数（基于价格）
  const calculateSqrtPriceFromPrice = (price: number): string => {
    try {
      const sqrtPrice = Math.sqrt(price);
      const sqrtPriceX96 = BigInt(Math.floor(sqrtPrice * 2 ** 96));
      return sqrtPriceX96.toString();
    } catch (error) {
      console.error('计算sqrtPriceX96失败:', error);
      return '0';
    }
  };

    // 计算Tick_Lower和tick_Upper的辅助函数（基于价格）
  const calculateTicksFromPrice = (price: number): {tickLower: number, tickUpper: number} => {
    try {
      const { tickLower, tickUpper } = calculateDefaultTicks(price);
      return { tickLower, tickUpper };
    } catch (error) {
      console.error('计算ticks失败:', error);
      return { tickLower: 0, tickUpper: 0 };
    }
  };

  // 验证并调整tick值
  const validateAndAdjustTicks = (tickLower: number, tickUpper: number, fee: string): {valid: boolean, adjustedLower: number, adjustedUpper: number, message: string} => {
    const tickSpacing = getTickSpacing(fee);
    
    // 确保tickLower < tickUpper
    if (tickLower >= tickUpper) {
      return { valid: false, adjustedLower: tickLower, adjustedUpper: tickUpper, message: 'tickLower必须小于tickUpper' };
    }
    
    // 检查tick值范围 - Uniswap v3的tick范围通常是[-887272, 887272]
    if (tickLower < -887272 || tickUpper > 887272) {
      return { valid: false, adjustedLower: tickLower, adjustedUpper: tickUpper, message: 'tick值超出有效范围[-887272, 887272]' };
    }
    
    // 检查是否是tickSpacing的整数倍
    const adjustedLower = Math.floor(tickLower / tickSpacing) * tickSpacing;
    const adjustedUpper = Math.floor(tickUpper / tickSpacing) * tickSpacing;
    
    let message = '';
    if (adjustedLower !== tickLower || adjustedUpper !== tickUpper) {
      message = `tick值已自动调整为tickSpacing的整数倍：${adjustedLower}, ${adjustedUpper}`;
    }
    
    return { valid: true, adjustedLower, adjustedUpper, message };
  };

  // 使用wagmi的writeContract hook
  const {
    writeContract,
    data: hash,
    isPending: isWriting,
    error: writeError,
    reset: resetWrite
  } = useWriteContract();

  // 等待交易确认
  const {
    isLoading: isConfirming,
    isSuccess: isConfirmed,
    error: receiptError
  } = useWaitForTransactionReceipt({ hash });

  useEffect(() => {
    setMounted(true);
  }, []);

  // 当价格变化时自动计算sqrtPriceX96
  useEffect(() => {
    if (formData.price && parseFloat(formData.price) > 0) {
      const price = parseFloat(formData.price);
      const sqrtPrice = calculateSqrtPriceFromPrice(price);
      const { tickLower, tickUpper } = calculateTicksFromPrice(price);
      setCalculatedSqrtPrice(sqrtPrice);
      setFormData(prev => ({
        ...prev,
        sqrtPriceX96: sqrtPrice,
        tickLower: tickLower.toString(),
        tickUpper: tickUpper.toString()
      }));
    }
  }, [formData.price]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    
    // 清除之前的错误信息
    setErrorMessage('');
  };

  const handleFeeChange = (value: string) => {
    setFormData(prev => ({
        ...prev,
        fee: value
    }));
    setErrorMessage('');
  };

  const handleCreatePool = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // 验证输入
    if (!formData.token0 || !formData.token1) {
      alert('请填写完整的代币地址');
      return;
    }

    // 检查代币地址格式
    const addressRegex = /^0x[a-fA-F0-9]{40}$/;
    if (!addressRegex.test(formData.token0) || !addressRegex.test(formData.token1)) {
      setErrorMessage('代币地址格式不正确');
      return;
    }

    // 确保token0和token1不同
    if (formData.token0.toLowerCase() === formData.token1.toLowerCase()) {
      setErrorMessage('Token0和Token1不能相同');
      return;
    }

    // 确保token0 < token1（Uniswap要求）
    let token0 = formData.token0;
    let token1 = formData.token1;
    if (token0.toLowerCase() > token1.toLowerCase()) {
        [token0, token1] = [token1, token0];
    }

    // 验证和调整tick值
    const { valid, adjustedLower, adjustedUpper, message } = validateAndAdjustTicks(
      parseInt(formData.tickLower || '0'),
      parseInt(formData.tickUpper || '0'),
      formData.fee
    );

    if (!valid) {
      setErrorMessage(message);
      return;
    }

    // 检查sqrtPriceX96是否有效
    if (!formData.sqrtPriceX96 || formData.sqrtPriceX96 === '0') {
      setErrorMessage('sqrtPriceX96值无效，请检查价格输入');
      return;
    }

    // 如果有调整信息，显示给用户
    if (message) {
      alert(message);
    }

    const params = {
      token0: token0 as `0x${string}`,
      token1: token1 as `0x${string}`,
      fee: parseInt(formData.fee),
      tickLower: adjustedLower,
      tickUpper: adjustedUpper,
      sqrtPriceX96: BigInt(formData.sqrtPriceX96 || calculatedSqrtPrice)
    };

    console.log('调用合约参数:', {
      address: contractAddress,
      abi: poolManagerABI,
      functionName: 'createAndInitializePoolIfNecessary',
      args: [params],
      value: parseEther('0.01')
    });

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
      // 提供更详细的错误信息
      if (error instanceof Error) {
        if (error.message.includes('Internal JSON-RPC error')) {
          setErrorMessage('合约调用失败: 内部JSON-RPC错误。可能原因：代币地址无效、tick值范围不正确、网络连接问题或钱包配置问题。请检查代币地址是否在当前网络上存在。');
        } else {
          setErrorMessage(`合约调用失败: ${error.message}`);
        }
      } else {
        setErrorMessage(`合约调用失败: ${String(error)}`);
      }
    }
  };

  const resetForm = () => {
    setFormData({
        token0: '',
        token1: '',
        fee: '3000', // 默认0.3%费率
        tickLower: '0',
        tickUpper: '0',
        sqrtPriceX96: '0',
        price: '1.0'
    });
    resetWrite();
    setErrorMessage('');
  };

  // 读取getPairs函数
  const { data: pairs, isLoading: pairsLoading } = useReadContract({
    address: contractAddress,
    abi: poolManagerABI,
    functionName: 'getPairs',
  });

  console.log('现有Pairs数据:', pairs);


  if (!mounted) {
    return <div className="p-4">初始化中...</div>;
  }

  return (
    <div className="max-w-2xl mx-auto p-8 bg-white rounded-lg shadow-lg">
      {/* <h2 className="text-2xl font-bold mb-6 text-gray-800">创建流动性池</h2> */}
        
      {/* 原有表单内容 */}
        <form onSubmit={handleCreatePool} className="space-y-6">
        {/* 代币地址输入 */}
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
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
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
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
        </div>
  
        {/* 费率选择 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            费率等级
          </label>
        <Select value={formData.fee} onValueChange={handleFeeChange}>
            <SelectTrigger className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500">
                <SelectValue placeholder="费率等级"/>
            </SelectTrigger>
            <SelectContent>
                <SelectGroup>
                <SelectLabel>费率等级</SelectLabel>
                <SelectItem value="100">0.01% (Tick Spacing: 1)</SelectItem>
                <SelectItem value="500">0.05% (Tick Spacing: 10)</SelectItem>
                <SelectItem value="3000">0.3% (Tick Spacing: 60)</SelectItem>
                <SelectItem value="10000">1% (Tick Spacing: 200)</SelectItem>
                </SelectGroup>
            </SelectContent>
        </Select>
        </div>
  
        {/* 价格输入 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            初始价格 (Token1/Token0)
          </label>
          <input
            type="number"
            name="price"
            value={formData.price}
            onChange={handleInputChange}
            placeholder="1.0"
            step="0.0001"
            min="0.0001"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <p className="text-xs text-gray-500 mt-1">
            输入价格后会自动计算sqrtPriceX96
          </p>
        </div>
  
        {/* Tick范围 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Tick Lower
            </label>
            <input
              type="number"
              name="tickLower"
              value={formData.tickLower}
              onChange={handleInputChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-xs text-gray-500 mt-1">
              当前费率的tick间距: {getTickSpacing(formData.fee)}
            </p>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Tick Upper
            </label>
            <input
              type="number"
              name="tickUpper"
              value={formData.tickUpper}
              onChange={handleInputChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
  
        {/* sqrtPriceX96显示 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            sqrtPriceX96 (只读)
          </label>
          <input
            type="text"
            name="sqrtPriceX96"
            value={formData.sqrtPriceX96}
            onChange={handleInputChange}
            placeholder="79228162514264337593543950336"
            className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50" readOnly
          />
          <p className="text-xs text-gray-500 mt-1">
            初始价格的平方根乘以 2^96，用于计算初始价格
          </p>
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
            type="submit"
            disabled={isWriting || isConfirming}
            className="flex-1 bg-blue-600 text-white py-3 px-4 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            {isWriting ? '发送交易...' : 
             isConfirming ? '确认中...' : 
             '创建流动性池'}
          </button>
          
          <button
            type="button"
            onClick={resetForm}
            className="px-6 py-3 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-500"
          >
            重置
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
        <div className="mt-8 p-4 bg-gray-50 rounded-md">
          <h3 className="font-medium text-gray-800 mb-2">参数说明</h3>
          <ul className="text-sm text-gray-600 space-y-1">
            <li>• <strong>token0/token1</strong>: 代币地址（系统会自动排序确保token0地址小于token1）</li>
            <li>• <strong>fee</strong>: 交易费率，如3000表示0.3%</li>
            <li>• <strong>price</strong>: 初始价格，如1.0表示1 Token1 = 1 Token0</li>
            <li>• <strong>tickLower/tickUpper</strong>: 价格区间，系统会自动调整为tick间距的整数倍</li>
            <li>• <strong>sqrtPriceX96</strong>: 初始价格的平方根 × 2^96（根据价格自动计算）</li>
          </ul>
        </div>
        </form>
      </div>
    );
}

