// deploy.js — GaslessToken ko Sepolia pe deploy karo
// Usage: node deploy.js
// Dependencies: npm install ethers dotenv

import { ethers } from "ethers";
import { readFileSync } from "fs";
import { createRequire } from "module";
import "dotenv/config";

// ── Config ──────────────────────────────────────────────
const RPC_URL    = process.env.SEPOLIA_RPC_URL;   // e.g. https://rpc.sepolia.org
const PRIVATE_KEY = process.env.PRIVATE_KEY;       // deployer wallet

const TOKEN_NAME   = "Gasless Token";
const TOKEN_SYMBOL = "GLT";
const INITIAL_SUPPLY = 1_000_000n; // 1 million tokens
// ────────────────────────────────────────────────────────

// Node v22 compatible JSON load (assert deprecated, with abhi experimental)
const require = createRequire(import.meta.url);
const artifact = require("../out/GaslessToken.sol/GaslessToken.json");

async function main() {
  if (!RPC_URL || !PRIVATE_KEY) {
    throw new Error("SEPOLIA_RPC_URL aur PRIVATE_KEY .env mein set karo");
  }

  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const wallet   = new ethers.Wallet(PRIVATE_KEY, provider);

  console.log("Deployer:", wallet.address);
  console.log("Balance:", ethers.formatEther(await provider.getBalance(wallet.address)), "ETH");

  const factory = new ethers.ContractFactory(
    artifact.abi,
    artifact.bytecode,
    wallet
  );

  console.log("\nDeploying GaslessToken...");
  const contract = await factory.deploy(TOKEN_NAME, TOKEN_SYMBOL, INITIAL_SUPPLY);
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log("✅ Contract deployed:", address);
  console.log("Sepolia explorer:", `https://sepolia.etherscan.io/address/${address}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});