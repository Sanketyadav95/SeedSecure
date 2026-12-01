async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying contracts with the account:", deployer.address);

  const SeedSecure = await ethers.getContractFactory("SeedSecure");
  const seedSecure = await SeedSecure.deploy();

  await seedSecure.waitForDeployment();

  const address = await seedSecure.getAddress();
  console.log("\n🚀 Deployment Successful!");
  console.log("-----------------------------------------");
  console.log("Contract Address:", address);
  console.log("Manufacturer Account:", deployer.address);
  console.log("-----------------------------------------\n");

  const fs = require('fs');
  fs.writeFileSync('deployed_address.txt', address);
  console.log("Address saved to: blockchain-core/deployed_address.txt");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
