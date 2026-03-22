import { useState, useEffect, useRef, useCallback } from "react";

const FAKE_PLAYERS = ["1***4","2***9","1***2","3***7","5***1","2***3","4***8","1***6","7***2","3***5","2***1","6***4","1***9","4***3","2***7","5***6","8***3","3***1","9***5","4***2"];
function randomBet() { return (Math.floor(Math.random()*150)+1)*100; }

async function generateCrashPoint(roundId: number): Promise<number> {
  const combined = "aviator_somnia_house70_" + roundId + "_xK9mP2nQ7";
  const hashBuffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(combined));
  const h = new Uint8Array(hashBuffer);
  const n = ((h[0]<<24)|(h[1]<<16)|(h[2]<<8)|h[3])>>>0;
  const e = 4294967296;
  if(n % 10 < 3) return 1.00;
  const raw = ((100 * e - n) / (e - n)) * 0.97;
  const crash = Math.max(1.01, Math.floor(raw) / 100);
  const h2 = ((h[4]<<24)|(h[5]<<16)|(h[6]<<8)|h[7])>>>0;
  const r = h2 / e;
  if(r < 0.40) return Math.min(crash, 1.50);
  if(r < 0.65) return Math.min(crash, 3.00);
  if(r < 0.85) return Math.min(crash, 10.00);
  if(r < 0.97) return Math.min(crash, 50.00);
  return Math.min(crash, 200.00);
}

let _actx: AudioContext|null = null;
let _engOsc: OscillatorNode|null = null;
let _engGain: GainNode|null = null;
let _soundOn = true;

function getACtx(){
  if(!_actx) _actx = new (window.AudioContext||(window as any).webkitAudioContext)();
  if(_actx.state==="suspended") _actx.resume();
  return _actx;
}
function startEngine(m:number){ if(!_soundOn) return; try{ const ctx=getACtx(); if(!_engOsc){ _engOsc=ctx.createOscillator(); _engGain=ctx.createGain(); const f=ctx.createBiquadFilter(); f.type="bandpass"; f.frequency.value=200; f.Q.value=0.8; _engOsc.connect(f); f.connect(_engGain); _engGain.connect(ctx.destination); _engOsc.type="sawtooth"; _engOsc.frequency.value=80; _engGain.gain.value=0.035; _engOsc.start(); } _engOsc.frequency.setTargetAtTime(80+m*16,ctx.currentTime,0.3); }catch(e){} }
function stopEngine(){ try{ _engOsc?.stop(); _engOsc?.disconnect(); _engOsc=null; _engGain?.disconnect(); _engGain=null; }catch(e){} }
function playCrash(){ if(!_soundOn) return; try{ stopEngine(); const ctx=getACtx(); const o=ctx.createOscillator(),g=ctx.createGain(); o.connect(g); g.connect(ctx.destination); o.type="sine"; o.frequency.setValueAtTime(200,ctx.currentTime); o.frequency.exponentialRampToValueAtTime(40,ctx.currentTime+0.7); g.gain.setValueAtTime(0.5,ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.9); o.start(); o.stop(ctx.currentTime+0.9); }catch(e){} }
function playCashout(m:number){ if(!_soundOn) return; try{ const ctx=getACtx(); const base=Math.min(400+m*50,1000); [base,base*1.25,base*1.5,base*2].forEach((freq,i)=>{ const o=ctx.createOscillator(),g=ctx.createGain(); o.connect(g); g.connect(ctx.destination); o.type="sine"; o.frequency.value=freq; const t=ctx.currentTime+i*0.08; g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(0.15,t+0.02); g.gain.exponentialRampToValueAtTime(0.001,t+0.3); o.start(t); o.stop(t+0.35); }); }catch(e){} }
function playBet(){ if(!_soundOn) return; try{ const ctx=getACtx(),o=ctx.createOscillator(),g=ctx.createGain(); o.connect(g); g.connect(ctx.destination); o.type="sine"; o.frequency.setValueAtTime(600,ctx.currentTime); o.frequency.exponentialRampToValueAtTime(400,ctx.currentTime+0.1); g.gain.setValueAtTime(0.12,ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.12); o.start(); o.stop(ctx.currentTime+0.15); }catch(e){} }
function playTick(){ if(!_soundOn) return; try{ const ctx=getACtx(),o=ctx.createOscillator(),g=ctx.createGain(); o.connect(g); g.connect(ctx.destination); o.type="square"; o.frequency.value=800; g.gain.setValueAtTime(0.06,ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.05); o.start(); o.stop(ctx.currentTime+0.06); }catch(e){} }
function playStart(){ if(!_soundOn) return; try{ const ctx=getACtx(),o=ctx.createOscillator(),g=ctx.createGain(); o.connect(g); g.connect(ctx.destination); o.type="sawtooth"; o.frequency.setValueAtTime(100,ctx.currentTime); o.frequency.exponentialRampToValueAtTime(500,ctx.currentTime+0.4); g.gain.setValueAtTime(0.1,ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.5); o.start(); o.stop(ctx.currentTime+0.5); }catch(e){} }

function cx(p:number,W:number){ return 80+(W-130)*p; }
function cy(p:number,H:number){ return (H-65)-(H*0.72)*Math.pow(p,1.6); }
function cAngle(p:number,W:number,H:number){
  const d=0.003;
  return Math.atan2(cy(Math.min(1,p+d),H)-cy(Math.max(0,p-d),H), cx(Math.min(1,p+d),W)-cx(Math.max(0,p-d),W));
}

interface BetSlot { amount:string; active:boolean; cashedOut:boolean; cashoutMultiplier:number; autoCashout:string; }
interface PBet { name:string; bet:number; cashout:number|null; win:number|null; }
interface Star { x:number; y:number; r:number; op:number; tw:number; }
interface Particle { x:number; y:number; vx:number; vy:number; life:number; color:string; r:number; }

