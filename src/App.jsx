import { useState, useEffect, useRef } from "react";
import { ethers } from "ethers";
import { SOMNIA_NETWORK } from "./utils/gameLogic";

export default function App() {
  const [multiplier, setMultiplier] = useState(1.0);
  const [gameState, setGameState] = useState("waiting");
  const [betAmount, setBetAmount] = useState("16");
  const [cashedOut, setCashedOut] = useState(false);
  const [history, setHistory] = useState([1.54, 19.38, 2.59, 1.76, 1.73, 1.00, 2.95, 1.73]);
  const [walletAddress, setWalletAddress] = useState("");
  const [balance, setBalance] = useState("0.00");
  const [playerBets] = useState([
    { name: "1***7", bet: 16000, multiplier: null },
    { name: "2***9", bet: 16000, multiplier: null },
    { name: "1***3", bet: 14384, multiplier: 1.10, win: 15822 },
  ]);

  const startTimeRef = useRef(null);
  const animFrameRef = useRef(null);
  const canvasRef = useRef(null);
  const crashPointRef = useRef(2.5);

  async function connectWallet() {
    if (!window.ethereum) return alert("MetaMask install karo!");
    try {
      await window.ethereum.request({ method: "eth_requestAccounts" });
      const provider = new ethers.BrowserProvider(window.ethereum);
      try {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [SOMNIA_NETWORK],
        });
      } catch (e) {}
      const signer = await provider.getSigner();
      const addr = await signer.getAddress();
      setWalletAddress(addr.slice(0, 6) + "..." + addr.slice(-4));
      const bal = await provider.getBalance(addr);
      setBalance(parseFloat(ethers.formatEther(bal)).toFixed(2));
    } catch (e) { console.error(e); }
  }

  function startGame() {
    crashPointRef.current = 1.2 + Math.random() * 8;
    setGameState("flying");
    setCashedOut(false);
    startTimeRef.current = Date.now();

    function animate() {
      const elapsed = (Date.now() - startTimeRef.current) / 1000;
      const m = Math.pow(Math.E, 0.06 * elapsed);
      setMultiplier(parseFloat(m.toFixed(2)));
      drawPlane(m);
      if (m >= crashPointRef.current) {
        setGameState("crashed");
        setHistory(prev => [parseFloat(m.toFixed(2)), ...prev.slice(0, 19)]);
        setTimeout(() => {
          setMultiplier(1.0);
          setGameState("waiting");
          setTimeout(startGame, 3000);
        }, 2000);
        return;
      }
      animFrameRef.current = requestAnimationFrame(animate);
    }
    animate();
  }

  function drawPlane(m) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.lineWidth = 1;
    for (let i = 0; i < W; i += 60) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, H); ctx.stroke(); }
    for (let i = 0; i < H; i += 60) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(W, i); ctx.stroke(); }
    const progress = Math.min((m - 1) / (crashPointRef.current - 1), 1);
    const planeX = 80 + (W - 120) * progress;
    const planeY = H - 60 - (H - 100) * progress * progress;
    ctx.beginPath();
    ctx.moveTo(80, H - 60);
    ctx.quadraticCurveTo(planeX * 0.5, H - 60, planeX, planeY);
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.save();
    ctx.translate(planeX, planeY);
    const angle = -Math.atan2((H - 100) * 2 * progress, (W - 120) * 0.3);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(20, 0); ctx.lineTo(-10, -8); ctx.lineTo(-8, 0); ctx.lineTo(-10, 8);
    ctx.closePath();
    ctx.fillStyle = "#ff0000";
    ctx.fill();
    ctx.restore();
  }

  useEffect(() => {
    const t = setTimeout(startGame, 2000);
    return () => { clearTimeout(t); cancelAnimationFrame(animFrameRef.current); };
  }, []);

  function handleCashOut() {
    if (gameState !== "flying" || cashedOut) return;
    setCashedOut(true);
  }

  const multiplierColor = gameState === "crashed" ? "text-red-500" : multiplier >= 2 ? "text-green-400" : "text-white";

  return (
    <div className="min-h-screen bg-gray-900 text-white flex flex-col">
      <div className="flex items-center justify-between px-4 py-2 bg-gray-800 border-b border-gray-700">
        <span className="text-red-500 font-bold text-xl">Aviator</span>
        <button onClick={connectWallet} className="bg-green-600 hover:bg-green-500 px-4 py-1.5 rounded text-sm font-medium">
          {walletAddress || "Connect Wallet"}
        </button>
        <span className="text-green-400 text-sm">{balance} STT</span>
      </div>

      <div className="flex gap-2 px-4 py-2 bg-gray-800 overflow-x-auto text-xs flex-wrap">
        {history.map((h, i) => (
          <span key={i} className={`px-2 py-0.5 rounded font-medium ${h < 2 ? "text-blue-400" : h < 5 ? "text-green-400" : "text-purple-400"}`}>
            {h.toFixed(2)}x
          </span>
        ))}
      </div>

      <div className="flex flex-1">
        <div className="w-64 bg-gray-800 border-r border-gray-700 overflow-y-auto text-xs">
          <div className="px-3 py-2 border-b border-gray-700 text-gray-400 font-medium">All Bets</div>
          {playerBets.map((p, i) => (
            <div key={i} className={`flex items-center justify-between px-3 py-2 border-b border-gray-700/50 ${p.win ? "bg-green-900/20" : ""}`}>
              <span className="text-gray-300">{p.name}</span>
              <span>{p.bet.toLocaleString()}</span>
              {p.win && <span className="text-green-400 font-medium">{p.multiplier}x</span>}
            </div>
          ))}
        </div>

        <div className="flex-1 flex flex-col items-center justify-center relative bg-gray-900">
          <canvas ref={canvasRef} width={700} height={400} className="w-full max-w-2xl" />
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            {gameState === "crashed" && <p className="text-white text-2xl font-bold mb-2">FLEW AWAY!</p>}
            {gameState === "waiting" && <p className="text-gray-400 text-xl animate-pulse">Next round starting...</p>}
            <p className={`text-7xl font-bold ${multiplierColor}`}>{multiplier.toFixed(2)}x</p>
            {cashedOut && gameState === "flying" && <p className="text-green-400 text-lg mt-2 font-medium">Cashed out at {multiplier.toFixed(2)}x!</p>}
          </div>
        </div>
      </div>

      <div className="bg-gray-800 border-t border-gray-700 p-4 flex gap-4 items-center justify-center">
        <div className="flex flex-col gap-2 items-center">
          <div className="flex items-center gap-2">
            <button onClick={() => setBetAmount(a => String(Math.max(1, parseFloat(a) - 1)))} className="bg-gray-700 hover:bg-gray-600 w-8 h-8 rounded text-lg font-bold">-</button>
            <input type="number" value={betAmount} onChange={e => setBetAmount(e.target.value)} className="w-24 text-center bg-gray-700 border border-gray-600 rounded py-1.5 text-white" />
            <button onClick={() => setBetAmount(a => String(parseFloat(a) + 1))} className="bg-gray-700 hover:bg-gray-600 w-8 h-8 rounded text-lg font-bold">+</button>
          </div>
          <div className="flex gap-2 text-xs text-gray-400">
            {[10, 50, 100, 500].map(v => (
              <button key={v} onClick={() => setBetAmount(String(v))} className="hover:text-white">{v}</button>
            ))}
          </div>
        </div>
        <button
          onClick={gameState === "flying" && !cashedOut ? handleCashOut : undefined}
          className={`px-10 py-4 rounded-lg text-lg font-bold transition-all ${gameState === "flying" && !cashedOut ? "bg-green-500 hover:bg-green-400 scale-105 cursor-pointer" : gameState === "waiting" ? "bg-green-700 cursor-pointer hover:bg-green-600" : "bg-gray-600 cursor-not-allowed opacity-60"}`}
        >
          {gameState === "flying" && !cashedOut ? `Cash Out ${(parseFloat(betAmount) * multiplier).toFixed(2)} STT` : cashedOut ? "Cashed Out!" : gameState === "waiting" ? `Bet ${betAmount} STT` : "Wait..."}
        </button>
      </div>
    </div>
  );
}
