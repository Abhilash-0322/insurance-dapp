require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

const { DEPLOY_RPC_URL, DEPLOY_PRIVATE_KEY, DEPLOY_CHAIN_ID } = process.env;
const deployNetwork = DEPLOY_RPC_URL && DEPLOY_PRIVATE_KEY ? {
  deploy: {
    url: DEPLOY_RPC_URL,
    accounts: [DEPLOY_PRIVATE_KEY],
    ...(DEPLOY_CHAIN_ID ? { chainId: Number(DEPLOY_CHAIN_ID) } : {}),
  },
} : {};

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  networks: {
    hardhat: {
      chainId: 31337,
    },
    localhost: {
      url: "http://127.0.0.1:8545",
      chainId: 31337,
    },
    ...deployNetwork,
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
};
