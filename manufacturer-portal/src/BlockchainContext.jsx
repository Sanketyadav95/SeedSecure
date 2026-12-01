import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers';
import SeedSecureArtifact from './contracts/SeedSecure.json';

const BlockchainContext = createContext(null);

export const useBlockchain = () => useContext(BlockchainContext);

// Polygon Amoy testnet — the only network this portal mints on.
export const AMOY_CHAIN_ID = 80002;
const AMOY_CHAIN_ID_HEX = '0x13882';
// Static network descriptor: keeps ethers from re-detecting the chain on every call.
// Must be a real ethers v6 Network instance — `staticNetwork` calls `.matches()` on
// it, which a plain object does not implement ("staticNetwork.matches is not a function").
const amoyNetwork = ethers.Network.from({ name: 'polygon-amoy', chainId: AMOY_CHAIN_ID });

const CONTRACT_ADDRESS = import.meta.env.VITE_SEED_SECURE_ADDRESS;
const AUTO_SIGNER_KEY = import.meta.env.VITE_AUTO_SIGNER_KEY;
const RPC_URL = import.meta.env.VITE_ALCHEMY_RPC_URL;

/**
 * Switch MetaMask to Polygon Amoy (80002), adding it if the user doesn't have it.
 * Used only by the one-time session gate / manual fallback path.
 */
const ensureAmoyNetwork = async () => {
  if (typeof window === 'undefined' || !window.ethereum) {
    throw new Error('MetaMask not detected. Please install MetaMask to continue.');
  }
  try {
    await window.ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: AMOY_CHAIN_ID_HEX }],
    });
  } catch (switchError) {
    if (switchError?.code === 4902) {
      // Amoy is not added to MetaMask yet — add it automatically.
      await window.ethereum.request({
        method: 'wallet_addEthereumChain',
        params: [
          {
            chainId: AMOY_CHAIN_ID_HEX,
            chainName: 'Polygon Amoy Testnet',
            nativeCurrency: { name: 'POL', symbol: 'POL', decimals: 18 },
            rpcUrls: ['https://rpc-amoy.polygon.technology/'],
            blockExplorerUrls: ['https://amoy.polygonscan.com/'],
          },
        ],
      });
    } else if (switchError?.code === 4001) {
      throw new Error('Network switch rejected. Please switch to Polygon Amoy (80002).');
    } else {
      throw new Error('Please switch to Polygon Amoy Testnet (80002).');
    }
  }
};

