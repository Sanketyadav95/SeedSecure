const { ethers } = require("ethers");
require("dotenv").config();

async function main() {
  const privateKey = process.env.PRIVATE_KEY;
  console.log("Private key:", privateKey);
  
  const wallet = new ethers.Wallet(privateKey);
  console.log("Corresponding address:", wallet.address);
}

main().catch(console.error);
