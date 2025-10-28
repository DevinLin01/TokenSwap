'use client';

import { useState } from 'react';
import { ArrowDown, Settings } from 'lucide-react';
import { useSwap } from '../hooks/useSwap';
import { TokenInfo } from '../types';
import { useTokens } from '../hooks/useTokens';

function TokenSelect({selectedToken, onTokenSelect, tokens, disabled = false,}: {
  selectedToken: TokenInfo;
  onTokenSelect: (token: TokenInfo) => void;
  tokens: Record<string, TokenInfo>;
  disabled?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);

  {/* token选择器 */}
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        disabled={disabled}
        className="flex items-center gap-2 px-3 py-2 bg-gray-100 rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <span className="font-medium">{selectedToken.symbol}</span>
        <ArrowDown className="w-4 h-4" />
      </button>

      {isOpen && (
        <div className="absolute top-full right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border z-10">
          <div className="p-2 space-y-1">
            {Object.values(tokens).map((token) => (
              <button
                key={token.address}
                type="button"
                onClick={() => {
                  onTokenSelect(token);
                  setIsOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-md hover:bg-gray-100"
              >
                <div className="font-medium">{token.symbol}</div>
                <div className="text-sm text-gray-500">{token.name}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SettingsModal({
  isOpen,
  onClose,
  slippage,
  setSlippage,
}: {
  isOpen: boolean;
  onClose: () => void;
  slippage: number;
  setSlippage: (value: number) => void;
}) {
  if (!isOpen) return null;

  {/* 费率设置弹窗 */}
  return (
    <div className="fixed inset-0 bg-black/50 bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-96">
        <h3 className="text-lg font-semibold mb-4">交易设置</h3>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              滑点容限 (%)
            </label>
            <div className="flex gap-2">
              {[0.1, 0.5, 1.0].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setSlippage(value)}
                  className={`flex-1 py-2 rounded-md border ${
                    slippage === value
                      ? 'bg-blue-500 text-white border-blue-500'
                      : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  {value}%
                </button>
              ))}
            </div>
            <div className="mt-2">
              <input
                type="number"
                step="0.1"
                min="0.1"
                max="5"
                value={slippage}
                onChange={(e) => setSlippage(parseFloat(e.target.value) || 0.5)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
          
          <button
            type="button"
            onClick={onClose}
            className="w-full bg-blue-500 text-white py-2 rounded-md hover:bg-blue-600"
          >
            确认
          </button>
        </div>
      </div>
    </div>
  );
}

export default function SwapPage() {
  const { tokens: tokensData, error } = useTokens();
  const {
    fromToken,
    setFromToken,
    toToken,
    setToToken,
    fromAmount,
    setFromAmount,
    toAmount,
    slippage,
    setSlippage,
    isLoading,
    isConnected,
    fromTokenBalance,
    toTokenBalance,
    needsApproval,
    approveToken,
    executeSwap,
    switchTokens,
    setMaxAmount,
    isConfirmed,
    formatBalance,
    tokensArray,
    tokens,
  } = useSwap();

  const [showSettings, setShowSettings] = useState(false);

  const handleFromAmountChange = (value: string) => {
    // 只允许数字和小数点
    if (/^\d*\.?\d*$/.test(value)) {
      setFromAmount(value);
    }
  };

  const getButtonState = () => {
    if (!isConnected) return { text: '连接钱包', disabled: false };
    if (!fromAmount || parseFloat(fromAmount) <= 0) return { text: '输入数量', disabled: true };
    if (parseFloat(fromAmount) > parseFloat(fromTokenBalance)) return { text: '余额不足', disabled: true };
    if (needsApproval) return { text: '授权代币', disabled: false };
    return { text: '交换', disabled: false };
  };

  const buttonState = getButtonState();

  const handleButtonClick = () => {
    if (!isConnected) {
      // RainbowKit 会自动处理连接
      return;
    }
    if (needsApproval) {
      approveToken();
    } else {
      executeSwap();
    }
  };

    // 确保代币存在才渲染
  if (!fromToken || !toToken) {
    return <div>Loading...</div>;
  }

  {/* swap页面 */}
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8">
      <div className="container mx-auto px-4">
        {/* 导航栏 */}
        <nav className="flex justify-between items-center mb-8">
          {/* <div className="text-2xl font-bold text-gray-900">DEX Swap</div> */}
        </nav>

        {/* 交换卡片 */}
        <div className="max-w-md mx-auto bg-white rounded-3xl shadow-lg border">
          <div className="p-6">
            {/* 头部 */}
            <div className="flex justify-between items-center mb-6">
              <h1 className="text-2xl font-bold">交换</h1>
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="p-2 text-gray-500 hover:text-gray-700"
              >
                <Settings className="w-5 h-5" />
              </button>
            </div>

            {/* 输入区域 */}
            <div className="space-y-4">
              {/* From Token */}
              <div className="bg-gray-50 rounded-2xl p-4">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm text-gray-500">从</span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-500">
                      余额: {formatBalance(fromTokenBalance)}
                    </span>
                    <button
                      type="button"
                      onClick={setMaxAmount}
                      className="text-xs text-blue-500 hover:text-blue-600"
                    >
                      最大
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <input
                    type="text"
                    value={fromAmount}
                    onChange={(e) => handleFromAmountChange(e.target.value)}
                    placeholder="0.0"
                    className="flex-1 bg-transparent text-2xl outline-none"
                  />
                  <TokenSelect
                    selectedToken={fromToken}
                    onTokenSelect={setFromToken}
                    tokens={tokens}
                  />
                </div>
              </div>

              {/* 切换按钮 */}
              <div className="flex justify-center -my-2 z-10 relative mb-2">
                <button
                  type="button"
                  onClick={switchTokens}
                  className="bg-white border-2 border-gray-200 rounded-full p-2 hover:bg-gray-50"
                >
                  <ArrowDown className="w-5 h-5" />
                </button>
              </div>

              {/* To Token */}
              <div className="bg-gray-50 rounded-2xl p-4">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm text-gray-500">到</span>
                  <span className="text-sm text-gray-500">
                    余额: {formatBalance(toTokenBalance)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className={`text-2xl font-medium ${!toAmount && 'text-gray-400'}`}>
                    {toAmount || '0.0'}
                  </div>
                  <TokenSelect
                    selectedToken={toToken}
                    onTokenSelect={setToToken}
                    tokens={tokens}
                  />
                </div>
              </div>
            </div>

            {/* 交换按钮 */}
            <button
              onClick={handleButtonClick}
              disabled={buttonState.disabled || isLoading}
              className={`w-full py-3 rounded-xl text-lg font-semibold mt-6 ${
                buttonState.disabled || isLoading
                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  : 'bg-blue-500 text-white hover:bg-blue-600'
              }`}
            >
              {isLoading ? '处理中...' : buttonState.text}
            </button>

            {/* 交易确认提示 */}
            {isConfirmed && (
              <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg text-green-800 text-sm">
                交易成功完成！
              </div>
            )}
          </div>
        </div>

        {/* 设置模态框 */}
        <SettingsModal
          isOpen={showSettings}
          onClose={() => setShowSettings(false)}
          slippage={slippage}
          setSlippage={setSlippage}
        />

        {/* 额外信息 */}
        <div className="mt-8 text-center text-sm text-gray-600 max-w-md mx-auto">
          <p>通过我们的去中心化交易所安全地交换代币</p>
          <p className="mt-2">支持 ETH, USDC, USDT, DAI 等主流代币</p>
        </div>
      </div>
    </div>
  );
}