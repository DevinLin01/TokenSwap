/*
 * @Description: 
 * @Author: linxu devinlin9679@gmail.com
 * @Date: 2025-10-29 15:54:34
 * @LastEditors: linxu devinlin9679@gmail.com
 * @LastEditTime: 2025-10-29 16:19:27
 */
import { createPublicClient, http } from 'viem'
import { hardhat } from 'viem/chains'
import { simulateContract } from 'viem/actions'

// 导入 SwapRouter 的 ABI
import SwapRouterABI from '../../contracts/abi/SwapRouter.json'

// 1️⃣ 创建一个 viem client
const client = createPublicClient({
  chain: hardhat,
  transport: http('http://localhost:8545'),
})

// 2️⃣ 定义合约地址和参数 0xf23B8c9debCdCEa2a40E81c3f6d786987069D40d
const SWAP_ROUTER = '0xf23B8c9debCdCEa2a40E81c3f6d786987069D40d'

const params = {
  tokenIn: '0x1C674bf0d074Dc54bb13D1e6291C0cE88054C5b5',   // 输入 TokenD 地址
  tokenOut: '0xd637EBC8337d13C4efDD1f90903e10B211FEd52d',  // 输出 MT1 地址
  indexPath: [0],                                          // 使用第 0 个池
  amountIn: '1000000000000000000',                              // 输入数量（1 ether）
  // 踩坑了，这里不能一概传0，必须要根据当前价格计算一个合理的限制
  sqrtPriceLimitX96:  BigInt('250541448375047946302209916928') * BigInt(9) / BigInt(10) // ✅ 合理限制
}

async function main() {
  try {
    console.log('开始模拟调用 quoteExactInput...')

    // 3️⃣ 执行模拟
    const result = await simulateContract(client, {
      address: SWAP_ROUTER,
      abi: SwapRouterABI,
      functionName: 'quoteExactInput',
      args: [params],
    })

    console.log('✅ 模拟成功返回结果:')
    console.log(result)
  } catch (error) {
    console.error('❌ 模拟调用失败:')
    console.error(error)
  }
}

main()