interface AppProps {
  userAccount?: any;
  onPlaceBet?: (amount: string) => Promise<boolean>;
  onCashOut?: (multiplier: number) => Promise<boolean>;
  onShowWallet?: () => void;
  onDeposit?: (amount: string) => Promise<boolean>;
  onWithdraw?: (amount: string) => Promise<boolean>;
  walletLoading?: boolean;
  walletError?: string;
  walletSuccess?: string;
}

export default function App({ userAccount, onShowWallet }: AppProps = {}) {
  const [mult, setMult] = useState(1.0);
  const [gs, setGs] = useState<"waiting"|"flying"|"crashed">("waiting");
  const [slots, setSlots] = useState<BetSlot[]>([
    {amount:"16.00",active:false,cashedOut:false,cashoutMultiplier:0,autoCashout:"0"},
  ]);
  const [history, setHistory] = useState<number[]>([7.74,1.40,1.91,1.48,9.84,17.51,10.12,11.74,9.06,2.20,1.19,3.38,56.15,5.34]);
  const [soundOn, setSoundOn] = useState(true);
  const [showDropdown, setShowDropdown] = useState(false);
  const [tab, setTab] = useState<"all"|"prev"|"top">("all");
  const [pbets, setPbets] = useState<PBet[]>(FAKE_PLAYERS.slice(0,16).map(n=>({name:n,bet:randomBet(),cashout:null,win:null})));
  const [countdown, setCountdown] = useState(5);
  const [roundId, setRoundId] = useState(1);
  const [localBalance, setLocalBalance] = useState(parseFloat(userAccount?.balance||"0"));
  const localBalRef = useRef(parseFloat(userAccount?.balance||"0"));
  const [betFlash, setBetFlash] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const contRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef(0);
  const t0Ref = useRef(0);
  const gsRef = useRef("waiting");
  const mRef = useRef(1.0);
  const slotsRef = useRef(slots);
  const starsRef = useRef<Star[]>([]);
  const partsRef = useRef<Particle[]>([]);
  const tRef = useRef(0);
  const runRef = useRef(false);
  const ivRef = useRef<ReturnType<typeof setInterval>|null>(null);

  useEffect(()=>{ slotsRef.current=slots; },[slots]);
  useEffect(()=>{
    const bal = parseFloat(userAccount?.balance||"0");
    setLocalBalance(bal);
    localBalRef.current = bal;
  },[userAccount?.balance]);

  useEffect(()=>{ _soundOn=soundOn; if(!soundOn){ stopEngine(); try{ if(_actx) _actx.suspend(); }catch(e){} } else { try{ if(_actx) _actx.resume(); }catch(e){} } },[soundOn]);

  function initCanvas(){
    const canvas=canvasRef.current, cont=contRef.current;
    if(!canvas) return {W:800,H:500};
    const W=cont?Math.max(Math.floor(cont.getBoundingClientRect().width),600):800;
    const H=cont?Math.max(Math.floor(cont.getBoundingClientRect().height),400):500;
    if(canvas.width!==W||canvas.height!==H){
      canvas.width=W; canvas.height=H;
      starsRef.current=Array.from({length:120},()=>({x:Math.random()*W,y:Math.random()*H,r:Math.random()*1.3+0.2,op:Math.random()*0.4+0.1,tw:Math.random()*Math.PI*2}));
    }
    return {W,H};
  }

  function spawnP(x:number,y:number,col:string,n:number){
    for(let i=0;i<n;i++){
      const a=Math.random()*Math.PI*2,sp=Math.random()*2.5+0.5;
      partsRef.current.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-1.5,life:1,color:col,r:Math.random()*2+0.5});
    }
    if(partsRef.current.length>150) partsRef.current=partsRef.current.slice(-150);
  }

  function drawScene(m:number,cp:number,state:string){
    const canvas=canvasRef.current; if(!canvas) return;
    const ctx=canvas.getContext("2d"); if(!ctx) return;
    const {W,H}=initCanvas();
    tRef.current+=0.016; const t=tRef.current;
    ctx.clearRect(0,0,W,H);

    // Background
    ctx.fillStyle="#0a0a0f"; ctx.fillRect(0,0,W,H);
    const vg=ctx.createRadialGradient(W/2,H/2,0,W/2,H/2,W*0.8);
    vg.addColorStop(0,"rgba(20,10,40,0.3)"); vg.addColorStop(1,"rgba(0,0,0,0.7)");
    ctx.fillStyle=vg; ctx.fillRect(0,0,W,H);

    // Rays
    ctx.save();
    for(let i=0;i<32;i++){
      const angle=-0.02-(i/31)*(Math.PI*0.9);
      ctx.globalAlpha=(0.03+(i%3)*0.01)*(state==="flying"?1.3:0.8);
      ctx.strokeStyle=state==="crashed"?"rgba(180,30,0,1)":"rgba(180,60,0,1)";
      ctx.lineWidth=14;
      ctx.beginPath(); ctx.moveTo(75,H-60);
      ctx.lineTo(75+Math.cos(angle)*W*3,H-60+Math.sin(angle)*W*3);
      ctx.stroke();
    }
    ctx.restore();

    // Stars
    starsRef.current.forEach(s=>{
      s.tw+=0.018; const op=s.op*(0.3+0.7*Math.sin(s.tw));
      ctx.fillStyle="rgba(255,255,255,"+op+")";
      ctx.beginPath(); ctx.arc(s.x,s.y,Math.max(0.1,s.r),0,Math.PI*2); ctx.fill();
    });

    // Y axis
    ctx.save(); ctx.textAlign="right"; ctx.font="bold 11px Courier New,monospace";
    for(let i=1;i<=4;i++){
      const ay=(H-60)-(H*0.72)*(i/4);
      ctx.fillStyle="rgba(255,120,50,"+(0.4+i*0.06)+")";
      ctx.fillText((i*2)+"x",62,ay+4);
      ctx.strokeStyle="rgba(255,100,30,0.06)"; ctx.lineWidth=0.5; ctx.setLineDash([3,5]);
      ctx.beginPath(); ctx.moveTo(68,ay); ctx.lineTo(W-15,ay); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();

    if(state==="waiting") return;

    const prog=Math.min((m-1)/Math.max(cp-1,0.1),0.88);
    const pts:{x:number,y:number}[]=[];
    for(let i=0;i<=100;i++) pts.push({x:cx((i/100)*prog,W),y:cy((i/100)*prog,H)});
    const last=pts[pts.length-1];

    // Fill
    ctx.beginPath(); ctx.moveTo(pts[0].x,pts[0].y);
    pts.forEach(p=>ctx.lineTo(p.x,p.y));
    ctx.lineTo(last.x,H-60); ctx.lineTo(75,H-60); ctx.closePath();
    const fg=ctx.createLinearGradient(0,H-60,0,last.y);
    if(state==="crashed"){ fg.addColorStop(0,"rgba(200,30,0,0.6)"); fg.addColorStop(1,"rgba(80,0,0,0.03)"); }
    else { fg.addColorStop(0,"rgba(220,80,0,0.55)"); fg.addColorStop(0.4,"rgba(180,50,0,0.2)"); fg.addColorStop(1,"rgba(100,30,0,0.02)"); }
    ctx.fillStyle=fg; ctx.fill();

    // Glow layers
    [{lw:20,a:0.04},{lw:12,a:0.1},{lw:5,a:0.85},{lw:2.5,a:1.0}].forEach(function(item){
      ctx.save(); ctx.globalAlpha=item.a;
      ctx.beginPath(); ctx.moveTo(pts[0].x,pts[0].y);
      pts.forEach(p=>ctx.lineTo(p.x,p.y));
      ctx.strokeStyle=state==="crashed"?"rgb(200,40,0)":"rgb(220,90,10)";
      ctx.lineWidth=item.lw; ctx.lineJoin="round"; ctx.lineCap="round"; ctx.stroke(); ctx.restore();
    });

    // Particles
    partsRef.current=partsRef.current.filter(p=>p.life>0);
    partsRef.current.forEach(p=>{
      p.x+=p.vx; p.y+=p.vy; p.vy+=0.08; p.life-=0.022;
      const pr=Math.max(0.01,p.r*p.life);
      ctx.save(); ctx.globalAlpha=p.life; ctx.fillStyle=p.color;
      ctx.beginPath(); ctx.arc(p.x,p.y,pr,0,Math.PI*2); ctx.fill(); ctx.restore();
    });

    if(state==="crashed"){
      spawnP(last.x,last.y,"#ff4400",3);
      ctx.save(); ctx.translate(last.x,last.y);
      ctx.strokeStyle="#ff3300"; ctx.lineWidth=3;
      ctx.globalAlpha=0.6+Math.sin(t*8)*0.3;
      ctx.beginPath(); ctx.arc(0,0,Math.max(0.1,18+Math.sin(t*6)*5),0,Math.PI*2); ctx.stroke();
      ctx.restore(); return;
    }

    if(Math.random()<0.35) spawnP(last.x-12,last.y,"#ff6600",1);

    // === AIRPLANE ===
    const ang=cAngle(prog,W,H);
    ctx.save(); ctx.translate(last.x,last.y); ctx.rotate(ang);

    // Engine glow
    const eg=ctx.createRadialGradient(-20,0,0,-20,0,35);
    eg.addColorStop(0,"rgba(255,180,50,0.7)"); eg.addColorStop(0.4,"rgba(255,100,0,0.3)"); eg.addColorStop(1,"rgba(255,50,0,0)");
    ctx.fillStyle=eg; ctx.beginPath(); ctx.arc(-20,0,35,0,Math.PI*2); ctx.fill();

    // Flame
    const tl=45+Math.sin(t*12)*8;
    const tg=ctx.createLinearGradient(-18,0,-18-tl,0);
    tg.addColorStop(0,"rgba(255,220,80,1)"); tg.addColorStop(0.2,"rgba(255,140,20,0.8)"); tg.addColorStop(0.5,"rgba(255,80,0,0.4)"); tg.addColorStop(1,"rgba(200,40,0,0)");
    ctx.fillStyle=tg;
    ctx.beginPath(); ctx.moveTo(-16,-5);
    ctx.quadraticCurveTo(-18-tl*0.4,-3+Math.sin(t*8)*2,-18-tl,0);
    ctx.quadraticCurveTo(-18-tl*0.4,3+Math.sin(t*9)*2,-16,5);
    ctx.closePath(); ctx.fill();

    const s=2.0;
    // Fuselage belly
    ctx.fillStyle="#b06010";
    ctx.beginPath(); ctx.moveTo(22*s,0);
    ctx.bezierCurveTo(15*s,3*s,-5*s,5*s,-18*s,4*s);
    ctx.lineTo(-18*s,-4*s);
    ctx.bezierCurveTo(-5*s,-5*s,15*s,-3*s,22*s,0);
    ctx.closePath(); ctx.fill();

    // Fuselage top
    ctx.fillStyle="#f0a020";
    ctx.beginPath(); ctx.moveTo(22*s,0);
    ctx.bezierCurveTo(16*s,-4*s,5*s,-6*s,-5*s,-5*s);
    ctx.lineTo(-18*s,-4*s);
    ctx.bezierCurveTo(-5*s,-5*s,15*s,-3*s,22*s,0);
    ctx.closePath(); ctx.fill();

    // Nose
    ctx.fillStyle="#ffe060";
    ctx.beginPath(); ctx.moveTo(28*s,0);
    ctx.bezierCurveTo(26*s,-2*s,22*s,-3*s,20*s,-2*s);
    ctx.lineTo(20*s,2*s);
    ctx.bezierCurveTo(22*s,3*s,26*s,2*s,28*s,0);
    ctx.closePath(); ctx.fill();

    // Wings
    ctx.fillStyle="#d08010";
    ctx.beginPath(); ctx.moveTo(8*s,-4*s); ctx.lineTo(2*s,-22*s); ctx.lineTo(-8*s,-20*s); ctx.lineTo(-14*s,-16*s); ctx.lineTo(-10*s,-4*s); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#f0b030";
    ctx.beginPath(); ctx.moveTo(6*s,-4*s); ctx.lineTo(2*s,-20*s); ctx.lineTo(-4*s,-18*s); ctx.lineTo(-6*s,-4*s); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#d08010";
    ctx.beginPath(); ctx.moveTo(8*s,4*s); ctx.lineTo(2*s,22*s); ctx.lineTo(-8*s,20*s); ctx.lineTo(-14*s,16*s); ctx.lineTo(-10*s,4*s); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#f0b030";
    ctx.beginPath(); ctx.moveTo(6*s,4*s); ctx.lineTo(2*s,20*s); ctx.lineTo(-4*s,18*s); ctx.lineTo(-6*s,4*s); ctx.closePath(); ctx.fill();

    // Tail
    ctx.fillStyle="#e09020";
    ctx.beginPath(); ctx.moveTo(-12*s,-4*s); ctx.lineTo(-20*s,-16*s); ctx.lineTo(-22*s,-14*s); ctx.lineTo(-19*s,-4*s); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#d08015";
    ctx.beginPath(); ctx.moveTo(-14*s,-3*s); ctx.lineTo(-22*s,-11*s); ctx.lineTo(-24*s,-9*s); ctx.lineTo(-19*s,-3*s); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-14*s,3*s); ctx.lineTo(-22*s,11*s); ctx.lineTo(-24*s,9*s); ctx.lineTo(-19*s,3*s); ctx.closePath(); ctx.fill();

    // Cockpit
    ctx.fillStyle="#88ccff";
    ctx.beginPath(); ctx.ellipse(14*s,-2*s,5*s,3.5*s,-0.15,0,Math.PI*2); ctx.fill();
    ctx.fillStyle="rgba(255,255,255,0.65)";
    ctx.beginPath(); ctx.ellipse(15.5*s,-3*s,2*s,1.4*s,-0.3,0,Math.PI*2); ctx.fill();
    ctx.fillStyle="#77bbee";
    ctx.beginPath(); ctx.ellipse(8*s,-3*s,2.5*s,2*s,-0.1,0,Math.PI*2); ctx.fill();

    ctx.restore();

    if(m>3){
      ctx.save(); ctx.globalAlpha=Math.min((m-3)/12,0.18);
      for(let i=0;i<12;i++){
        const lx=last.x-20-Math.random()*100,ly=last.y-20+Math.random()*40,ll=10+Math.random()*35;
        ctx.strokeStyle="#ff9933"; ctx.lineWidth=0.5;
        ctx.beginPath(); ctx.moveTo(lx,ly); ctx.lineTo(lx-ll,ly); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function checkAuto(m:number){
    slotsRef.current.forEach((slot,idx)=>{
      if(slot.active&&!slot.cashedOut&&slot.autoCashout!=="0"){
        const tgt=parseFloat(slot.autoCashout);
        if(!isNaN(tgt)&&tgt>1&&m>=tgt) doCheckout(idx,m);
      }
    });
  }

  const doCheckout=useCallback((idx:number,m:number)=>{
    setSlots(prev=>{
      const u=[...prev];
      if(!u[idx].active||u[idx].cashedOut) return prev;
      const co=parseFloat(m.toFixed(2));
      u[idx]={...u[idx],cashedOut:true,cashoutMultiplier:co};

      playCashout(co);
      return u;
    });
  },[]);

  function killGame(){
    runRef.current=false;
    cancelAnimationFrame(rafRef.current);
    if(ivRef.current){ clearInterval(ivRef.current); ivRef.current=null; }
    stopEngine();
  }

  function startCountdown(nextId:number){
    killGame();
    gsRef.current="waiting"; setGs("waiting");
    setMult(1.0); mRef.current=1.0; partsRef.current=[];
    setSlots(prev=>prev.map(s=>({...s,active:false,cashedOut:false,cashoutMultiplier:0,amount:s.amount})));
    setPbets(FAKE_PLAYERS.slice(0,16).map(n=>({name:n,bet:randomBet(),cashout:null,win:null})));
    let c=5; setCountdown(c);
    ivRef.current=setInterval(()=>{ c--; setCountdown(c); playTick(); if(c<=0){ clearInterval(ivRef.current!); ivRef.current=null; startRound(nextId); }},1000);
  }

  async function startRound(rid:number){
    const cp=await generateCrashPoint(rid);
    gsRef.current="flying"; setGs("flying"); setRoundId(rid);
    t0Ref.current=Date.now(); runRef.current=true;
    initCanvas(); playStart();
    // Reset slots but keep amount, dont touch balance (already deducted on bet)
    setSlots(prev=>prev.map(s=>{
      if(s.active && !s.cashedOut) {
        // Lost - balance already deducted, just reset
        return {...s,active:false,cashedOut:false,cashoutMultiplier:0};
      }
      return {...s,cashedOut:false,cashoutMultiplier:0};
    }));

    function loop(){
      if(!runRef.current) return;
      const elapsed=(Date.now()-t0Ref.current)/1000;
      const m=parseFloat(Math.pow(Math.E,0.07*elapsed).toFixed(2));
      mRef.current=m; setMult(m);
      startEngine(m); drawScene(m,cp,"flying"); checkAuto(m);
      setPbets(prev=>prev.map(p=>{ if(!p.cashout&&Math.random()<.003&&m>1.15){ const co=parseFloat(m.toFixed(2)); return {...p,cashout:co,win:Math.round(p.bet*co)}; } return p; }));
      if(m>=cp||m>200){
        runRef.current=false; stopEngine();
        gsRef.current="crashed"; setGs("crashed");
        playCrash(); drawScene(m,cp,"crashed");
        setHistory(prev=>[m,...prev.slice(0,49)]);
        setSlots(prev=>prev.map(s=>({...s,active:false})));
        setTimeout(()=>startCountdown(rid+1),3000);
        return;
      }
      rafRef.current=requestAnimationFrame(loop);
    }
    loop();
  }

  useEffect(()=>{ const timer=setTimeout(()=>{ initCanvas(); startCountdown(1); },150); return ()=>{ clearTimeout(timer); killGame(); }; },[]);
  useEffect(()=>{ const r=()=>initCanvas(); window.addEventListener("resize",r); return ()=>window.removeEventListener("resize",r); },[]);

  function handleSlot(idx:number){
    const slot=slots[idx];
    if(gs==="waiting"){
      const betAmt = parseFloat(slot.amount);
      if(!slot.active) {
        // Placing bet - check balance
        if(localBalRef.current < betAmt) {
          setError("Insufficient balance! Please deposit more STT.");
          setTimeout(()=>setError(""),3000);
          return;
        }
        // Deduct immediately
        localBalRef.current -= betAmt;
        setLocalBalance(localBalRef.current);
        playBet();
        setBetFlash(true);
        setTimeout(()=>setBetFlash(false), 1000);
        setSlots(prev=>{const u=[...prev];u[idx]={...u[idx],active:true};return u;});
      } else {
        // Cancelling bet - refund
        localBalRef.current += betAmt;
        setLocalBalance(localBalRef.current);
        setSlots(prev=>{const u=[...prev];u[idx]={...u[idx],active:false};return u;});
      }
    } else if(gs==="flying"&&slot.active&&!slot.cashedOut){
      doCheckout(idx,mRef.current);
    }
  }
  
  const [error, setError] = useState("");

  function hc(h:number){
    if(h>=10) return {bg:"rgba(240,185,11,.18)",color:"#f0b90b",border:"1px solid rgba(240,185,11,.35)"};
    if(h>=2)  return {bg:"rgba(14,203,129,.13)",color:"#0ecb81",border:"1px solid rgba(14,203,129,.3)"};
    return {bg:"rgba(255,255,255,.06)",color:"#848e9c",border:"1px solid rgba(255,255,255,.1)"};
  }

  const mc=mult>=10?"#f0b90b":mult>=5?"#0ecb81":mult>=2?"#e8f0fe":"#ffffff";
  const mg=mult>=10?"0 0 50px rgba(240,185,11,.6)":mult>=5?"0 0 35px rgba(14,203,129,.5)":"none";
  const BG="#0d0d12",BG2="#161a1e",BG3="#1e2329",BORDER="#2b3139",Y="#f0b90b",GR="#0ecb81",TX="#eaecef",TX2="#848e9c";

  return (
    <div style={{background:BG,height:"100vh",display:"flex",flexDirection:"column",fontFamily:"'Segoe UI',sans-serif",color:TX,overflow:"hidden"}}>

      {/* TOP BAR */}
      <div style={{background:BG2,borderBottom:"1px solid "+BORDER,padding:"6px 16px",display:"flex",alignItems:"center",justifyContent:"space-between",flexShrink:0,position:"relative",zIndex:100}}>
        <span style={{color:Y,fontWeight:"bold",fontSize:22,fontStyle:"italic",textShadow:"0 0 15px rgba(240,185,11,.4)",letterSpacing:1}}>✈ Aviator</span>
        <div style={{fontSize:10,color:TX2,letterSpacing:2}}>ROUND #{roundId}</div>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <button onClick={()=>setSoundOn(p=>!p)} style={{background:BG3,border:"1px solid "+(soundOn?Y:BORDER),color:soundOn?Y:TX2,padding:"5px 10px",borderRadius:6,cursor:"pointer",fontSize:18,lineHeight:1}}>
            {soundOn?"🔊":"🔇"}
          </button>
          {userAccount?.exists ? (
            <div style={{position:"relative"}}>
              <button onClick={()=>setShowDropdown(p=>!p)} style={{background:BG3,border:"1px solid "+Y,color:TX,padding:"6px 14px",borderRadius:8,cursor:"pointer",fontSize:12,fontWeight:600,display:"flex",alignItems:"center",gap:8,minWidth:180}}>
                <span style={{color:Y}}>@{userAccount.username}</span>
                <span style={{color:GR,fontSize:11,marginLeft:"auto"}}>{localBalance.toFixed(4)} STT</span>
                <span style={{color:TX2,fontSize:10}}>{showDropdown?"▲":"▼"}</span>
              </button>
              {showDropdown&&(
                <div style={{position:"absolute",right:0,top:"calc(100% + 6px)",background:BG2,border:"1px solid "+BORDER,borderRadius:12,minWidth:270,boxShadow:"0 8px 32px rgba(0,0,0,0.6)",zIndex:9999}}>
                  <div style={{padding:"14px",borderBottom:"1px solid "+BORDER,background:BG3,borderRadius:"12px 12px 0 0"}}>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
                      <div>
                        <p style={{color:Y,fontWeight:"bold",fontSize:15,margin:"0 0 2px"}}>@{userAccount.username}</p>
                        <p style={{color:TX2,fontSize:10,margin:0}}>{userAccount.walletAddress?.slice(0,6)}...{userAccount.walletAddress?.slice(-4)}</p>
                      </div>
                      <div style={{textAlign:"right"}}>
                        <p style={{color:TX2,fontSize:10,margin:"0 0 2px"}}>Game Balance</p>
                        <p style={{color:GR,fontWeight:"bold",fontSize:18,margin:0}}>{localBalance.toFixed(4)} STT</p>
                      </div>
                    </div>
                    <div style={{display:"flex",gap:6}}>
                      <div style={{flex:1,background:BG2,borderRadius:6,padding:"6px",textAlign:"center"}}>
                        <p style={{color:TX2,fontSize:9,margin:"0 0 2px"}}>Wallet</p>
                        <p style={{color:TX,fontSize:11,fontWeight:600,margin:0}}>{userAccount.walletBalance} STT</p>
                      </div>
                      <div style={{flex:1,background:BG2,borderRadius:6,padding:"6px",textAlign:"center"}}>
                        <p style={{color:TX2,fontSize:9,margin:"0 0 2px"}}>Total Won</p>
                        <p style={{color:GR,fontSize:11,fontWeight:600,margin:0}}>{userAccount.totalWon} STT</p>
                      </div>
                      <div style={{flex:1,background:BG2,borderRadius:6,padding:"6px",textAlign:"center"}}>
                        <p style={{color:TX2,fontSize:9,margin:"0 0 2px"}}>Bets</p>
                        <p style={{color:TX,fontSize:11,fontWeight:600,margin:0}}>{userAccount.totalBets}</p>
                      </div>
                    </div>
                  </div>
                  <div style={{padding:"8px"}}>
                    <button onClick={()=>{setShowDropdown(false);onShowWallet&&onShowWallet();}} style={{width:"100%",background:"transparent",border:"none",color:TX,padding:"10px 14px",borderRadius:8,cursor:"pointer",fontSize:13,textAlign:"left",display:"flex",alignItems:"center",gap:10}}>
                      <span>⬇</span><span>Deposit STT</span>
                    </button>
                    <button onClick={()=>{setShowDropdown(false);onShowWallet&&onShowWallet();}} style={{width:"100%",background:"transparent",border:"none",color:TX,padding:"10px 14px",borderRadius:8,cursor:"pointer",fontSize:13,textAlign:"left",display:"flex",alignItems:"center",gap:10}}>
                      <span>⬆</span><span>Withdraw STT</span>
                    </button>
                    <div style={{borderTop:"1px solid "+BORDER,margin:"4px 0"}}/>
                    <button onClick={()=>{setShowDropdown(false);window.location.reload();}} style={{width:"100%",background:"transparent",border:"none",color:"#ff6b6b",padding:"10px 14px",borderRadius:8,cursor:"pointer",fontSize:13,textAlign:"left",display:"flex",alignItems:"center",gap:10}}>
                      <span>🔌</span><span>Disconnect</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ):(
            <button onClick={()=>onShowWallet&&onShowWallet()} style={{background:"linear-gradient(135deg,"+Y+",#e0a800)",color:"#161a1e",border:"none",padding:"7px 16px",borderRadius:8,cursor:"pointer",fontSize:12,fontWeight:700}}>
              🔗 Connect Wallet
            </button>
          )}
        </div>
      </div>

      {/* HISTORY */}
      <div style={{background:BG2,borderBottom:"1px solid "+BORDER,padding:"5px 14px",display:"flex",gap:5,overflowX:"auto",flexShrink:0,alignItems:"center"}}>
        {history.map((h,i)=>{const c=hc(h);return(
          <span key={i} style={{padding:"3px 10px",borderRadius:20,fontSize:11,fontWeight:700,whiteSpace:"nowrap",background:c.bg,color:c.color,border:c.border,cursor:"pointer"}}>{h.toFixed(2)}x</span>
        );})}
      </div>

      {/* MAIN */}
      <div style={{display:"flex",flex:1,minHeight:0,overflow:"hidden"}}>

        {/* LEFT PANEL */}
        <div style={{width:250,background:BG2,borderRight:"1px solid "+BORDER,display:"flex",flexDirection:"column",flexShrink:0}}>
          <div style={{display:"flex",borderBottom:"1px solid "+BORDER,flexShrink:0}}>
            {(["all","prev","top"] as const).map(t=>(
              <button key={t} onClick={()=>setTab(t)} style={{flex:1,padding:"9px 4px",background:tab===t?BG3:"transparent",color:tab===t?TX:TX2,border:"none",cursor:"pointer",fontSize:11,fontWeight:tab===t?600:400,borderBottom:tab===t?"2px solid "+Y:"2px solid transparent"}}>
                {t==="all"?"All Bets":t==="prev"?"Previous":"Top"}
              </button>
            ))}
          </div>
          <div style={{display:"flex",padding:"5px 10px",color:TX2,fontSize:10,borderBottom:"1px solid "+BORDER,flexShrink:0}}>
            <span style={{flex:1.3}}>Player</span><span style={{flex:1,textAlign:"center"}}>Bet</span>
            <span style={{flex:.7,textAlign:"center"}}>X</span><span style={{flex:1,textAlign:"right"}}>Win</span>
          </div>
          <div style={{overflowY:"auto",flex:1}}>
            {pbets.map((p,i)=>(
              <div key={i} style={{display:"flex",padding:"5px 10px",borderBottom:"1px solid rgba(43,49,57,.5)",background:p.cashout?"rgba(14,203,129,.05)":"transparent",alignItems:"center",transition:"background .3s"}}>
                <div style={{display:"flex",alignItems:"center",gap:6,flex:1.3}}>
                  <div style={{width:22,height:22,borderRadius:"50%",background:"linear-gradient(135deg,hsl("+(((i*47+30)%360))+",65%,50%),hsl("+(((i*47+70)%360))+",55%,38%))",display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,fontWeight:"bold",flexShrink:0,color:"white"}}>{i+1}</div>
                  <span style={{color:TX,fontSize:11}}>{p.name}</span>
                </div>
                <span style={{flex:1,textAlign:"center",color:TX2,fontSize:11}}>{p.bet.toLocaleString()}</span>
                <span style={{flex:.7,textAlign:"center",color:p.cashout?GR:TX2,fontWeight:p.cashout?700:400,fontSize:11}}>{p.cashout?p.cashout+"x":"—"}</span>
                <span style={{flex:1,textAlign:"right",color:p.win?GR:TX2,fontSize:11}}>{p.win?p.win.toLocaleString():"—"}</span>
              </div>
            ))}
          </div>
        </div>

        {/* CANVAS */}
        <div ref={contRef} style={{flex:1,position:"relative",overflow:"hidden",minHeight:"300px"}}>
          <canvas ref={canvasRef} style={{position:"absolute",top:0,left:0,width:"100%",height:"100%",display:"block"}}/>
          <div style={{position:"absolute",inset:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",pointerEvents:"none"}}>
            {gs==="crashed"&&(
              <div style={{textAlign:"center",animation:"crashIn .3s ease"}}>
                <p style={{color:"#ff6b6b",fontSize:18,fontWeight:700,margin:"0 0 4px",letterSpacing:4}}>FLEW AWAY!</p>
                <p style={{color:"#ff3333",fontSize:76,fontWeight:"bold",margin:0,textShadow:"0 0 40px rgba(255,50,50,.7)",letterSpacing:-2}}>{mult.toFixed(2)}x</p>
              </div>
            )}
            {gs==="waiting"&&(
              <div style={{textAlign:"center"}}>
                <div style={{width:72,height:72,borderRadius:"50%",border:"2px solid rgba(240,185,11,.4)",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 10px",boxShadow:"0 0 25px rgba(240,185,11,.2)",background:"rgba(240,185,11,.07)"}}>
                  <span style={{color:Y,fontSize:28,fontWeight:"bold"}}>{countdown}</span>
                </div>
                <p style={{color:TX2,fontSize:13,margin:"0 0 4px",letterSpacing:3}}>NEXT ROUND IN</p>
                <p style={{color:TX2,fontSize:11,margin:0,letterSpacing:2,opacity:.5}}>PLACE YOUR BETS</p>
              </div>
            )}
            {gs==="flying"&&(
              <div style={{textAlign:"center"}}>
                <p style={{color:mc,fontSize:mult>=10?84:76,fontWeight:"bold",margin:0,textShadow:mg,letterSpacing:-2,transition:"color .3s"}}>{mult.toFixed(2)}x</p>
                {mult>=5&&<p style={{color:Y,fontSize:12,margin:"4px 0 0",letterSpacing:3,fontWeight:600,animation:"pulse .5s infinite alternate"}}>🔥 ON FIRE!</p>}
                {mult>=10&&<p style={{color:GR,fontSize:11,margin:"2px 0 0",letterSpacing:2}}>🚀 MOON SHOT!</p>}
              </div>
            )}
            {slots.map((s,i)=>s.cashedOut&&gs==="flying"&&(
              <div key={i} style={{background:"rgba(14,203,129,.92)",padding:"8px 20px",borderRadius:10,marginTop:8,textAlign:"center",boxShadow:"0 0 20px rgba(14,203,129,.4)"}}>
                <p style={{margin:0,fontWeight:700,fontSize:13,color:"#051a0e"}}>Cashed out @ {s.cashoutMultiplier.toFixed(2)}x</p>
                <p style={{margin:"2px 0 0",fontSize:11,color:"#051a0e",opacity:.8}}>+{(parseFloat(s.amount)*s.cashoutMultiplier).toFixed(2)} STT</p>
              </div>
            ))}
          </div>
          {betFlash && (
            <div style={{position:"absolute",inset:0,background:"rgba(240,185,11,0.12)",borderRadius:4,animation:"betFlashAnim 0.8s ease",pointerEvents:"none",display:"flex",alignItems:"center",justifyContent:"center"}}>
              <div style={{background:"rgba(240,185,11,0.9)",color:"#161a1e",padding:"8px 24px",borderRadius:20,fontSize:14,fontWeight:"bold",boxShadow:"0 0 30px rgba(240,185,11,0.6)"}}>
                ✓ BET PLACED!
              </div>
            </div>
          )}
          <div style={{position:"absolute",bottom:8,left:14,fontSize:10,color:TX2,display:"flex",alignItems:"center",gap:5,opacity:.5}}>
            <span style={{width:5,height:5,borderRadius:"50%",background:GR,display:"inline-block",boxShadow:"0 0 4px "+GR}}></span>
            Provably Fair · Somnia Blockchain · Round #{roundId}
          </div>
        </div>
      </div>

      {error && (
        <div style={{position:"fixed",top:80,left:"50%",transform:"translateX(-50%)",background:"rgba(255,50,50,0.95)",color:"white",padding:"10px 24px",borderRadius:10,fontSize:13,fontWeight:600,zIndex:9999,boxShadow:"0 4px 20px rgba(255,0,0,0.4)"}}>
          ⚠ {error}
        </div>
      )}
      {/* BET PANEL */}
      <div style={{background:BG2,borderTop:"1px solid "+BORDER,padding:"10px 16px",display:"flex",gap:12,alignItems:"center",justifyContent:"center",flexShrink:0}}>
        {slots.map((slot,idx)=>(
          <div key={idx} style={{display:"flex",gap:10,alignItems:"center"}}>
            <div style={{background:BG,border:"1px solid "+(slot.active?Y:BORDER),borderRadius:10,padding:"10px 14px",display:"flex",flexDirection:"column",gap:7,minWidth:210,transition:"border .2s",boxShadow:slot.active?"0 0 14px rgba(240,185,11,.18)":"none"}}>
              <div style={{display:"flex",gap:4,alignItems:"center"}}>
                <button style={{background:BG3,border:"1px solid "+BORDER,color:TX,padding:"4px 10px",borderRadius:5,cursor:"pointer",fontSize:11,fontWeight:600}}>Bet</button>
                <button style={{background:"transparent",border:"none",color:TX2,padding:"4px 8px",fontSize:11,cursor:"pointer"}}>Auto</button>
                {slot.active&&<span style={{marginLeft:"auto",fontSize:9,color:Y,fontWeight:700,letterSpacing:1}}>● ACTIVE</span>}
              </div>
              <div style={{display:"flex",alignItems:"center",gap:7}}>
                <button onClick={()=>setSlots(prev=>{const u=[...prev];u[idx]={...u[idx],amount:String(Math.max(1,parseFloat(u[idx].amount)-1).toFixed(2))};return u;})} style={{background:BG3,border:"1px solid "+BORDER,color:TX,width:28,height:28,borderRadius:6,cursor:"pointer",fontSize:18,display:"flex",alignItems:"center",justifyContent:"center"}}>−</button>
                <input type="number" value={slot.amount} onChange={e=>setSlots(prev=>{const u=[...prev];u[idx]={...u[idx],amount:e.target.value};return u;})} style={{flex:1,textAlign:"center",background:BG3,border:"1px solid "+BORDER,color:TX,padding:"6px 4px",borderRadius:6,fontSize:15,fontWeight:700,outline:"none"}}/>
                <button onClick={()=>setSlots(prev=>{const u=[...prev];u[idx]={...u[idx],amount:String((parseFloat(u[idx].amount)+1).toFixed(2))};return u;})} style={{background:BG3,border:"1px solid "+BORDER,color:TX,width:28,height:28,borderRadius:6,cursor:"pointer",fontSize:18,display:"flex",alignItems:"center",justifyContent:"center"}}>+</button>
              </div>
              <div style={{display:"flex",gap:4}}>
                {[64,160,320,1600].map(v=>(
                  <button key={v} onClick={()=>setSlots(prev=>{const u=[...prev];u[idx]={...u[idx],amount:v.toFixed(2)};return u;})} style={{flex:1,background:BG3,border:"1px solid "+BORDER,color:TX2,padding:"3px 0",borderRadius:5,cursor:"pointer",fontSize:10,fontWeight:600}}>{v}</button>
                ))}
              </div>
              <div style={{display:"flex",alignItems:"center",gap:6}}>
                <span style={{fontSize:10,color:TX2,whiteSpace:"nowrap"}}>Auto @</span>
                <input type="number" placeholder="2.00" value={slot.autoCashout==="0"?"":slot.autoCashout} onChange={e=>setSlots(prev=>{const u=[...prev];u[idx]={...u[idx],autoCashout:e.target.value||"0"};return u;})} style={{flex:1,background:BG3,border:"1px solid "+BORDER,color:TX,padding:"3px 6px",borderRadius:4,fontSize:10,outline:"none"}}/>
                <span style={{fontSize:10,color:TX2}}>x</span>
              </div>
            </div>
            <button onClick={()=>handleSlot(idx)} style={{
              padding:"14px 20px",borderRadius:10,fontSize:13,fontWeight:"bold",border:"none",
              cursor:(gs==="flying"&&slot.active&&!slot.cashedOut)||gs==="waiting"?"pointer":"default",
              minWidth:165,transition:"all .15s",textAlign:"center",
              background:slot.cashedOut?"rgba(14,203,129,.12)":gs==="flying"&&slot.active&&!slot.cashedOut?GR:gs==="waiting"?Y:BG3,
              color:slot.cashedOut?GR:gs==="flying"&&slot.active&&!slot.cashedOut?"#051a0e":gs==="waiting"?"#161a1e":TX2,
              boxShadow:gs==="flying"&&slot.active&&!slot.cashedOut?"0 0 25px rgba(14,203,129,.45)":gs==="waiting"?"0 0 18px rgba(240,185,11,.35)":"none",
              transform:gs==="flying"&&slot.active&&!slot.cashedOut?"scale(1.04)":"scale(1)",
            }}>
              {slot.cashedOut?(<div><div style={{fontSize:10,opacity:.8,letterSpacing:1}}>✓ CASHED OUT</div><div style={{fontSize:15,fontWeight:800}}>+{(parseFloat(slot.amount)*slot.cashoutMultiplier).toFixed(2)}</div><div style={{fontSize:10,opacity:.65}}>@ {slot.cashoutMultiplier.toFixed(2)}x</div></div>
              ):gs==="flying"&&slot.active?(<div><div style={{fontSize:10,opacity:.85,letterSpacing:1}}>CASH OUT</div><div style={{fontSize:16,fontWeight:800}}>{(parseFloat(slot.amount)*mult).toFixed(2)} STT</div></div>
              ):gs==="waiting"?(<div><div style={{fontSize:10,opacity:.8,letterSpacing:1}}>PLACE BET</div><div style={{fontSize:14,fontWeight:700}}>{slot.amount} STT</div></div>
              ):(<div style={{fontSize:12,letterSpacing:1}}>WAIT...</div>)}
            </button>
          </div>
        ))}
      </div>

      <style>{`
        @keyframes crashIn{from{opacity:0;transform:scale(1.15)}to{opacity:1;transform:scale(1)}}
        @keyframes betFlashAnim{0%{opacity:0}20%{opacity:1}80%{opacity:1}100%{opacity:0}}
        @keyframes pulse{from{opacity:.7}to{opacity:1}}
        *{box-sizing:border-box}
        html,body{overflow:hidden;height:100%;margin:0;padding:0}
        ::-webkit-scrollbar{width:4px}
        ::-webkit-scrollbar-track{background:#161a1e}
        ::-webkit-scrollbar-thumb{background:#2b3139;border-radius:2px}
        input[type=number]::-webkit-outer-spin-button,
        input[type=number]::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
        input[type=number]{-moz-appearance:textfield}
      `}</style>
    </div>
  );
}
