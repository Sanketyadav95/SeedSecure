const { ethers } = require("hardhat");
require("dotenv").config();

async function main() {
  // The current manufacturer address that needs to transfer the role
  const currentManufacturer = "0x1A0A860ff016d6E453c21ad628E050ed9C008B12";
  
  // The new manufacturer address (current MetaMask account)
  const newManufacturer = "0x3F8853276bb9e8Bc7dE77Fd2d61438E684b683bE";
  
  // Contract address
  const contractAddress = "0x3A4f2edfEFB361B7522696809EEd4Ef347F348a1";
  
  console.log("Transferring manufacturer role...");
  console.log("From:", currentManufacturer);
  console.log("To:", newManufacturer);
  console.log("Contract:", contractAddress);
  
  // Get the contract ABI (minimal version with transferManufacturer)
  const contractABI = [
    {
      "inputs": [
        {
          "internalType": "address",
          "name": "_newManufacturer",
          "type": "address"
        }
      ],
      "name": "transferManufacturer",
      "outputs": [],
      "stateMutability": "nonpayable",
      "type": "function"
    }
  ];
  
  // Connect to the contract with the current manufacturer's private key
  const provider = new ethers.JsonRpcProvider("https://rpc-amoy.polygon.technology");
  const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
  
  const contract = new ethers.Contract(contractAddress, contractABI, wallet);
  
  try {
    const tx = await contract.transferManufacturer(newManufacturer);
    console.log("Transaction sent:", tx.hash);
    
    const receipt = await tx.wait();
    console.log("Transaction confirmed in block:", receipt.blockNumber);
    console.log("✅ Manufacturer role transferred successfully!");
    
  } catch (error) {
    console.error("❌ Transfer failed:", error.message);
    if (error.reason) {
      console.error("Reason:", error.reason);
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
