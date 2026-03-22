import { useState, useEffect, useRef } from "react";
import { ethers } from "ethers";
import { CONTRACT_ADDRESS, ABI } from "../contract/abi";

export function useContract() {
  const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
  const [signer, setSigner] = useState<ethers.Signer | null>(null);
  const [contract, setContract] = useState<ethers.Contract | null>(null);
  const [address, setAddress] = useState("");
  const [balance, setBalance] = useState("0.00");
  const [connected, setConnected] = useState(false);
  const [contractBalance, setContractBalance] = useState("0.00");
  const [pendingWithdrawal, setPendingWithdrawal] = useState("0.00");
  const [txLoading, setTxLoading] = useState(false);
  const [txError, setTxError] = useState("");

  const SOMNIA_NETWORK = {
    chainId: "0xC488",
    chainName: "Somnia Testnet",
    nativeCurrency: { name: "STT", symbol: "STT", decimals: 18 },
    rpcUrls: ["https://dream-rpc.somnia.network"],
    blockExplorerUrls: ["https://shannon-explorer.somnia.network"],
  };

  async function connectWallet() {
    if (!(window as any).ethereum) {
      alert("MetaMask install karo!");
      return;
    }
    try {
      setTxLoading(true);
      await (window as any).ethereum.request({ method: "eth_requestAccounts" });
      const p = new ethers.BrowserProvider((window as any).ethereum);

      // Somnia network add/switch
      try {
        await (window as any).ethereum.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: "0xC488" }],
        });
      } catch (switchError: any) {
        if (switchError.code === 4902) {
          await (window as any).ethereum.request({
            method: "wallet_addEthereumChain",
            params: [SOMNIA_NETWORK],
          });
        }
      }

      const sg = await p.getSigner();
      const addr = await sg.getAddress();
      const bal = await p.getBalance(addr);
      const c = new ethers.Contract(CONTRACT_ADDRESS, ABI, sg);
      const cb = await c.getContractBalance();
      const pw = await c.getPendingWithdrawal(addr);

      setProvider(p);
      setSigner(sg);
      setContract(c);
      setAddress(addr);
      setBalance(parseFloat(ethers.formatEther(bal)).toFixed(4));
      setContractBalance(parseFloat(ethers.formatEther(cb)).toFixed(4));
      setPendingWithdrawal(parseFloat(ethers.formatEther(pw)).toFixed(4));
      setConnected(true);
    } catch (e: any) {
      setTxError(e.message || "Connection failed");
    } finally {
      setTxLoading(false);
    }
  }

  async function refreshBalance() {
    if (!provider || !address || !contract) return;
    try {
      const bal = await provider.getBalance(address);
      const cb = await contract.getContractBalance();
      const pw = await contract.getPendingWithdrawal(address);
      setBalance(parseFloat(ethers.formatEther(bal)).toFixed(4));
      setContractBalance(parseFloat(ethers.formatEther(cb)).toFixed(4));
      setPendingWithdrawal(parseFloat(ethers.formatEther(pw)).toFixed(4));
    } catch (e) {}
  }

  async function placeBet(amountSTT: string) {
    if (!contract) { setTxError("Wallet connect karo!"); return false; }
    try {
      setTxLoading(true);
      setTxError("");
      const tx = await contract.placeBet({
        value: ethers.parseEther(amountSTT)
      });
      await tx.wait();
      await refreshBalance();
      return true;
    } catch (e: any) {
      setTxError(e.reason || e.message || "Bet failed");
      return false;
    } finally {
      setTxLoading(false);
    }
  }

  async function cashOut(multiplierX100: number) {
    if (!contract) { setTxError("Wallet connect karo!"); return false; }
    try {
      setTxLoading(true);
      setTxError("");
      const tx = await contract.cashOut(Math.floor(multiplierX100 * 100));
      await tx.wait();
      await refreshBalance();
      return true;
    } catch (e: any) {
      setTxError(e.reason || e.message || "Cashout failed");
      return false;
    } finally {
      setTxLoading(false);
    }
  }

  async function withdrawPending() {
    if (!contract) return false;
    try {
      setTxLoading(true);
      const tx = await contract.withdrawPending();
      await tx.wait();
      await refreshBalance();
      return true;
    } catch (e: any) {
      setTxError(e.reason || e.message || "Withdraw failed");
      return false;
    } finally {
      setTxLoading(false);
    }
  }

  async function getMyBet() {
    if (!contract) return null;
    try {
      const bet = await contract.getMyBet();
      return {
        amount: ethers.formatEther(bet.amount),
        cashedOut: bet.cashedOut,
        multiplier: Number(bet.multiplier) / 100,
        payout: ethers.formatEther(bet.payout),
      };
    } catch (e) { return null; }
  }

  async function getContractStats() {
    if (!contract) return null;
    try {
      const stats = await contract.getContractStats();
      return {
        balance: ethers.formatEther(stats.balance),
        volume: ethers.formatEther(stats.volume),
        paid: ethers.formatEther(stats.paid),
        profit: ethers.formatEther(stats.profit),
        currentRound: Number(stats.currentRound),
        totalRounds: Number(stats.totalRoundsPlayed),
      };
    } catch (e) { return null; }
  }

  // Listen for account changes
  useEffect(() => {
    if (!(window as any).ethereum) return;
    const handleAccountChange = () => {
      setConnected(false);
      setAddress("");
      setBalance("0.00");
    };
    (window as any).ethereum.on("accountsChanged", handleAccountChange);
    return () => (window as any).ethereum.removeListener("accountsChanged", handleAccountChange);
  }, []);

  return {
    connected, address, balance, contractBalance, pendingWithdrawal,
    txLoading, txError, contract, provider, signer,
    connectWallet, placeBet, cashOut, withdrawPending,
    getMyBet, getContractStats, refreshBalance,
    setTxError,
  };
}
