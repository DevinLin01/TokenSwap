// utils/tools.ts
// 格式化地址，显示前6位和后4位，中间用...省略
export const formatAddress = (address: unknown): string => {
    if (typeof address !== 'string') return '';
    if (address.length < 42) return address;
    return `${address.substring(0, 6)}...${address.substring(38, 42)}`;
};