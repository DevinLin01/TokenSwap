/*
 * @Description: 
 * @Author: linxu devinlin9679@gmail.com
 * @Date: 2025-10-27 12:41:07
 * @LastEditors: linxu devinlin9679@gmail.com
 * @LastEditTime: 2025-10-28 17:13:46
 */
// stores/tokenStore.ts
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { TokenInfo } from '../types';

interface TokenState {
  tokens: Record<string, TokenInfo>;  // 以地址为键的代币对象形式存储
  tokensArray: TokenInfo[]; // 以数组形式存储所有代币信息(后续增加的数组形式)
  isLoading: boolean;
  error: string | null;
  
  // Actions
  setTokens: (tokens: Record<string, TokenInfo>) => void;
  setTokensArray: (tokensArray: TokenInfo[]) => void; // add
  updateToken: (address: string, token: TokenInfo) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  
  // Getters
  getToken: (address: string) => TokenInfo | null;
  getTokenArray: () => TokenInfo[]; // add
  getTokenSymbol: (address: string) => string;
  getTokenName: (address: string) => string;
  getTokenDecimals: (address: string) => number;
}

export const useTokenStore = create<TokenState>()(
  persist(
    (set, get) => ({
      tokens: {},
      tokensArray: [], // add
      isLoading: false,
      error: null,

      setTokens: (tokens) => set({ tokens, isLoading: false, error: null }),
      setTokensArray: (tokensArray) => set({ tokensArray, isLoading: false, error: null }), // add
      
      updateToken: (address, token) => set((state) => ({
        tokens: {
          ...state.tokens,
          [address.toLowerCase()]: token,
        },
        tokensArray: state.tokensArray.map((t) => (t.address === address ? token : t)), // add
      })),
      
      setLoading: (loading) => set({ isLoading: loading }),
      
      setError: (error) => set({ error, isLoading: false }),
      
      getToken: (address) => {
        const state = get();
        const lowerAddr = address.toLowerCase();
        return state.tokens[lowerAddr] || null;
      },
      // add
      getTokenArray: () => {
        const state = get();
        return state.tokensArray;
      },
      
      getTokenSymbol: (address) => {
        if (address === '0x0000000000000000000000000000000000000000') {
          return 'ETH';
        }
        const token = get().getToken(address);
        return token ? token.symbol : `${address.slice(0, 6)}...${address.slice(-4)}`;
      },
      
      getTokenName: (address) => {
        if (address === '0x0000000000000000000000000000000000000000') {
          return 'Ethereum';
        }
        const token = get().getToken(address);
        return token ? token.name : 'Unknown Token';
      },
      
      getTokenDecimals: (address) => {
        if (address === '0x0000000000000000000000000000000000000000') {
          return 18;
        }
        const token = get().getToken(address);
        return token ? token.decimals : 18;
      },
    }),
    {
      name: 'token-storage', // localStorage 的 key
      // 可以选择性持久化某些字段
      partialize: (state) => ({ 
        tokens: state.tokens, 
        tokensArray: state.tokensArray // add
      }),
    }
  )
);