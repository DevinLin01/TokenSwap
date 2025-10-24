/*
 * @Description: 
 * @Author: linxu devinlin9679@gmail.com
 * @Date: 2025-10-22 00:02:38
 * @LastEditors: linxu devinlin9679@gmail.com
 * @LastEditTime: 2025-10-22 00:02:43
 */
// 1️⃣ 首先创建一个迷你价格图表组件
const MiniPriceChart = ({ trend = 'up' }: { trend?: 'up' | 'down' | 'neutral' }) => {
  // 生成随机价格数据点
  const generatePriceData = () => {
    const points = 20;
    const data: number[] = [];
    let value = 50;
    
    for (let i = 0; i < points; i++) {
      // 根据趋势调整随机波动
      const change = (Math.random() - 0.5) * 10;
      const trendBias = trend === 'up' ? 2 : trend === 'down' ? -2 : 0;
      value = Math.max(20, Math.min(80, value + change + trendBias));
      data.push(value);
    }
    
    return data;
  };

  const data = generatePriceData();
  const width = 120;
  const height = 40;
  const padding = 2;
  
  // 计算坐标点
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  
  const points = data.map((value, index) => {
    const x = padding + (index / (data.length - 1)) * (width - padding * 2);
    const y = height - padding - ((value - min) / range) * (height - padding * 2);
    return `${x},${y}`;
  }).join(' ');

  // 创建填充区域路径
  const areaPath = `M ${padding},${height - padding} L ${points} L ${width - padding},${height - padding} Z`;
  
  // 根据趋势选择颜色
  const getColors = () => {
    switch (trend) {
      case 'up':
        return {
          stroke: '#10b981',
          fill: '#10b98120',
          gradient: ['#10b98140', '#10b98105']
        };
      case 'down':
        return {
          stroke: '#ef4444',
          fill: '#ef444420',
          gradient: ['#ef444440', '#ef444405']
        };
      default:
        return {
          stroke: '#6b7280',
          fill: '#6b728020',
          gradient: ['#6b728040', '#6b728005']
        };
    }
  };

  const colors = getColors();

  return (
    <svg width={width} height={height} className="inline-block">
      <defs>
        <linearGradient id={`gradient-${trend}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={colors.gradient[0]} />
          <stop offset="100%" stopColor={colors.gradient[1]} />
        </linearGradient>
      </defs>
      {/* 填充区域 */}
      <path
        d={areaPath}
        fill={`url(#gradient-${trend})`}
      />
      {/* 价格线 */}
      <polyline
        points={points}
        fill="none"
        stroke={colors.stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export default MiniPriceChart;