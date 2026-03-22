import { useState } from "react";
import { useAuth } from "./hooks/useAuth";
import AuthScreen from "./components/AuthScreen";
import App from "./App.tsx";

export default function GameRoot() {
  const [showGame, setShowGame] = useState(false);
  const [showWallet, setShowWallet] = useState(false);
  const auth = useAuth();

  // Show wallet/deposit screen
  if (showWallet) {
    return (
      <AuthScreen
        onConnect={auth.connectWallet}
        onCreate={auth.createAccount}
        onDeposit={async(amt)=>{ const r=await auth.deposit(amt); return r; }}
        onWithdraw={async(amt)=>{ const r=await auth.withdraw(amt); return r; }}
        onSkip={()=>setShowWallet(false)}
        onPlayGame={()=>setShowWallet(false)}
        walletConnected={auth.walletConnected}
        walletAddress={auth.walletAddress}
        account={auth.account}
        loading={auth.loading}
        error={auth.error}
        success={auth.success}
      />
    );
  }

  // Show game if skipped or logged in
  if (showGame || (auth.walletConnected && auth.account?.exists)) {
    return (
      <App
        userAccount={auth.account}
        onPlaceBet={auth.placeBet}
        onCashOut={auth.cashOut}
        onShowWallet={()=>setShowWallet(true)}
        onDeposit={auth.deposit}
        onWithdraw={auth.withdraw}
        walletLoading={auth.loading}
        walletError={auth.error}
        walletSuccess={auth.success}
      />
    );
  }

  // Show auth screen
  return (
    <AuthScreen
      onConnect={auth.connectWallet}
      onCreate={auth.createAccount}
      onDeposit={async(amt)=>{
        const r = await auth.deposit(amt);
        if(r) setShowGame(true);
        return r;
      }}
      onWithdraw={auth.withdraw}
      onSkip={()=>setShowGame(true)}
      onPlayGame={()=>setShowGame(true)}
      walletConnected={auth.walletConnected}
      walletAddress={auth.walletAddress}
      account={auth.account}
      loading={auth.loading}
      error={auth.error}
      success={auth.success}
    />
  );
}
