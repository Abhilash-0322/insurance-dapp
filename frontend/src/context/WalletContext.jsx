import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers';
import ContractData from '../contracts/InsurancePolicy.json';
import { chainConfig, getChainIdHex } from '../config/chain.js';

const WalletContext = createContext(null);

export function WalletProvider({ children }) {
  const [account, setAccount] = useState(null);
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [contract, setContract] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(false);

  const connectWallet = useCallback(async () => {
    if (!window.ethereum) {
      alert('MetaMask not found! Please install MetaMask to use ChainShield.');
      return;
    }
    if (chainConfig.configIssues.length > 0) {
      alert(`Wallet configuration error:\n${chainConfig.configIssues.join('\n')}`);
      return;
    }
    if (!ethers.isAddress(chainConfig.contractAddress)) {
      alert('Invalid contract address. Set VITE_CONTRACT_ADDRESS to a valid address before connecting.');
      return;
    }
    setLoading(true);
    try {
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      let web3Provider = new ethers.BrowserProvider(window.ethereum);
      let web3Signer = await web3Provider.getSigner();
      let network = await web3Provider.getNetwork();

      if (Number(network.chainId) !== chainConfig.chainId) {
        const chainIdHex = getChainIdHex(chainConfig.chainId);
        try {
          await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: chainIdHex }],
          });
        } catch (switchError) {
          if (switchError?.code === 4902) {
            if (!chainConfig.rpcUrl) {
              throw new Error(`Missing VITE_RPC_URL for chain ${chainConfig.chainId}.`);
            }
            const addChainParams = {
              chainId: chainIdHex,
              chainName: chainConfig.chainName,
              nativeCurrency: chainConfig.nativeCurrency,
              rpcUrls: [chainConfig.rpcUrl],
            };
            if (chainConfig.blockExplorerUrl) {
              addChainParams.blockExplorerUrls = [chainConfig.blockExplorerUrl];
            }
            await window.ethereum.request({
              method: 'wallet_addEthereumChain',
              params: [addChainParams],
            });
          } else {
            throw switchError;
          }
        }
        // Refresh provider after possible network change
        web3Provider = new ethers.BrowserProvider(window.ethereum);
        web3Signer = await web3Provider.getSigner();
        network = await web3Provider.getNetwork();
      }

      setAccount(accounts[0]);
      setProvider(web3Provider);
      setSigner(web3Signer);
      setChainId(Number(network.chainId));

      const insuranceContract = new ethers.Contract(
        chainConfig.contractAddress,
        ContractData.abi,
        web3Signer
      );
      setContract(insuranceContract);

      try {
        const ownerAddr = await insuranceContract.owner();
        setIsOwner(accounts[0].toLowerCase() === ownerAddr.toLowerCase());
      } catch (contractErr) {
        console.warn('Could not fetch contract owner:', contractErr);
        setIsOwner(false);
      }
    } catch (err) {
      console.error('Wallet connection failed:', err);
      alert(err?.message || 'Wallet connection failed. Check your network settings and try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  const disconnectWallet = useCallback(() => {
    setAccount(null);
    setProvider(null);
    setSigner(null);
    setContract(null);
    setChainId(null);
    setIsOwner(false);
  }, []);

  useEffect(() => {
    if (!window.ethereum) return;

    const handleAccountsChanged = (accounts) => {
      if (accounts.length === 0) disconnectWallet();
      else { setAccount(accounts[0]); connectWallet(); }
    };

    const handleChainChanged = () => window.location.reload();

    window.ethereum.on('accountsChanged', handleAccountsChanged);
    window.ethereum.on('chainChanged', handleChainChanged);

    // Auto-connect if previously authorized
    window.ethereum.request({ method: 'eth_accounts' }).then(accounts => {
      if (accounts.length > 0) connectWallet();
    });

    return () => {
      window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
      window.ethereum.removeListener('chainChanged', handleChainChanged);
    };
  }, [connectWallet, disconnectWallet]);

  return (
    <WalletContext.Provider value={{
      account, provider, signer, contract,
      chainId, isOwner, loading,
      connectWallet, disconnectWallet
    }}>
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet must be used inside WalletProvider');
  return ctx;
}