export const BlockchainProvider = ({ children }) => {
  const [connected, setConnected] = useState(false);
  const [account, setAccount] = useState(null);
  const [chainId, setChainId] = useState(null);

  const syncAccount = useCallback((accounts) => {
    const acct = accounts?.[0] || null;
    setAccount(acct);
    setConnected(!!acct);
    return acct;
  }, []);

  // Session gate: silently detect an already-authorized account on load (no popup),
  // then keep account/network state in sync with MetaMask — resilient across page
  // refreshes and any localhost port (5175/5176/5177…) or Vercel URL.
  useEffect(() => {
    if (typeof window === 'undefined' || !window.ethereum) return undefined;
    let cancelled = false;

    // Silent (no-popup) initial read: only succeeds if this origin is permitted.
    window.ethereum
      .request({ method: 'eth_accounts' })
      .then((accounts) => { if (!cancelled) syncAccount(accounts); })
      .catch(() => {});
    window.ethereum
      .request({ method: 'eth_chainId' })
      .then((id) => { if (!cancelled) setChainId(id); })
      .catch(() => {});

    // Locking MetaMask emits `accountsChanged` with an empty array — syncAccount
    // sets account to null so React state never stays stuck as "connected".
    const onAccountsChanged = (accounts) => syncAccount(Array.isArray(accounts) ? accounts : []);
    const onChainChanged = (id) => {
      setChainId(id);
      // Re-sync accounts so a lock/unlock or network switch never leaves a stale address.
      window.ethereum
        .request({ method: 'eth_accounts' })
        .then((accounts) => syncAccount(accounts))
        .catch(() => {});
    };
    // MetaMask emits `lock` the moment the wallet is locked. Some versions do NOT
    // also send `accountsChanged([])`, so handle it explicitly to guarantee the UI
    // never stays "connected" (and never mints) while the wallet is locked.
    const onLock = () => {
      setAccount(null);
      setConnected(false);
    };

    window.ethereum.on?.('accountsChanged', onAccountsChanged);
    window.ethereum.on?.('chainChanged', onChainChanged);
    window.ethereum.on?.('lock', onLock);
    return () => {
      cancelled = true;
      window.ethereum.removeListener?.('accountsChanged', onAccountsChanged);
      window.ethereum.removeListener?.('chainChanged', onChainChanged);
      window.ethereum.removeListener?.('lock', onLock);
    };
  }, [syncAccount]);

  // One-click connect + automatic Polygon Amoy switch. `eth_requestAccounts`
  // triggers the MetaMask permission popup on any new localhost port / Vercel URL.
  const connectWallet = useCallback(async () => {
    if (typeof window === 'undefined' || !window.ethereum) {
      throw new Error('MetaMask not detected. Please install MetaMask to continue.');
    }
    let accounts;
    try {
      accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
    } catch (reqErr) {
      // 4001 = the user rejected the connection prompt (or MetaMask is locked).
      if (reqErr?.code === 4001) throw new Error('Please unlock and connect MetaMask first');
      throw reqErr;
    }
    // Only switch networks when we are not already on Polygon Amoy.
    const currentChainId = await window.ethereum
      .request({ method: 'eth_chainId' })
      .catch(() => null);
    if (currentChainId !== AMOY_CHAIN_ID_HEX) {
      await ensureAmoyNetwork();
    }
    const acct = syncAccount(accounts);
    if (!acct) throw new Error('Please unlock and connect MetaMask first');
    return acct;
  }, [syncAccount]);

  // ── Strict pre-mint gate: requireUnlockedWallet() ───────────────────────
  // MUST run before any contract call, `tx.wait()` or Firestore save. MetaMask
  // must exist, be UNLOCKED with an active account, and be on Polygon Amoy —
  // otherwise this throws and NO batch is ever created. Once the wallet is
  // already unlocked + authorised it runs with zero signature popups.
  const requireUnlockedWallet = useCallback(async () => {
    // 1. MetaMask present?
    if (typeof window === 'undefined' || !window.ethereum) {
      throw new Error('MetaMask not detected. Please install and unlock MetaMask first.');
    }

    // 2. Live lock probe — the popup-free way to know whether MetaMask is locked.
    if (typeof window.ethereum._metamask?.isUnlocked === 'function') {
      const unlocked = await window.ethereum._metamask.isUnlocked().catch(() => false);
      if (!unlocked) {
        setAccount(null);
        setConnected(false);
        throw new Error('MetaMask is locked. Please unlock MetaMask first to authorize batch creation.');
      }
    }

    // 3. Active-account check — an empty list means the wallet is locked or this
    //    origin is not connected yet. Block immediately, clear connected state.
    const accounts = await window.ethereum
      .request({ method: 'eth_accounts' })
      .catch(() => null);
    if (!Array.isArray(accounts) || accounts.length === 0) {
      setAccount(null);
      setConnected(false);
      throw new Error('Please unlock and connect MetaMask first to authorize batch creation.');
    }

    // 4. Network gate — the active chain must be Polygon Amoy (0x13882 / 80002).
    const currentChainId = await window.ethereum
      .request({ method: 'eth_chainId' })
      .catch(() => null);
    if (currentChainId !== AMOY_CHAIN_ID_HEX) {
      await ensureAmoyNetwork();
    }

    // Keep React state synced with the freshly validated, checksummed account.
    setAccount(ethers.getAddress(accounts[0]));
    setConnected(true);
    return accounts[0];
  }, []);

  /**
   * Mint a batch on Polygon Amoy.
   * - Enforces the strict MetaMask unlock + Amoy gate before anything else.
   * - When VITE_AUTO_SIGNER_KEY is set, signs with a static JsonRpcProvider wallet
   *   (no per-batch MetaMask popup). Otherwise falls back to the BrowserProvider signer.
   * @param {{batchID:number|string, seedType:string, purityScore:number}} batchData
   * @returns {Promise<{hash:string, blockNumber:number, contractAddress:string, signerAddress:string, receipt:object}>}
   */
  const createBatch = useCallback(
    async (batchData) => {
      // ── Strict gate FIRST: MetaMask must be unlocked + connected on Polygon
      //    Amoy before any transaction is attempted. Throws a clear message
      //    when locked/disconnected so the caller aborts cleanly without
      //    generating, saving or opening the Digital Seal. ──
      await requireUnlockedWallet();
      if (!CONTRACT_ADDRESS) {
        throw new Error('Contract address not configured. Set VITE_SEED_SECURE_ADDRESS in .env');
      }

      let contract;
      let provider;
      let autoWallet = null;

      if (AUTO_SIGNER_KEY) {
        // ── Auto-signer path: silent minting, no MetaMask popup per batch ──
        if (!RPC_URL) {
          throw new Error('Missing VITE_ALCHEMY_RPC_URL — required for automatic (popup-free) minting.');
        }
        provider = new ethers.JsonRpcProvider(RPC_URL, amoyNetwork, { staticNetwork: amoyNetwork });
        autoWallet = new ethers.Wallet(AUTO_SIGNER_KEY, provider);

        const balance = await provider.getBalance(autoWallet.address);
        if (balance === 0n) {
          throw new Error(
            `Auto-signer wallet ${autoWallet.address} has 0 POL on Polygon Amoy. ` +
            'Fund it with testnet POL to enable automatic minting.'
          );
        }

        contract = new ethers.Contract(CONTRACT_ADDRESS, SeedSecureArtifact.abi, autoWallet);
      } else {
        // ── Fallback path: user-signed BrowserProvider (popup each batch) ──
        if (typeof window === 'undefined' || !window.ethereum) {
          throw new Error('MetaMask not detected. Please install MetaMask to continue.');
        }
        await ensureAmoyNetwork();
        provider = new ethers.BrowserProvider(window.ethereum);
        const signer = await provider.getSigner();
        contract = new ethers.Contract(CONTRACT_ADDRESS, SeedSecureArtifact.abi, signer);
      }

      // Contract must actually exist at the configured address on Amoy.
      const code = await provider.getCode(CONTRACT_ADDRESS);
      if (code === '0x') {
        throw new Error(
          `Contract not found at ${CONTRACT_ADDRESS}. Check it is deployed on Polygon Amoy (80002).`
        );
      }

      // Verify the ABI matches the deployment + the signing wallet is authorized.
      let manufacturer;
      try {
        manufacturer = await contract.manufacturer();
      } catch (decodeErr) {
        console.error('ABI decoding error:', decodeErr);
        throw new Error(
          'Failed to communicate with contract. The ABI may not match the deployed contract or you are on the wrong network.'
        );
      }

      const signerAddress = await contract.runner.getAddress();
      if (signerAddress.toLowerCase() !== manufacturer.toLowerCase()) {
        throw new Error(
          `Authorization failed: the minting wallet (${signerAddress}) is not the authorized ` +
          `manufacturer (${manufacturer}).`
        );
      }

      // ABI: createBatch(uint256 _batchID, string _seedType, uint256 _purityScore).
      // The auto-signer path passes an explicit fresh (pending) nonce so rapid
      // consecutive mints never collide on a stale provider nonce.
      const tx = autoWallet
        ? await contract.createBatch(batchData.batchID, batchData.seedType, batchData.purityScore, {
            nonce: await provider.getTransactionCount(autoWallet.address, 'pending'),
          })
        : await contract.createBatch(batchData.batchID, batchData.seedType, batchData.purityScore);
      console.log('[Polygon Amoy] Transaction sent:', tx.hash);

      const receipt = await tx.wait();
      // Compact, serialisable on-chain proof for the UI / Digital Seal.
      return {
        hash: receipt.hash,
        blockNumber: receipt.blockNumber,
        contractAddress: CONTRACT_ADDRESS,
        signerAddress,
        receipt,
      };
    },
    [requireUnlockedWallet]
  );

  const value = {
    connected,
    account,
    chainId,
    connectWallet,
    requireUnlockedWallet,
    createBatch,
  };

  return (
    <BlockchainContext.Provider value={value}>
      {children}
    </BlockchainContext.Provider>
  );
};

export default BlockchainContext;
