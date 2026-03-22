import { useState } from "react";

interface Props {
  onConnect: (type?: string) => void;
  onCreate: (username: string) => Promise<boolean>;
  onDeposit: (amount: string) => Promise<boolean>;
  onWithdraw: (amount: string) => Promise<boolean>;
  onSkip: () => void;
  onPlayGame: () => void;
  walletConnected: boolean;
  walletAddress: string;
  account: any;
  loading: boolean;
  error: string;
  success: string;
}

export default function AuthScreen({
  onConnect, onCreate, onDeposit, onWithdraw, onSkip, onPlayGame,
  walletConnected, walletAddress, account,
  loading, error, success
}: Props) {
  const [username, setUsername] = useState("");
  const [depositAmount, setDepositAmount] = useState("1");
  const [withdrawAmount, setWithdrawAmount] = useState("1");
  const [tab, setTab] = useState<"deposit"|"withdraw">("deposit");

  const BG="#161a1e", BG2="#1e2329", BG3="#2b3139";
  const Y="#f0b90b", GR="#0ecb81", TX="#eaecef", TX2="#848e9c", BORDER="#2b3139";

  // Step 1: Connect Wallet
  if(!walletConnected) return (
    <div style={{minHeight:"100vh",background:BG,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"'Segoe UI',sans-serif"}}>
      <div style={{background:BG2,border:`1px solid ${BORDER}`,borderRadius:16,padding:"48px 40px",maxWidth:420,width:"100%",textAlign:"center"}}>
        <div style={{fontSize:48,marginBottom:16}}>✈</div>
        <h1 style={{color:Y,fontSize:28,fontWeight:"bold",fontStyle:"italic",margin:"0 0 8px"}}>Aviator</h1>
        <p style={{color:TX2,fontSize:14,margin:"0 0 8px"}}>Somnia Blockchain Game</p>
        <div style={{background:"rgba(240,185,11,0.08)",border:`1px solid rgba(240,185,11,0.2)`,borderRadius:8,padding:"12px",margin:"20px 0",fontSize:12,color:TX2,textAlign:"left"}}>
          <p style={{margin:"0 0 6px",color:Y,fontWeight:600}}>How it works:</p>
          <p style={{margin:"0 0 4px"}}>1. Connect your wallet</p>
          <p style={{margin:"0 0 4px"}}>2. Create your account</p>
          <p style={{margin:"0 0 4px"}}>3. Deposit STT tokens</p>
          <p style={{margin:0}}>4. Play & win — instant bets!</p>
        </div>
        <button onClick={()=>onConnect('metamask')} disabled={loading} style={{background:'linear-gradient(135deg,#f0b90b,#e0a800)',color:'#161a1e',border:'none',borderRadius:10,padding:'14px',fontSize:14,fontWeight:'bold',cursor:'pointer',width:'100%',marginBottom:10,opacity:loading?0.7:1}}>
          {loading ? 'Connecting...' : '🦊 Connect MetaMask'}
        </button>
        <button onClick={()=>onConnect('walletconnect')} disabled={loading} style={{background:'linear-gradient(135deg,#3b99fc,#0070f3)',color:'white',border:'none',borderRadius:10,padding:'14px',fontSize:14,fontWeight:'bold',cursor:'pointer',width:'100%',opacity:loading?0.7:1}}>
          {loading ? 'Connecting...' : '🔗 WalletConnect (Mobile)'}
        </button>
        {error && <p style={{color:"#ff6b6b",fontSize:12,marginTop:12}}>{error}</p>}
        <p style={{color:TX2,fontSize:11,marginTop:16,opacity:0.6}}>Somnia Testnet • Provably Fair</p>
      </div>
    </div>
  );

  // Step 2: Create Account
  if(walletConnected && !account?.exists) return (
    <div style={{minHeight:"100vh",background:BG,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"'Segoe UI',sans-serif"}}>
      <div style={{background:BG2,border:`1px solid ${BORDER}`,borderRadius:16,padding:"40px",maxWidth:420,width:"100%"}}>
        <div style={{textAlign:"center",marginBottom:24}}>
          <div style={{fontSize:36,marginBottom:8}}>👤</div>
          <h2 style={{color:TX,fontSize:22,fontWeight:"bold",margin:"0 0 4px"}}>Create Account</h2>
          <p style={{color:TX2,fontSize:13,margin:0}}>Wallet: {walletAddress.slice(0,6)}...{walletAddress.slice(-4)}</p>
        </div>

        <div style={{marginBottom:16}}>
          <label style={{color:TX2,fontSize:12,display:"block",marginBottom:6}}>Username (3-20 characters)</label>
          <input
            value={username}
            onChange={e=>setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g,""))}
            placeholder="e.g. player123"
            maxLength={20}
            style={{width:"100%",background:BG3,border:`1px solid ${username.length>=3?"rgba(240,185,11,0.4)":BORDER}`,color:TX,padding:"12px",borderRadius:8,fontSize:14,outline:"none",boxSizing:"border-box"}}
          />
          <p style={{color:TX2,fontSize:11,margin:"4px 0 0"}}>{username.length}/20 — letters, numbers, underscore only</p>
        </div>

        <button
          onClick={()=>username.length>=3&&onCreate(username)}
          disabled={loading||username.length<3}
          style={{
            background:username.length>=3?`linear-gradient(135deg,${Y},#e0a800)`:"#2b3139",
            color:username.length>=3?"#161a1e":TX2,
            border:"none",borderRadius:10,padding:"14px",
            fontSize:14,fontWeight:"bold",cursor:username.length>=3?"pointer":"default",
            width:"100%",transition:"all 0.2s",
            opacity:loading?0.7:1,
          }}
        >
          {loading ? "⏳ Creating..." : "✓ Create Account"}
        </button>

        {error && <div style={{background:"rgba(255,107,107,0.1)",border:"1px solid rgba(255,107,107,0.3)",borderRadius:8,padding:"10px",marginTop:12,color:"#ff6b6b",fontSize:12}}>{error}</div>}
        {success && <div style={{background:"rgba(14,203,129,0.1)",border:"1px solid rgba(14,203,129,0.3)",borderRadius:8,padding:"10px",marginTop:12,color:GR,fontSize:12}}>{success}</div>}
      </div>
    </div>
  );

  // Step 3: Deposit/Withdraw (shown as modal overlay in game)
  return (
    <div style={{minHeight:"100vh",background:BG,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"'Segoe UI',sans-serif"}}>
      <div style={{background:BG2,border:`1px solid ${BORDER}`,borderRadius:16,padding:"32px",maxWidth:440,width:"100%"}}>

        {/* Account Info */}
        <div style={{background:BG3,borderRadius:12,padding:"16px",marginBottom:20}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
            <div>
              <p style={{color:Y,fontWeight:"bold",fontSize:16,margin:"0 0 2px"}}>@{account?.username}</p>
              <p style={{color:TX2,fontSize:11,margin:0}}>{walletAddress.slice(0,6)}...{walletAddress.slice(-4)}</p>
            </div>
            <div style={{textAlign:"right"}}>
              <p style={{color:TX2,fontSize:11,margin:"0 0 2px"}}>Game Balance</p>
              <p style={{color:GR,fontWeight:"bold",fontSize:20,margin:0}}>{account?.balance} STT</p>
            </div>
          </div>
          <div style={{display:"flex",gap:12,borderTop:`1px solid ${BORDER}`,paddingTop:12}}>
            <div style={{flex:1,textAlign:"center"}}>
              <p style={{color:TX2,fontSize:10,margin:"0 0 2px"}}>Wallet Balance</p>
              <p style={{color:TX,fontSize:13,fontWeight:600,margin:0}}>{account?.walletBalance} STT</p>
            </div>
            <div style={{flex:1,textAlign:"center"}}>
              <p style={{color:TX2,fontSize:10,margin:"0 0 2px"}}>Total Won</p>
              <p style={{color:GR,fontSize:13,fontWeight:600,margin:0}}>{account?.totalWon} STT</p>
            </div>
            <div style={{flex:1,textAlign:"center"}}>
              <p style={{color:TX2,fontSize:10,margin:"0 0 2px"}}>Total Bets</p>
              <p style={{color:TX,fontSize:13,fontWeight:600,margin:0}}>{account?.totalBets}</p>
            </div>
          </div>
        </div>

        {/* Deposit / Withdraw Tabs */}
        <div style={{display:"flex",borderBottom:`1px solid ${BORDER}`,marginBottom:20}}>
          <button onClick={()=>setTab("deposit")} style={{flex:1,padding:"10px",background:"transparent",border:"none",color:tab==="deposit"?Y:TX2,fontWeight:tab==="deposit"?700:400,cursor:"pointer",borderBottom:tab==="deposit"?`2px solid ${Y}`:"2px solid transparent",fontSize:13}}>
            Deposit
          </button>
          <button onClick={()=>setTab("withdraw")} style={{flex:1,padding:"10px",background:"transparent",border:"none",color:tab==="withdraw"?Y:TX2,fontWeight:tab==="withdraw"?700:400,cursor:"pointer",borderBottom:tab==="withdraw"?`2px solid ${Y}`:"2px solid transparent",fontSize:13}}>
            Withdraw
          </button>
        </div>

        {tab==="deposit" ? (
          <div>
            <p style={{color:TX2,fontSize:12,margin:"0 0 8px"}}>Transfer STT from wallet to game account</p>
            {parseFloat(account?.balance||"0") > 0 && (
              <div style={{background:"rgba(14,203,129,0.1)",border:"1px solid rgba(14,203,129,0.3)",borderRadius:6,padding:"8px 12px",marginBottom:8,fontSize:11,color:"#0ecb81"}}>
                ✓ Game balance: {parseFloat(account?.balance||"0").toFixed(4)} STT — Ready to play!
              </div>
            )}
            <div style={{display:"flex",gap:8,marginBottom:8}}>
              {["0.5","1","5","10"].map(v=>(
                <button key={v} onClick={()=>setDepositAmount(v)} style={{flex:1,background:depositAmount===v?`rgba(240,185,11,0.2)`:BG3,border:`1px solid ${depositAmount===v?Y:BORDER}`,color:depositAmount===v?Y:TX2,padding:"8px 0",borderRadius:6,cursor:"pointer",fontSize:12,fontWeight:depositAmount===v?700:400}}>
                  {v} STT
                </button>
              ))}
            </div>
            <input
              type="number"
              value={depositAmount}
              onChange={e=>setDepositAmount(e.target.value)}
              style={{width:"100%",background:BG3,border:`1px solid ${BORDER}`,color:TX,padding:"12px",borderRadius:8,fontSize:15,fontWeight:700,outline:"none",boxSizing:"border-box",marginBottom:12}}
            />
            <div style={{background:"rgba(240,185,11,0.06)",borderRadius:8,padding:"10px",marginBottom:12,fontSize:11,color:TX2}}>
              <p style={{margin:"0 0 4px"}}>Wallet balance: <span style={{color:TX}}>{account?.walletBalance} STT</span></p>
              <p style={{margin:0}}>Game balance after: <span style={{color:GR}}>{(parseFloat(account?.balance||"0")+parseFloat(depositAmount||"0")).toFixed(4)} STT</span></p>
            </div>
            <button onClick={()=>onDeposit(depositAmount)} disabled={loading} style={{
              background:`linear-gradient(135deg,${GR},#00aa55)`,
              color:"#051a0e",border:"none",borderRadius:10,padding:"14px",
              fontSize:14,fontWeight:"bold",cursor:"pointer",width:"100%",
              boxShadow:`0 0 20px rgba(14,203,129,0.3)`,opacity:loading?0.7:1,
            }}>
              {loading ? "⏳ Processing..." : `⬇ Deposit ${depositAmount} STT`}
            </button>
          </div>
        ) : (
          <div>
            <p style={{color:TX2,fontSize:12,margin:"0 0 8px"}}>Withdraw STT from game account to wallet</p>
            <div style={{display:"flex",gap:8,marginBottom:8}}>
              {["0.5","1","5","10"].map(v=>(
                <button key={v} onClick={()=>setWithdrawAmount(v)} style={{flex:1,background:withdrawAmount===v?`rgba(240,185,11,0.2)`:BG3,border:`1px solid ${withdrawAmount===v?Y:BORDER}`,color:withdrawAmount===v?Y:TX2,padding:"8px 0",borderRadius:6,cursor:"pointer",fontSize:12,fontWeight:withdrawAmount===v?700:400}}>
                  {v} STT
                </button>
              ))}
            </div>
            <input
              type="number"
              value={withdrawAmount}
              onChange={e=>setWithdrawAmount(e.target.value)}
              style={{width:"100%",background:BG3,border:`1px solid ${BORDER}`,color:TX,padding:"12px",borderRadius:8,fontSize:15,fontWeight:700,outline:"none",boxSizing:"border-box",marginBottom:12}}
            />
            <div style={{background:"rgba(240,185,11,0.06)",borderRadius:8,padding:"10px",marginBottom:12,fontSize:11,color:TX2}}>
              <p style={{margin:"0 0 4px"}}>Game balance: <span style={{color:GR}}>{account?.balance} STT</span></p>
              <p style={{margin:0}}>Wallet after: <span style={{color:TX}}>{(parseFloat(account?.walletBalance||"0")+parseFloat(withdrawAmount||"0")).toFixed(4)} STT</span></p>
            </div>
            <button onClick={()=>onWithdraw(withdrawAmount)} disabled={loading} style={{
              background:`linear-gradient(135deg,${Y},#e0a800)`,
              color:"#161a1e",border:"none",borderRadius:10,padding:"14px",
              fontSize:14,fontWeight:"bold",cursor:"pointer",width:"100%",
              boxShadow:`0 0 20px rgba(240,185,11,0.3)`,opacity:loading?0.7:1,
            }}>
              {loading ? "⏳ Processing..." : `⬆ Withdraw ${withdrawAmount} STT`}
            </button>
          </div>
        )}

        {error && <div style={{background:"rgba(255,107,107,0.1)",border:"1px solid rgba(255,107,107,0.3)",borderRadius:8,padding:"10px",marginTop:12,color:"#ff6b6b",fontSize:12}}>{error}</div>}
        {success && <div style={{background:"rgba(14,203,129,0.1)",border:"1px solid rgba(14,203,129,0.3)",borderRadius:8,padding:"10px",marginTop:12,color:GR,fontSize:12}}>{success}</div>}

        <div style={{display:"flex",gap:8,marginTop:8}}>
          <button style={{background:"transparent",border:`1px solid ${GR}`,color:GR,padding:"12px",fontSize:13,cursor:"pointer",flex:2,borderRadius:8,fontWeight:600}} onClick={()=>onPlayGame()}>
            ▶ Play Game →
          </button>
          <button style={{background:"transparent",border:`1px solid ${BORDER}`,color:TX2,padding:"12px",fontSize:12,cursor:"pointer",flex:1,borderRadius:8}} onClick={()=>onSkip()}>
            Skip for now
          </button>
        </div>
      </div>
    </div>
  );
}
