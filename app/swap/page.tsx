'use client';

import { useState } from 'react';
import { useConnectModal } from '@rainbow-me/rainbowkit';
import { ArrowDownUp, Settings, X, Info, TrendingUp, Zap, Shield } from 'lucide-react';
import { useSwap } from '../hooks/useSwap';
import { TokenInfo } from '../types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";

// ======================== 滑点设置Dialog组件 ========================
function SlippageSettings({ isOpen, onClose, slippage, setSlippage, }: { isOpen: boolean; onClose: () => void; slippage: number; setSlippage: (value: number) => void; }) {
  if (!isOpen) return null;

  const presetValues = [0.1, 0.5, 1.0, 3.0];

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 animate-in fade-in duration-200">
      <Card className="w-full max-w-md mx-4 animate-in slide-in-from-bottom-4 duration-300">
        <CardContent className="p-6">
          {/* 标题栏 */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-xl font-bold text-gray-900">Transaction Settings</h3>
              <p className="text-sm text-gray-500 mt-1">Customize your transaction parameters</p>
            </div>
            <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8 mt-[-60px] rounded-full bg-gray-100 hover:bg-gray-200 cursor-pointer">
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* 滑点容忍度 */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-gray-700">Slippage Tolerance</label>
              <Badge className="text-xs">{slippage}%</Badge>
            </div>

            {/* 预设选项 */}
            <div className="grid grid-cols-4 gap-2">
              {presetValues.map((value) => (
                <Button key={value} variant={slippage === value ? "default" : "outline"} size="sm" onClick={() => setSlippage(value)}
                  className={`${slippage === value ? 'bg-gray-600 text-white hover:bg-gray-700 cursor-pointer' : 'hover:bg-gray-50 cursor-pointer'}`}>
                  {value}%
                </Button>
              ))}
            </div>

            {/* 自定义输入 */}
            <div className="relative">
              <input type="number" step="0.1" min="0.1" max="50" value={slippage} onChange={(e) => {
                  const value = parseFloat(e.target.value);
                  if (value >= 0.1 && value <= 50) {
                    setSlippage(value);
                  }
                }}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-transparent"
                placeholder="Custom slippage"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm">
                %
              </span>
            </div>

            {/* 警告提示 */}
            {slippage > 5 && (
              <Alert variant="destructive" className="bg-amber-50 border-amber-200">
                <Info className="h-4 w-4 text-amber-600" />
                <AlertDescription className="text-amber-800 text-xs">
                  High slippage may result in unfavorable trade outcomes
                </AlertDescription>
              </Alert>
            )}
          </div>

          {/* 确认按钮 */}
          <Button onClick={onClose} className="w-full mt-6 bg-black text-white hover:bg-gray-700 cursor-pointer">
            Confirm Settings
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

// ======================== 主页面组件 ========================
export default function SwapPage() {
  const { fromToken, toToken, fromAmount, toAmount, slippage, isLoading, isConnected, fromTokenBalance, toTokenBalance, needsApproval, isConfirmed, writeError,
    setFromToken, setToToken, setFromAmount, setSlippage, switchTokens, setMaxAmount, approveToken, executeSwap, formatBalance, getExchangeRate, tokens, tokensArray } = useSwap();

  // 滑点设置弹窗开关状态
  const [showSettings, setShowSettings] = useState(false);
  const { openConnectModal } = useConnectModal();

  // ==================== 业务逻辑 ====================

  // 获取按钮状态
  const getButtonState = () => {
    if (!isConnected) {
      return { text: 'Connect Wallet', disabled: false, variant: 'default' as const };
    }
    if (!fromAmount || parseFloat(fromAmount) <= 0) {
      return { text: 'Please Enter Amount', disabled: true, variant: 'secondary' as const };
    }
    if (!fromToken || !toToken) {
      return { text: 'Please Select The From Token', disabled: true, variant: 'secondary' as const };
    }
    if (parseFloat(fromAmount) > parseFloat(fromTokenBalance)) {
      return { text: 'Insufficient Balance', disabled: true, variant: 'destructive' as const };
    }
    if (needsApproval) {
      return { text: `Approve ${fromToken.symbol}`, disabled: false, variant: 'default' as const };
    }
    if (!toAmount || parseFloat(toAmount) <= 0) {
      return { text: 'No Quote Available', disabled: true, variant: 'secondary' as const };
    }
    return { text: 'Swap Now', disabled: false, variant: 'default' as const };
  };

  const buttonState = getButtonState();

  // 处理按钮点击
  const handleButtonClick = () => {
    if (!isConnected) {
      // RainbowKit 会自动处理连接
      openConnectModal && openConnectModal(); // 程序化打开连接模态框
      return;
    }
    if (needsApproval) {
      approveToken();
    } else {
      executeSwap();
    }
  };

  // 计算价格影响
  const getPriceImpact = (): string => {
    // 这里可以根据实际情况计算价格影响
    return '< 0.01';
  };

  // ==================== 渲染 ====================

  return (
    <div className="min-h-[calc(100vh-64px)] overflow-y-auto bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      <div className="container mx-auto px-4 py-8">
        {/* 页面标题 */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            Dex Swap
          </h1>
          <p className="text-gray-400">Secure, fast, and low-slippage on-chain trading experience</p>
          {/* 安全、快速、低滑点的链上交易体验 */}
        </div>

        {/* 主交换卡片 */}
        <div className="max-w-lg mx-auto">
          <Card className="border-0 shadow-2xl shadow-blue-100/50">
            <CardContent className="px-6 py-2">
              {/* 头部：标题和设置 */}
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <div className="h-10 w-10 rounded-full bg-gradient-to-br from-black to-gray-500 flex items-center justify-center">
                    <TrendingUp className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">Swap</h2>
                    <p className="text-xs text-gray-500">Trade tokens instantly</p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowSettings(true)}
                  className="h-10 w-10 rounded-full bg-gray-100 hover:bg-gray-200 cursor-pointer"
                >
                  <Settings className="h-5 w-5 text-gray-600" />
                </Button>
              </div>

              {/* From Token 输入区域 */}
              <div className="space-y-2 mb-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600 font-bold">From</span>
                  <div className="flex items-center gap-2 text-gray-500">
                    <span className="font-bold">Balance: {formatBalance(fromTokenBalance)}</span>
                    {fromToken && (
                      <Button
                        // variant="secondary"
                        size="sm"
                        onClick={setMaxAmount}
                        className="h-auto px-2 text-white hover:text-gray-300 font-bold cursor-pointer"
                      >
                        Max
                      </Button>
                    )}
                  </div>
                </div>

                <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl border border-gray-200 hover:border-gray-400 transition-colors overflow-hidden">
                  <div className="flex items-center h-[64px]">
                    {/* 输入区域：只左圆角，占满剩余空间 */}
                    <div className="flex-1 pl-4 pr-2 flex items-center bg-transparent rounded-l-2xl">
                      <input
                        type="text"
                        name='fromAmount'
                        value={fromAmount}
                        onChange={(e) => setFromAmount(e.target.value)}
                        placeholder="0.0"
                        className="w-full bg-transparent text-3xl font-bold outline-none text-gray-900 placeholder:text-gray-300"
                      />
                    </div>
                    {/* Select 区域：只右圆角，固定宽度 */}
                    <div className="w-[140px] h-full bg-white rounded-r-2xl shadow-sm hover:shadow-md transition-shadow flex items-center justify-center">
                      <Select
                        value={fromToken?.address || ''}
                        onValueChange={(value) => {
                          const token = tokensArray.find(t => t.address === value);
                          if (token) setFromToken(token);
                        }}
                      >
                        <SelectTrigger className="w-full h-full border-0 bg-transparent shadow-none rounded-r-2xl flex items-center justify-center px-3 cursor-pointer">
                          <SelectValue>
                            {fromToken ? (
                              <div className="flex items-center gap-2">
                                <div className="h-6 w-6 rounded-full bg-gradient-to-br from-gray-300 to-black flex items-center justify-center text-white text-xs font-bold">
                                  {fromToken.symbol[0]}
                                </div>
                                <span className="font-semibold">{fromToken.symbol}</span>
                              </div>
                            ) : (
                              <span className="text-gray-500">选择代币</span>
                            )}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {tokensArray.map((token) => (
                            <SelectItem
                              key={token.address}
                              value={token.address}
                              disabled={token.address === toToken?.address}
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
                </div>
              </div>

              {/* 切换按钮 */}
              <div className="flex justify-center -my-3 relative z-10">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={switchTokens}
                  disabled={!fromToken || !toToken}
                  className="h-12 w-12 rounded-full border-4 border-white bg-gradient-to-br from-gray-50 to-gray-100 hover:from-gray-100 hover:to-gray-200 shadow-lg hover:shadow-xl transition-all mt-4 cursor-pointer"
                >
                  <ArrowDownUp className="h-5 w-5 text-gray-700" />
                </Button>
              </div>

              {/* To Token 输出区域 */}
              <div className="space-y-2 mt-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600 font-bold">To</span>
                  <span className="text-gray-500 font-bold">
                    Balance: {formatBalance(toTokenBalance)}
                  </span>
                </div>

                <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl overflow-hidden border border-gray-200">
                  <div className="flex items-center h-[64px]"> {/* 固定高度，控制整体行高 */}
                    <div className={`flex-1 pl-4 pr-2 text-3xl font-bold ${toAmount ? 'text-gray-900' : 'text-gray-300 flex items-center bg-transparent rounded-l-2xl'
                      }`}>
                      {isLoading ? (
                        <div className="flex items-center gap-2">
                          <div className="h-6 w-6 border-2 border-gray-600 border-t-transparent rounded-full animate-spin" />
                          <span className="text-lg">Fetching price quote...</span>
                        </div>
                      ) : (
                        toAmount || '0.0'
                      )}
                    </div>
                    {/* Select 区域：只右圆角，固定宽度 */}
                    <div className="w-[140px] h-full bg-white rounded-r-2xl shadow-sm hover:shadow-md transition-shadow flex items-center justify-center">
                      <Select
                        value={toToken?.address || ''}
                        onValueChange={(value) => {
                          const token = tokensArray.find(t => t.address === value);
                          if (token) setToToken(token);
                        }}
                      >
                        <SelectTrigger className="w-full h-full border-0 bg-transparent shadow-none hover:shadow-none focus:shadow-none rounded-r-2xl flex items-center justify-center px-3 cursor-pointer">
                          <SelectValue>
                            {toToken ? (
                              <div className="flex items-center gap-2">
                                <div className="h-6 w-6 rounded-full bg-gradient-to-br from-gray-300 to-black flex items-center justify-center text-white text-xs font-bold">
                                  {toToken.symbol[0]}
                                </div>
                                <span className="font-semibold">{toToken.symbol}</span>
                              </div>
                            ) : (
                              <span className="text-gray-500">选择代币</span>
                            )}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {tokensArray.map((token) => (
                            <SelectItem
                              key={token.address}
                              value={token.address}
                              disabled={token.address === fromToken?.address}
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
                </div>
              </div>

              {/* 交易详情 */}
              {fromAmount && toAmount && fromToken && toToken && (
                <div className="mt-4 p-4 bg-gray-50 rounded-xl space-y-2 text-sm border border-gray-100">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-600">Exchange Rate</span>
                    <span className="font-medium text-gray-900">
                      1 {fromToken.symbol} ≈ {getExchangeRate()} {toToken.symbol}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 text-gray-600">
                      <span>Price Impact</span>
                      <Info className="h-3 w-3" />
                    </div>
                    <span className="font-medium text-green-600">
                      {getPriceImpact()}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-600">Slippage Tolerance</span>
                    <span className="font-medium text-gray-900">{slippage}%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-600">Minimum Received</span>
                    <span className="font-medium text-gray-900">
                      {(parseFloat(toAmount) * (100 - slippage) / 100).toFixed(6)} {toToken.symbol}
                    </span>
                  </div>
                </div>
              )}

              {/* 交换按钮 */}
              <Button
                onClick={handleButtonClick}
                disabled={buttonState.disabled || isLoading}
                variant={buttonState.variant}
                size="lg"
                className={`w-full mt-6 h-14 text-lg font-semibold rounded-xl transition-all ${!buttonState.disabled && !isLoading
                  ? 'bg-gradient-to-r from-black to-gray-600 hover:from-gray-600 hover:to-black shadow-lg hover:shadow-xl cursor-pointer'
                  : 'bg-gray-300 text-gray-500'
                  }`}
              >
                {isLoading ? (
                  <div className="flex items-center gap-2">
                    <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Processing...</span>
                  </div>
                ) : (
                  buttonState.text
                )}
              </Button>

              {/* 成功提示 */}
              {isConfirmed && (
                <Alert className="mt-4 bg-green-50 border-green-200 animate-in slide-in-from-top-2">
                  <Shield className="h-4 w-4 text-green-600" />
                  <AlertDescription className="text-green-800 font-medium">
                    Transaction successful! Tokens received
                  </AlertDescription>
                </Alert>
              )}

              {/* 错误提示 */}
              {writeError && (
                <Alert variant="destructive" className="mt-4 animate-in slide-in-from-top-2">
                  <AlertDescription className="text-sm">
                    {writeError.message}
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>

          {/* 特性说明 */}
          <div className="mt-8 grid grid-cols-3 gap-4">
            <div className="text-center p-4 bg-white/60 backdrop-blur-sm rounded-xl border border-gray-100">
              <div className="h-12 w-12 mx-auto mb-3 bg-gradient-to-br from-black to-gray-500 rounded-full flex items-center justify-center">
                <Zap className="h-6 w-6 text-white" />
              </div>
              <h3 className="font-semibold text-gray-900 mb-1">Fast</h3>
              <p className="text-xs text-gray-400">Fast transaction confirmation</p>
            </div>

            <div className="text-center p-4 bg-white/60 backdrop-blur-sm rounded-xl border border-gray-100">
              <div className="h-12 w-12 mx-auto mb-3 bg-gradient-to-br from-black to-emerald-600 rounded-full flex items-center justify-center">
                <Shield className="h-6 w-6 text-white" />
              </div>
              <h3 className="font-semibold text-gray-900 mb-1">Secure</h3>
              <p className="text-xs text-gray-400">Audited smart contract</p>
            </div>

            <div className="text-center p-4 bg-white/60 backdrop-blur-sm rounded-xl border border-gray-100">
              <div className="h-12 w-12 mx-auto mb-3 bg-gradient-to-br from-black to-pink-600 rounded-full flex items-center justify-center">
                <TrendingUp className="h-6 w-6 text-white" />
              </div>
              <h3 className="font-semibold text-gray-900 mb-1">Low Slippage</h3>
              <p className="text-xs text-gray-400">Smart routing algorithm</p>
            </div>
          </div>

          {/* 底部说明 */}
          <div className="mt-8 text-center text-sm text-gray-400">
            <p>MetaNodeSwap uses Uniswap V3 protocol</p>
            <p className="mt-1">Provides optimal liquidity and low slippage</p>
          </div>
        </div>
      </div>

      {/* 设置弹窗 */}
      <SlippageSettings
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        slippage={slippage}
        setSlippage={setSlippage}
      />
    </div>
  );
}