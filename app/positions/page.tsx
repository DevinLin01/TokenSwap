/*
 * @Description: 
 * @Author: linxu devinlin9679@gmail.com
 * @Date: 2025-10-17 18:08:52
 * @LastEditors: linxu devinlin9679@gmail.com
 * @LastEditTime: 2025-10-20 21:40:04
 */
// export default function PositionManager(){

//     return (
//         <div className="h-[calc(100vh-4rem)]">
//             <div className="mx-auto px-4 py-6">
//                 PositionManager Page
//             </div>
//         </div>
//     )
// }

"use client"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

// 模拟交易数据
const swapData = [
  { id: 1, pair: "ETH / USDT", amount: "0.5 ETH", price: "1500 USDT", time: "2025-10-20 21:00" },
  { id: 2, pair: "BTC / ETH", amount: "0.1 BTC", price: "2.8 ETH", time: "2025-10-20 19:45" },
]

// 模拟资产数据
const assetData = [
  { id: 1, token: "ETH", balance: "1.245", usdValue: "$3,725.12" },
  { id: 2, token: "USDT", balance: "532.78", usdValue: "$532.78" },
]

export default function PositionManager() {
  return (
    <div className="container mx-auto py-10">
      <h1 className="text-2xl font-bold mb-6 text-center">MetaNodeSwap Dashboard</h1>

      <Tabs defaultValue="swap">
        <TabsList>
          <TabsTrigger value="swap">交易记录</TabsTrigger>
          <TabsTrigger value="assets">资产列表</TabsTrigger>
        </TabsList>

        {/* 交易记录 Tab */}
        <TabsContent value="swap">
          <Table>
            <TableCaption>最近的交易活动</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>交易对</TableHead>
                <TableHead>数量</TableHead>
                <TableHead>价格</TableHead>
                <TableHead>时间</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {swapData.map((tx) => (
                <TableRow key={tx.id}>
                  <TableCell>{tx.pair}</TableCell>
                  <TableCell>{tx.amount}</TableCell>
                  <TableCell>{tx.price}</TableCell>
                  <TableCell>{tx.time}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>

        {/* 资产列表 Tab */}
        <TabsContent value="assets">
          <Table>
            <TableCaption>当前钱包资产</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>代币</TableHead>
                <TableHead>余额</TableHead>
                <TableHead>USD 估值</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {assetData.map((asset) => (
                <TableRow key={asset.id}>
                  <TableCell>{asset.token}</TableCell>
                  <TableCell>{asset.balance}</TableCell>
                  <TableCell>{asset.usdValue}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>
      </Tabs>
    </div>
  )
}
