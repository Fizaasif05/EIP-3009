// transfer.js — EIP-3009 gasless transfer demo (ethers.js v6)
// Usage: node transfer.js
// Dependencies: npm install ethers dotenv

import { ethers } from "ethers";
import "dotenv/config";

// ── Config ──────────────────────────────────────────────
const RPC_URL     = process.env.SEPOLIA_RPC_URL;
const SENDER_KEY  = process.env.SENDER_PRIVATE_KEY;   // token owner (gas nahi deta)
const RELAYER_KEY = process.env.RELAYER_PRIVATE_KEY;  // relayer (gas deta hai)
const CONTRACT_ADDRESS = process.env.TOKEN_ADDRESS;   // deployed contract

const RECIPIENT   = "0x97bfF4F6920144c938Caa10ACfd3B2435752003D";
const AMOUNT      = ethers.parseUnits("10", 18);      // 10 tokens
// ────────────────────────────────────────────────────────

const ABI = [
  "function transferWithAuthorization(address from,address to,uint256 value,uint256 validAfter,uint256 validBefore,bytes32 nonce,uint8 v,bytes32 r,bytes32 s)",
  "function DOMAIN_SEPARATOR() view returns (bytes32)",
  "function name() view returns (string)",
  "function balanceOf(address) view returns (uint256)",
];

// EIP-3009 typed data types
const TYPES = {
  TransferWithAuthorization: [
    { name: "from",        type: "address" },
    { name: "to",          type: "address" },
    { name: "value",       type: "uint256" },
    { name: "validAfter",  type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "nonce",       type: "bytes32" },
  ],
};

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const sender   = new ethers.Wallet(SENDER_KEY,  provider);
  const relayer  = new ethers.Wallet(RELAYER_KEY, provider);

  const contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, relayer);

  // ── 1. Domain ──────────────────────────────────────────
  const name    = await contract.name();
  const chainId = (await provider.getNetwork()).chainId;

  const domain = {
    name,
    version: "1",
    chainId,
    verifyingContract: CONTRACT_ADDRESS,
  };

  // ── 2. Authorization values ────────────────────────────
  const now         = BigInt(Math.floor(Date.now() / 1000));
  const validAfter  = now - 60n;          // 1 min pehle se valid
  const validBefore = now + 3600n;        // 1 ghante baad expire
  const nonce       = ethers.hexlify(ethers.randomBytes(32)); // random nonce

  const message = {
    from:        sender.address,
    to:          RECIPIENT,
    value:       AMOUNT,
    validAfter,
    validBefore,
    nonce,
  };

  // ── 3. Sender sign karta hai (koi gas nahi lagta) ──────
  console.log("Sender sign kar raha hai...");
  const signature = await sender.signTypedData(domain, TYPES, message);
  const { v, r, s } = ethers.Signature.from(signature);
  console.log("Signature:", signature);

  // ── 4. Relayer transaction bhejta hai ─────────────────
  console.log("\nRelayer transaction bhej raha hai...");
  const balBefore = await contract.balanceOf(sender.address);
  console.log("Sender balance (pehle):", ethers.formatUnits(balBefore, 18));

  const tx = await contract.transferWithAuthorization(
    message.from,
    message.to,
    message.value,
    message.validAfter,
    message.validBefore,
    message.nonce,
    v, r, s
  );

  console.log("Tx hash:", tx.hash);
  await tx.wait();
  console.log("✅ Transfer confirmed!");

  const balAfter = await contract.balanceOf(sender.address);
  console.log("Sender balance (baad):", ethers.formatUnits(balAfter, 18));
  console.log("Explorer:", `https://sepolia.etherscan.io/tx/${tx.hash}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});