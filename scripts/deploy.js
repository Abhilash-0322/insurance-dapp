const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying InsurancePolicy with account:", deployer.address);
  console.log("Account balance:", hre.ethers.formatEther(await hre.ethers.provider.getBalance(deployer.address)), "ETH");

  const InsurancePolicy = await hre.ethers.getContractFactory("InsurancePolicy");
  const insurance = await InsurancePolicy.deploy();
  await insurance.waitForDeployment();

  const contractAddress = await insurance.getAddress();
  console.log("InsurancePolicy deployed to:", contractAddress);

  // Export ABI and address for the frontend
  const artifact = await hre.artifacts.readArtifact("InsurancePolicy");
  const frontendContractsDir = path.join(__dirname, "../frontend/src/contracts");

  if (!fs.existsSync(frontendContractsDir)) {
    fs.mkdirSync(frontendContractsDir, { recursive: true });
  }

  fs.writeFileSync(
    path.join(frontendContractsDir, "InsurancePolicy.json"),
    JSON.stringify({ address: contractAddress, abi: artifact.abi }, null, 2)
  );

  console.log("Contract address and ABI written to frontend/src/contracts/InsurancePolicy.json");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
