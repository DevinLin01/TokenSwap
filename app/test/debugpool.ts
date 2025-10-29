import { createPublicClient, http } from 'viem'
import { hardhat } from 'viem/chains'
const PoolABI = [
	{
		"inputs": [],
		"stateMutability": "nonpayable",
		"type": "constructor"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "address",
				"name": "owner",
				"type": "address"
			},
			{
				"indexed": false,
				"internalType": "uint128",
				"name": "amount",
				"type": "uint128"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "amount0",
				"type": "uint256"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "amount1",
				"type": "uint256"
			}
		],
		"name": "Burn",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "address",
				"name": "owner",
				"type": "address"
			},
			{
				"indexed": false,
				"internalType": "address",
				"name": "recipient",
				"type": "address"
			},
			{
				"indexed": false,
				"internalType": "uint128",
				"name": "amount0",
				"type": "uint128"
			},
			{
				"indexed": false,
				"internalType": "uint128",
				"name": "amount1",
				"type": "uint128"
			}
		],
		"name": "Collect",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": false,
				"internalType": "address",
				"name": "sender",
				"type": "address"
			},
			{
				"indexed": true,
				"internalType": "address",
				"name": "owner",
				"type": "address"
			},
			{
				"indexed": false,
				"internalType": "uint128",
				"name": "amount",
				"type": "uint128"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "amount0",
				"type": "uint256"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "amount1",
				"type": "uint256"
			}
		],
		"name": "Mint",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "address",
				"name": "sender",
				"type": "address"
			},
			{
				"indexed": true,
				"internalType": "address",
				"name": "recipient",
				"type": "address"
			},
			{
				"indexed": false,
				"internalType": "int256",
				"name": "amount0",
				"type": "int256"
			},
			{
				"indexed": false,
				"internalType": "int256",
				"name": "amount1",
				"type": "int256"
			},
			{
				"indexed": false,
				"internalType": "uint160",
				"name": "sqrtPriceX96",
				"type": "uint160"
			},
			{
				"indexed": false,
				"internalType": "uint128",
				"name": "liquidity",
				"type": "uint128"
			},
			{
				"indexed": false,
				"internalType": "int24",
				"name": "tick",
				"type": "int24"
			}
		],
		"name": "Swap",
		"type": "event"
	},
	{
		"inputs": [
			{
				"internalType": "uint128",
				"name": "amount",
				"type": "uint128"
			}
		],
		"name": "burn",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "amount0",
				"type": "uint256"
			},
			{
				"internalType": "uint256",
				"name": "amount1",
				"type": "uint256"
			}
		],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "recipient",
				"type": "address"
			},
			{
				"internalType": "uint128",
				"name": "amount0Requested",
				"type": "uint128"
			},
			{
				"internalType": "uint128",
				"name": "amount1Requested",
				"type": "uint128"
			}
		],
		"name": "collect",
		"outputs": [
			{
				"internalType": "uint128",
				"name": "amount0",
				"type": "uint128"
			},
			{
				"internalType": "uint128",
				"name": "amount1",
				"type": "uint128"
			}
		],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "factory",
		"outputs": [
			{
				"internalType": "address",
				"name": "",
				"type": "address"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "fee",
		"outputs": [
			{
				"internalType": "uint24",
				"name": "",
				"type": "uint24"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "feeGrowthGlobal0X128",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "feeGrowthGlobal1X128",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "owner",
				"type": "address"
			}
		],
		"name": "getPosition",
		"outputs": [
			{
				"internalType": "uint128",
				"name": "_liquidity",
				"type": "uint128"
			},
			{
				"internalType": "uint256",
				"name": "feeGrowthInside0LastX128",
				"type": "uint256"
			},
			{
				"internalType": "uint256",
				"name": "feeGrowthInside1LastX128",
				"type": "uint256"
			},
			{
				"internalType": "uint128",
				"name": "tokensOwed0",
				"type": "uint128"
			},
			{
				"internalType": "uint128",
				"name": "tokensOwed1",
				"type": "uint128"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "uint160",
				"name": "sqrtPriceX96_",
				"type": "uint160"
			}
		],
		"name": "initialize",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "liquidity",
		"outputs": [
			{
				"internalType": "uint128",
				"name": "",
				"type": "uint128"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "recipient",
				"type": "address"
			},
			{
				"internalType": "uint128",
				"name": "amount",
				"type": "uint128"
			},
			{
				"internalType": "bytes",
				"name": "data",
				"type": "bytes"
			}
		],
		"name": "mint",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "amount0",
				"type": "uint256"
			},
			{
				"internalType": "uint256",
				"name": "amount1",
				"type": "uint256"
			}
		],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "",
				"type": "address"
			}
		],
		"name": "positions",
		"outputs": [
			{
				"internalType": "uint128",
				"name": "liquidity",
				"type": "uint128"
			},
			{
				"internalType": "uint128",
				"name": "tokensOwed0",
				"type": "uint128"
			},
			{
				"internalType": "uint128",
				"name": "tokensOwed1",
				"type": "uint128"
			},
			{
				"internalType": "uint256",
				"name": "feeGrowthInside0LastX128",
				"type": "uint256"
			},
			{
				"internalType": "uint256",
				"name": "feeGrowthInside1LastX128",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "sqrtPriceX96",
		"outputs": [
			{
				"internalType": "uint160",
				"name": "",
				"type": "uint160"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "recipient",
				"type": "address"
			},
			{
				"internalType": "bool",
				"name": "zeroForOne",
				"type": "bool"
			},
			{
				"internalType": "int256",
				"name": "amountSpecified",
				"type": "int256"
			},
			{
				"internalType": "uint160",
				"name": "sqrtPriceLimitX96",
				"type": "uint160"
			},
			{
				"internalType": "bytes",
				"name": "data",
				"type": "bytes"
			}
		],
		"name": "swap",
		"outputs": [
			{
				"internalType": "int256",
				"name": "amount0",
				"type": "int256"
			},
			{
				"internalType": "int256",
				"name": "amount1",
				"type": "int256"
			}
		],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "tick",
		"outputs": [
			{
				"internalType": "int24",
				"name": "",
				"type": "int24"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "tickLower",
		"outputs": [
			{
				"internalType": "int24",
				"name": "",
				"type": "int24"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "tickUpper",
		"outputs": [
			{
				"internalType": "int24",
				"name": "",
				"type": "int24"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "token0",
		"outputs": [
			{
				"internalType": "address",
				"name": "",
				"type": "address"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "token1",
		"outputs": [
			{
				"internalType": "address",
				"name": "",
				"type": "address"
			}
		],
		"stateMutability": "view",
		"type": "function"
	}
]

// === 修改为你真实的 Pool 地址 ===
const POOL = "0x2c6d041215D65904F380A53A55a279C5111922c0"

const client = createPublicClient({
  chain: hardhat,
  transport: http('http://localhost:8545'),
})

async function main() {
  console.log('读取池子状态...')

  const [sqrtPriceX96, tick, tickLower, tickUpper, liquidity] = await Promise.all([
    client.readContract({ address: POOL, abi: PoolABI, functionName: 'sqrtPriceX96' }),
    client.readContract({ address: POOL, abi: PoolABI, functionName: 'tick' }),
    client.readContract({ address: POOL, abi: PoolABI, functionName: 'tickLower' }),
    client.readContract({ address: POOL, abi: PoolABI, functionName: 'tickUpper' }),
    client.readContract({ address: POOL, abi: PoolABI, functionName: 'liquidity' }),
  ])

  console.log({ sqrtPriceX96, tick, tickLower, tickUpper, liquidity })

  if (BigInt(liquidity?.toString() || '0') === BigInt(0)) console.warn('⚠️ 当前池没有流动性，quote/swap 都会 revert')
  if (BigInt(sqrtPriceX96?.toString() || '0') === BigInt(0)) console.warn('⚠️ 当前池尚未 initialize，必须先设置初始价格')
  if (Number(tick) < Number(tickLower) || Number(tick) >= Number(tickUpper)) console.warn('⚠️ 当前 tick 超出区间，池暂不可交易')
}

main()
