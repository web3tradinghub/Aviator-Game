import { useState, useEffect, useCallback } from "react";
import { ethers } from "ethers";
import { CONTRACT_ADDRESS, ABI } from "../contract/abi";

const SOMNIA_HEX = "0xC488";
const SOMNIA_NETWORK = {
  chainId: SOMNIA_HEX,
  chainName: "Somnia Testnet",
  nativeCurrency: { name:"STT", symbol:"STT", decimals:18 },
  rpcUrls: ["https://dream-rpc.somnia.network"],
  blockExplorerUrls: ["https://shannon-explorer.somnia.network"],
};

export interface UserAccount {
  username: string;
  balance: string;
  totalDeposited: string;
  totalWithdrawn: string;
  totalBets: number;
  totalWon: string;
  walletAddress: string;
  walletBalance: string;
  exists: boolean;
}

export function useAuth() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [provider, setProvider] = useState<ethers.BrowserProvider|null>(null);
  const [contract, setContract] = useState<ethers.Contract|null>(null);
  const [account, setAccount] = useState<UserAccount|null>(null);
  const [walletConnected, setWalletConnected] = useState(false);
  const [walletAddress, setWalletAddress] = useState("");

  function clearMsg(delay=4000){
    setTimeout(()=>{ setError(""); setSuccess(""); }, delay);
  }

  // ============================================================
  // LOAD ACCOUNT FROM BLOCKCHAIN — Single source of truth
  // ============================================================
  const loadAccount = useCallback(async (
    c: ethers.Contract,
    p: ethers.BrowserProvider,
    addr: string
  ) => {
    try {
      const [acc, walBal] = await Promise.all([
        c.getMyAccount(),
        p.getBalance(addr)
      ]);

      if(acc.exists) {
        setAccount({
          username: acc.username,
          balance: ethers.formatEther(acc.balance),
          totalDeposited: ethers.formatEther(acc.totalDeposited),
          totalWithdrawn: ethers.formatEther(acc.totalWithdrawn),
          totalBets: Number(acc.totalBets),
          totalWon: ethers.formatEther(acc.totalWon),
          walletAddress: addr,
          walletBalance: ethers.formatEther(walBal),
          exists: true,
        });
        return true;
      } else {
        setAccount({
          username: "",
          balance: "0",
          totalDeposited: "0",
          totalWithdrawn: "0",
          totalBets: 0,
          totalWon: "0",
          walletAddress: addr,
          walletBalance: ethers.formatEther(walBal),
          exists: false,
        });
        return false;
      }
    } catch(e) {
      console.error("loadAccount error:", e);
      return false;
    }
  }, []);

  // ============================================================
  // CONNECT WALLET
  // ============================================================
  async function connectWallet() {
    if(!(window as any).ethereum) {
      setError("Please install MetaMask!");
      return;
    }
    try {
      setLoading(true); setError("");
      await (window as any).ethereum.request({ method:"eth_requestAccounts" });

      // Switch to Somnia
      try {
        await (window as any).ethereum.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: SOMNIA_HEX }],
        });
      } catch(e: any) {
        if(e.code === 4902) {
          await (window as any).ethereum.request({
            method: "wallet_addEthereumChain",
            params: [SOMNIA_NETWORK],
          });
        }
      }

      const p = new ethers.BrowserProvider((window as any).ethereum);
      const signer = await p.getSigner();
      const addr = await signer.getAddress();
      const c = new ethers.Contract(CONTRACT_ADDRESS, ABI, signer);

      setProvider(p);
      setContract(c);
      setWalletAddress(addr);
      setWalletConnected(true);

      // Load account from blockchain
      await loadAccount(c, p, addr);
    } catch(e: any) {
      setError(e.message || "Connection failed");
    } finally {
      setLoading(false);
    }
  }

  // ============================================================
  // REFRESH — Always from blockchain
  // ============================================================
  const refreshAccount = useCallback(async () => {
    if(!contract || !provider || !walletAddress) return;
    await loadAccount(contract, provider, walletAddress);
  }, [contract, provider, walletAddress, loadAccount]);

  // ============================================================
  // CREATE ACCOUNT
  // ============================================================
  async function createAccount(username: string) {
    if(!contract || !provider) { setError("Connect wallet first!"); return false; }
    if(username.length < 3) { setError("Username min 3 characters"); return false; }
    if(username.length > 20) { setError("Username max 20 characters"); return false; }
    try {
      setLoading(true); setError("");
      const taken = await contract.isUsernameTaken(username);
      if(taken) { setError("Username already taken!"); return false; }
      const tx = await contract.createAccount(username);
      setSuccess("Creating account...");
      await tx.wait();
      // Reload from blockchain
      await loadAccount(contract, provider, walletAddress);
      setSuccess("Account created! Welcome " + username);
      clearMsg();
      return true;
    } catch(e: any) {
      setError(e.reason || e.message || "Failed");
      clearMsg();
      return false;
    } finally {
      setLoading(false);
    }
  }

  // ============================================================
  // DEPOSIT — Real STT to contract
  // ============================================================
  async function deposit(amountSTT: string) {
    if(!contract || !provider) { setError("Connect wallet first!"); return false; }
    const amount = parseFloat(amountSTT);
    if(isNaN(amount) || amount <= 0) { setError("Invalid amount"); return false; }
    try {
      setLoading(true); setError("");
      setSuccess("Confirm in MetaMask...");

      const tx = await contract.deposit({
        value: ethers.parseEther(amountSTT)
      });

      setSuccess("Transaction sent, waiting for confirmation...");
      const receipt = await tx.wait();

      if(receipt.status === 0) {
        setError("Transaction failed on blockchain!");
        return false;
      }

      // CRITICAL: Reload from blockchain after deposit
      await loadAccount(contract, provider, walletAddress);
      setSuccess(amountSTT + " STT deposited successfully!");
      clearMsg();
      return true;
    } catch(e: any) {
      if(e.code === "ACTION_REJECTED") {
        setError("Transaction rejected by user");
      } else {
        setError(e.reason || e.message || "Deposit failed");
      }
      clearMsg();
      return false;
    } finally {
      setLoading(false);
    }
  }

  // ============================================================
  // WITHDRAW — Real STT from contract to wallet
  // ============================================================
  async function withdraw(amountSTT: string) {
    if(!contract || !provider) { setError("Connect wallet first!"); return false; }
    const amount = parseFloat(amountSTT);
    if(isNaN(amount) || amount <= 0) { setError("Invalid amount"); return false; }
    const currentBalance = parseFloat(account?.balance || "0");
    if(amount > currentBalance) {
      setError("Insufficient game balance! Available: " + currentBalance.toFixed(4) + " STT");
      return false;
    }
    try {
      setLoading(true); setError("");
      setSuccess("Confirm in MetaMask...");

      const tx = await contract.withdraw(ethers.parseEther(amountSTT));
      setSuccess("Processing withdrawal...");
      const receipt = await tx.wait();

      if(receipt.status === 0) {
        setError("Withdrawal failed on blockchain!");
        return false;
      }

      // CRITICAL: Reload from blockchain after withdraw
      await loadAccount(contract, provider, walletAddress);
      setSuccess(amountSTT + " STT withdrawn to your wallet!");
      clearMsg();
      return true;
    } catch(e: any) {
      if(e.code === "ACTION_REJECTED") {
        setError("Transaction rejected by user");
      } else {
        setError(e.reason || e.message || "Withdrawal failed");
      }
      clearMsg();
      return false;
    } finally {
      setLoading(false);
    }
  }

  // ============================================================
  // PLACE BET — Deducts from internal balance
  // ============================================================
  async function placeBet(amountSTT: string) {
    if(!contract || !provider) { setError("Connect wallet first!"); return false; }
    const amount = parseFloat(amountSTT);
    const currentBalance = parseFloat(account?.balance || "0");
    if(amount > currentBalance) {
      setError("Insufficient balance! Deposit more STT.");
      return false;
    }
    try {
      const tx = await contract.placeBet(ethers.parseEther(amountSTT));
      await tx.wait();
      // Reload balance from blockchain
      await loadAccount(contract, provider, walletAddress);
      return true;
    } catch(e: any) {
      setError(e.reason || e.message || "Bet failed");
      return false;
    }
  }

  // ============================================================
  // CASHOUT
  // ============================================================
  async function cashOut(multiplier: number) {
    if(!contract || !provider) return false;
    try {
      const multiplierX100 = Math.floor(multiplier * 100);
      const tx = await contract.cashOut(multiplierX100);
      await tx.wait();
      // Reload balance from blockchain
      await loadAccount(contract, provider, walletAddress);
      return true;
    } catch(e: any) {
      setError(e.reason || e.message || "Cashout failed");
      return false;
    }
  }

  // ============================================================
  // AUTO REFRESH every 30 seconds
  // ============================================================
  useEffect(() => {
    if(!walletConnected || !contract || !provider || !walletAddress) return;
    const interval = setInterval(refreshAccount, 30000);
    return () => clearInterval(interval);
  }, [walletConnected, contract, provider, walletAddress, refreshAccount]);

  // ============================================================
  // WALLET EVENT LISTENERS
  // ============================================================
  useEffect(() => {
    if(!(window as any).ethereum) return;

    const handleAccountChange = async (accounts: string[]) => {
      if(accounts.length === 0) {
        // Disconnected
        setWalletConnected(false);
        setAccount(null);
        setWalletAddress("");
        setContract(null);
        setProvider(null);
      } else {
        // Account changed - reconnect
        await connectWallet();
      }
    };

    const handleChainChange = () => {
      window.location.reload();
    };

    (window as any).ethereum.on("accountsChanged", handleAccountChange);
    (window as any).ethereum.on("chainChanged", handleChainChange);

    return () => {
      (window as any).ethereum.removeListener("accountsChanged", handleAccountChange);
      (window as any).ethereum.removeListener("chainChanged", handleChainChange);
    };
  }, []);

  return {
    loading, error, success,
    walletConnected, walletAddress,
    account,
    provider, contract,
    connectWallet,
    createAccount,
    deposit,
    withdraw,
    placeBet,
    cashOut,
    refreshAccount,
    setError,
  };
}
