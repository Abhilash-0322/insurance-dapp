import ContractData from '../contracts/InsurancePolicy.json';

const env = import.meta.env ?? {};

const parseChainId = (value) => {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

const rawChainId = env.VITE_CHAIN_ID;
const resolvedChainId = parseChainId(rawChainId) ?? 31337;

const chainName = env.VITE_CHAIN_NAME || (resolvedChainId === 31337 ? 'Hardhat Localhost' : `Chain ${resolvedChainId}`);
const rpcUrl = env.VITE_RPC_URL || (resolvedChainId === 31337 ? 'http://127.0.0.1:8545' : null);
const blockExplorerUrl = env.VITE_BLOCK_EXPLORER_URL || null;
const contractAddress = env.VITE_CONTRACT_ADDRESS || ContractData.address;
const nativeCurrencyName = env.VITE_NATIVE_CURRENCY_NAME || 'ETH';
const nativeCurrencySymbol = env.VITE_NATIVE_CURRENCY_SYMBOL || 'ETH';
const rawCurrencyDecimals = env.VITE_NATIVE_CURRENCY_DECIMALS;
const nativeCurrencyDecimals = rawCurrencyDecimals ? Number(rawCurrencyDecimals) : 18;

const configIssues = [];
if (rawChainId && !parseChainId(rawChainId)) {
  configIssues.push('VITE_CHAIN_ID must be a positive number.');
}
if (rawCurrencyDecimals && !Number.isFinite(nativeCurrencyDecimals)) {
  configIssues.push('VITE_NATIVE_CURRENCY_DECIMALS must be a number.');
}
if (!contractAddress) {
  configIssues.push('Missing contract address. Set VITE_CONTRACT_ADDRESS or run the deploy script to regenerate InsurancePolicy.json.');
}

export const chainConfig = {
  chainId: resolvedChainId,
  chainName,
  rpcUrl,
  blockExplorerUrl,
  contractAddress,
  nativeCurrency: {
    name: nativeCurrencyName,
    symbol: nativeCurrencySymbol,
    decimals: nativeCurrencyDecimals,
  },
  configIssues,
};

export const getChainIdHex = (chainId) => `0x${chainId.toString(16)}`;
