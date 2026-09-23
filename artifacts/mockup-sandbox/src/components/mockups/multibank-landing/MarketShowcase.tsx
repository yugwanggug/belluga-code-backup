import { useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  ChevronDown,
  Clock3,
  Headphones,
  Menu,
  ShieldCheck,
  X,
} from "lucide-react";

type Market = {
  name: string;
  symbol: string;
  value: string;
  change: string;
  positive: boolean;
  accent: string;
  pulse: number[];
};

const markets: Market[] = [
  { name: "NASDAQ 100", symbol: "NAS100", value: "18,642.40", change: "+0.84%", positive: true, accent: "#c9a96b", pulse: [16, 22, 18, 30, 26, 38, 34, 46, 42, 54] },
  { name: "S&P 500", symbol: "US500", value: "5,742.15", change: "+0.31%", positive: true, accent: "#86a8ca", pulse: [26, 22, 30, 24, 38, 34, 39, 45, 40, 44] },
  { name: "Hang Seng", symbol: "HK50", value: "23,378.91", change: "-0.42%", positive: false, accent: "#c17d76", pulse: [46, 40, 42, 35, 38, 29, 33, 24, 30, 20] },
  { name: "KOSPI", symbol: "KOR200", value: "2,671.52", change: "+0.67%", positive: true, accent: "#9bbd9b", pulse: [18, 26, 22, 27, 35, 32, 41, 37, 47, 51] },
  { name: "DAX", symbol: "GER40", value: "19,463.10", change: "+0.18%", positive: true, accent: "#b2a8c7", pulse: [21, 24, 20, 28, 26, 32, 31, 34, 39, 37] },
  { name: "Nikkei 225", symbol: "JPN225", value: "38,723.19", change: "-0.16%", positive: false, accent: "#d2a58b", pulse: [42, 39, 43, 37, 40, 33, 36, 31, 34, 29] },
];

function Sparkline({ values, color }: { values: number[]; color: string }) {
  const points = values.map((value, index) => `${(index / (values.length - 1)) * 100},${60 - value}`).join(" ");
  return (
    <svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true" className="market-sparkline">
      <polyline points={points} fill="none" stroke={color} strokeWidth="2.2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function MarketCard({ market, selected, onSelect }: { market: Market; selected: boolean; onSelect: () => void }) {
  return (
    <button className={`market-card ${selected ? "market-card-selected" : ""}`} onClick={onSelect} aria-pressed={selected}>
      <div className="card-topline">
        <span className="market-symbol">{market.symbol}</span>
        <span className={market.positive ? "positive" : "negative"}>{market.change}</span>
      </div>
      <div className="card-name">{market.name}</div>
      <div className="card-bottomline">
        <strong>{market.value}</strong>
        <Sparkline values={market.pulse} color={market.accent} />
      </div>
    </button>
  );
}

export function MarketShowcase() {
  const [selectedSymbol, setSelectedSymbol] = useState("NAS100");
  const [menuOpen, setMenuOpen] = useState(false);
  const [duration, setDuration] = useState<"3분" | "5분">("3분");
  const [noticeOpen, setNoticeOpen] = useState(false);
  const selected = useMemo(() => markets.find((market) => market.symbol === selectedSymbol) ?? markets[0], [selectedSymbol]);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    setMenuOpen(false);
  };

  return (
    <div className="market-page">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Space+Mono:wght@400;700&display=swap');
        :root { color-scheme: dark; }
        * { box-sizing: border-box; }
        html { scroll-behavior: smooth; }
        body { margin: 0; background: #07131f; }
        button { font: inherit; }
        .market-page { --ink: #081522; --navy: #071c2b; --panel: #102d3d; --line: rgba(190,213,220,.18); --gold: #c9a96b; --mist: #c4d3d6; min-height: 100vh; overflow: hidden; background: var(--ink); color: #eef4f2; font-family: 'DM Sans', sans-serif; }
        .market-page:after { content:""; position:fixed; inset:0; pointer-events:none; opacity:.07; background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.26'/%3E%3C/svg%3E"); z-index:20; }
        .utility { height: 34px; border-bottom:1px solid rgba(207,224,225,.12); background:#06131e; color:#81969d; display:flex; justify-content:space-between; align-items:center; padding:0 clamp(18px,4vw,64px); font:10px 'Space Mono', monospace; letter-spacing:.1em; }
        .utility-right { display:flex; gap:22px; }
        .nav { height:76px; position:absolute; z-index:10; top:34px; left:0; right:0; display:flex; align-items:center; justify-content:space-between; padding:0 clamp(18px,4vw,64px); border-bottom:1px solid rgba(235,245,244,.15); background:linear-gradient(180deg,rgba(2,12,20,.88),rgba(2,12,20,.28)); backdrop-filter:blur(9px); }
        .logo { width:187px; height:auto; }
        .nav-links { display:flex; align-items:center; gap:30px; margin-left:auto; margin-right:36px; }
        .nav-links button, .nav-action { color:#c6d4d5; border:0; background:none; font-size:13px; cursor:pointer; transition:color .2s ease; }
        .nav-links button:hover, .nav-action:hover { color:var(--gold); }
        .nav-cta { border:1px solid rgba(201,169,107,.7); color:#e3c992; padding:11px 17px; background:rgba(201,169,107,.08); cursor:pointer; letter-spacing:.02em; }
        .nav-cta:hover { background:var(--gold); color:#081522; }
        .menu-button { display:none; border:0; background:none; color:white; }
        .hero { position:relative; min-height:700px; display:flex; align-items:flex-start; justify-content:center; padding:182px clamp(18px,7vw,112px) 92px; isolation:isolate; text-align:center; }
        .hero-bg { position:absolute; inset:0; z-index:-2; width:100%; height:100%; object-fit:cover; object-position:center; }
        .hero:before { content:""; position:absolute; inset:0; z-index:-1; background:linear-gradient(180deg,rgba(4,13,29,.9) 0%,rgba(4,13,29,.55) 38%,rgba(4,13,29,.1) 67%,rgba(7,19,31,.58) 100%); }
        .hero-content { width:min(820px,100%); animation:rise .8s ease both; }
        .hero h1 { margin:0 auto 21px; max-width:820px; font-size:clamp(36px,4.2vw,58px); line-height:1.08; letter-spacing:-.045em; font-weight:700; color:#fff; text-shadow:0 2px 22px rgba(0,0,0,.28); }
        .hero h1 em { color:#fff; font-style:normal; }
        .hero h1 .hero-highlight { background:linear-gradient(90deg,#377dff 0%,#1f65ff 48%,#2dd2dc 100%); -webkit-background-clip:text; background-clip:text; color:transparent; }
        .hero-copy { max-width:640px; margin:0 auto; color:#fff; font-size:18px; font-weight:600; line-height:1.5; text-shadow:0 2px 14px rgba(0,0,0,.45); }
        .hero-actions { display:flex; justify-content:center; align-items:center; gap:12px; margin-top:70px; }
        .hero-actions button { min-width:245px; min-height:50px; font-size:14px; font-weight:600; cursor:pointer; transition:transform .2s,filter .2s,box-shadow .2s,border-color .2s; }
        .primary { border:1px solid rgba(77,154,255,.9); background:linear-gradient(90deg,#397bff 0%,#2e88ff 48%,#46d4d0 100%); color:#fff; box-shadow:0 9px 28px rgba(46,128,255,.2); }
        .primary:hover { transform:translateY(-2px); filter:brightness(1.08); box-shadow:0 12px 34px rgba(46,128,255,.34); }
        .secondary { border:1px solid #3476c8; color:#dbeaff; background:rgba(5,20,43,.42); box-shadow:inset 0 0 0 1px rgba(60,119,212,.08); }
        .secondary:hover { transform:translateY(-2px); border-color:#48c6dd; background:rgba(20,60,110,.35); }
        .hero-foot { position:absolute; right:clamp(18px,7vw,112px); bottom:60px; display:flex; gap:32px; color:#9db2b5; font:10px 'Space Mono',monospace; letter-spacing:.12em; }
        .hero-foot span { display:flex; gap:8px; align-items:center; }
        .live-dot { width:6px; height:6px; background:#9bbd9b; border-radius:50%; box-shadow:0 0 0 5px rgba(155,189,155,.12); }
        .section { padding:94px clamp(18px,7vw,112px); }
        .section-header { display:flex; justify-content:space-between; align-items:end; gap:30px; margin-bottom:32px; }
        .kicker { color:#8da4a9; font:10px 'Space Mono',monospace; letter-spacing:.17em; }
        .section h2 { margin:13px 0 0; font-size:clamp(32px,4vw,53px); font-weight:500; letter-spacing:-.05em; line-height:1.08; }
        .section-intro { max-width:350px; color:#8ca5aa; font-size:14px; line-height:1.65; }
        .market-section { background:#07131f; border-top:1px solid rgba(223,237,232,.1); }
        .market-layout { display:grid; grid-template-columns:minmax(280px,.72fr) minmax(0,1.28fr); gap:18px; }
        .selected-panel { min-height:385px; padding:31px; border:1px solid var(--line); background:linear-gradient(145deg,#103247,#0b2230); position:relative; overflow:hidden; }
        .selected-panel:after { content:""; position:absolute; width:320px; height:320px; right:-140px; bottom:-160px; border:1px solid rgba(201,169,107,.27); border-radius:50%; box-shadow:0 0 0 34px rgba(201,169,107,.04),0 0 0 70px rgba(201,169,107,.025); }
        .selected-label { display:flex; justify-content:space-between; color:#9db3b7; font:10px 'Space Mono',monospace; letter-spacing:.15em; }
        .selected-panel h3 { margin:42px 0 5px; font-size:29px; font-weight:500; }
        .selected-price { font:33px 'Space Mono',monospace; color:#edf4ef; }
        .selected-change { color:#c9a96b; font:12px 'Space Mono',monospace; }
        .big-chart { height:112px; margin:33px 0 22px; border-bottom:1px solid rgba(216,228,226,.16); background:repeating-linear-gradient(0deg,transparent,transparent 27px,rgba(221,235,232,.06) 28px),repeating-linear-gradient(90deg,transparent,transparent 62px,rgba(221,235,232,.06) 63px); }
        .big-chart svg { width:100%; height:100%; }
        .market-card-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; }
        .market-card { min-height:183px; padding:22px; border:1px solid var(--line); color:#eef4f1; text-align:left; background:#0b2231; cursor:pointer; transition:transform .2s,border-color .2s,background .2s; }
        .market-card:hover, .market-card-selected { transform:translateY(-3px); border-color:rgba(201,169,107,.7); background:#113144; }
        .card-topline, .card-bottomline { display:flex; align-items:center; justify-content:space-between; }
        .market-symbol { color:#8fa7aa; font:10px 'Space Mono',monospace; letter-spacing:.11em; }
        .positive { color:#a9caa6; font:11px 'Space Mono',monospace; }
        .negative { color:#c88d87; font:11px 'Space Mono',monospace; }
        .card-name { margin:31px 0 14px; color:#c4d3d4; font-size:15px; }
        .card-bottomline strong { font:16px 'Space Mono',monospace; font-weight:400; }
        .market-sparkline { width:66px; height:30px; }
        .interval-section { background:#dfe7e2; color:#10202a; }
        .interval-grid { display:grid; grid-template-columns:1fr 1.14fr; gap:70px; align-items:center; }
        .interval-section .kicker { color:#5e7677; }
        .interval-section h2 { color:#10202a; }
        .interval-copy { color:#536b6e; font-size:15px; line-height:1.75; max-width:470px; }
        .interval-controls { display:flex; margin-top:28px; gap:8px; }
        .interval-button { border:1px solid #b7c7c4; background:transparent; color:#395154; padding:11px 19px; cursor:pointer; }
        .interval-button.active { background:#102b3a; border-color:#102b3a; color:#e9f0eb; }
        .trade-ticket { border:1px solid #b9c8c5; background:#f1f5f1; padding:25px; box-shadow:18px 18px 0 rgba(16,43,58,.12); }
        .ticket-head { display:flex; justify-content:space-between; border-bottom:1px solid #d0dcda; padding-bottom:18px; }
        .ticket-head strong { color:#122c3b; font-size:17px; }
        .ticket-head span { color:#6d8584; font:10px 'Space Mono',monospace; }
        .ticket-row { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin:20px 0; }
        .ticket-field { border:1px solid #c6d4d1; padding:12px; }
        .ticket-field label { display:block; color:#77908d; font:9px 'Space Mono',monospace; letter-spacing:.1em; margin-bottom:8px; }
        .ticket-field strong { color:#163746; font:16px 'Space Mono',monospace; font-weight:400; }
        .ticket-action { width:100%; background:#b6985e; color:#111f27; border:0; padding:14px; font-weight:700; cursor:pointer; }
        .confidence { background:#0c2534; border-top:1px solid rgba(223,237,232,.1); }
        .confidence-grid { display:grid; grid-template-columns:1.1fr 1fr 1fr 1fr; gap:0; }
        .confidence-lead { padding-right:50px; }
        .confidence h2 { font-size:40px; }
        .proof { border-left:1px solid var(--line); padding:5px 28px; }
        .proof svg { color:var(--gold); width:20px; margin-bottom:26px; }
        .proof strong { display:block; font-size:17px; font-weight:500; margin-bottom:8px; }
        .proof p { color:#89a0a5; font-size:13px; line-height:1.6; margin:0; }
        .notice-bar { display:flex; justify-content:space-between; gap:15px; align-items:center; border-top:1px solid var(--line); border-bottom:1px solid var(--line); padding:18px clamp(18px,7vw,112px); color:#aebfc1; font-size:13px; }
        .notice-bar button { color:#c9a96b; border:0; background:none; cursor:pointer; }
        footer { padding:37px clamp(18px,7vw,112px); color:#71898e; background:#06131e; display:flex; align-items:center; justify-content:space-between; gap:20px; font-size:12px; }
        footer img { width:140px; opacity:.8; }
        .notice-popover { position:fixed; right:24px; bottom:24px; z-index:30; width:min(360px,calc(100vw - 36px)); background:#f0f4ef; color:#17303c; padding:23px; box-shadow:0 20px 70px rgba(0,0,0,.35); animation:rise .25s ease both; }
        .notice-popover button { position:absolute; right:13px; top:11px; border:0; background:none; color:#546b6d; cursor:pointer; }
        .notice-popover h3 { margin:0 0 11px; font-weight:600; }
        .notice-popover p { margin:0; color:#5d7375; font-size:13px; line-height:1.6; }
        @keyframes rise { from { opacity:0; transform:translateY(14px); } to { opacity:1; transform:none; } }
        @media (max-width:820px) {
          .utility-right { display:none; } .nav { height:68px; } .nav-links,.nav-cta { display:none; } .menu-button { display:block; } .hero { min-height:650px; padding-top:155px; } .hero-actions { margin-top:54px; } .hero-foot { left:18px; right:auto; bottom:31px; gap:15px; flex-wrap:wrap; } .hero-foot span:last-child { display:none; } .section { padding-top:70px; padding-bottom:70px; } .market-layout,.interval-grid { grid-template-columns:1fr; } .interval-grid { gap:35px; } .confidence-grid { grid-template-columns:1fr 1fr; gap:32px 0; } .confidence-lead { grid-column:span 2; padding:0 0 12px; } .proof:nth-child(2) { border-left:0; } }
        @media (max-width:520px) {
          .logo { width:160px; } .hero h1 { font-size:36px; } .hero-copy { font-size:15px; } .hero-actions { flex-direction:column; align-items:stretch; margin-top:42px; } .hero-actions button { width:100%; min-width:0; } .section-header { display:block; } .section-intro { margin-top:17px; } .market-card-grid { grid-template-columns:1fr; } .market-card { min-height:145px; } .selected-panel { min-height:340px; } .confidence-grid { grid-template-columns:1fr; } .confidence-lead { grid-column:auto; } .proof { border-left:0; border-top:1px solid var(--line); padding:23px 0 0; } .proof svg { margin-bottom:15px; } footer { flex-direction:column; align-items:flex-start; } }
      `}</style>

      <div className="utility"><span>GLOBAL MARKET ACCESS · MULTIBANK GROUP</span><div className="utility-right"><span>고객센터 02 6091 0600</span><span>공지사항</span><span>KOR / KRW</span></div></div>
      <header className="nav">
        <img className="logo" src="/__mockup/images/multibank-group-logo.png" alt="MultiBank Group" />
        <nav className={menuOpen ? "nav-links nav-links-open" : "nav-links"} aria-label="주요 메뉴">
          <button onClick={() => scrollTo("markets")}>시장</button>
          <button onClick={() => scrollTo("how-it-works")}>거래 안내</button>
          <button onClick={() => setNoticeOpen(true)}>공지사항</button>
          <button onClick={() => setNoticeOpen(true)}>고객센터</button>
        </nav>
        <button className="nav-action" onClick={() => setNoticeOpen(true)}>로그인</button>
        <button className="nav-cta" onClick={() => scrollTo("how-it-works")}>회원가입 <ArrowRight size={14} style={{ verticalAlign: "middle", marginLeft: 6 }} /></button>
        <button className="menu-button" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? "메뉴 닫기" : "메뉴 열기"}>{menuOpen ? <X /> : <Menu />}</button>
      </header>

      <main>
        <section className="hero">
          <img className="hero-bg" src="/__mockup/images/multibank-hero-original.webp" alt="" aria-hidden="true" />
          <div className="hero-content">
            <h1>MultiBank <span className="hero-highlight">Global Markets</span> Trading</h1>
            <p className="hero-copy">Trade with the World's Largest and Most Regulated<br />Financial Derivatives Institution</p>
            <div className="hero-actions"><button className="primary" onClick={() => scrollTo("markets")}>지금 거래하기</button><button className="secondary" onClick={() => setNoticeOpen(true)}>무료로 시작하기</button></div>
          </div>
          <div className="hero-foot"><span><i className="live-dot" /> 실시간 시장 데이터</span><span>6 GLOBAL INDICES</span><span>SECURE ACCESS</span></div>
        </section>

        <section className="section market-section" id="markets">
          <div className="section-header"><div><div className="kicker">01 / MARKET BOARD</div><h2>지금, 세계 시장의<br />온도를 확인하세요.</h2></div><p className="section-intro">주요 글로벌 지수를 한눈에 비교하고, 관심 시장의 변화를 즉시 파악하세요.</p></div>
          <div className="market-layout">
            <article className="selected-panel">
              <div className="selected-label"><span>SELECTED MARKET</span><span>LIVE · KRW</span></div>
              <h3>{selected.name}</h3><div className="selected-price">{selected.value}</div><div className="selected-change">{selected.positive ? "▲" : "▼"} {selected.change} 오늘</div>
              <div className="big-chart"><svg viewBox="0 0 100 60" preserveAspectRatio="none"><polyline points={selected.pulse.map((v, i) => `${i * 11},${60 - v}`).join(" ")} fill="none" stroke={selected.accent} strokeWidth="1.4" vectorEffect="non-scaling-stroke" /></svg></div>
              <div className="selected-label"><span>INDICATIVE PRICE</span><span>09:42:18 KST</span></div>
            </article>
            <div className="market-card-grid">{markets.map((market) => <MarketCard key={market.symbol} market={market} selected={market.symbol === selectedSymbol} onSelect={() => setSelectedSymbol(market.symbol)} />)}</div>
          </div>
        </section>

        <section className="section interval-section" id="how-it-works">
          <div className="interval-grid">
            <div><div className="kicker">02 / FAST DECISIONS</div><h2>짧은 시간에도<br />정확한 선택을.</h2><p className="interval-copy">시장 흐름을 확인한 뒤 원하는 시간 단위를 선택하세요. 3분과 5분 거래로 시장의 다음 움직임에 집중할 수 있습니다.</p><div className="interval-controls"><button className={`interval-button ${duration === "3분" ? "active" : ""}`} onClick={() => setDuration("3분")}>3분 거래</button><button className={`interval-button ${duration === "5분" ? "active" : ""}`} onClick={() => setDuration("5분")}>5분 거래</button></div></div>
            <div className="trade-ticket"><div className="ticket-head"><strong>{selected.symbol} · {duration} 거래</strong><span>QUICK TRADE</span></div><div className="ticket-row"><div className="ticket-field"><label>현재가</label><strong>{selected.value}</strong></div><div className="ticket-field"><label>예상 변동</label><strong className={selected.positive ? "positive" : "negative"}>{selected.positive ? "+" : "-"} 0.72%</strong></div></div><button className="ticket-action" onClick={() => setNoticeOpen(true)}>로그인 후 거래 시작 <ArrowUpRight size={15} style={{ verticalAlign: "middle", marginLeft: 6 }} /></button></div>
          </div>
        </section>

        <section className="section confidence">
          <div className="confidence-grid">
            <div className="confidence-lead"><div className="kicker">03 / CONFIDENCE</div><h2>복잡함은 줄이고,<br />기준은 선명하게.</h2></div>
            <div className="proof"><ShieldCheck /><strong>안전한 거래 환경</strong><p>글로벌 기준에 맞춘 보안과 계정 보호.</p></div>
            <div className="proof"><BarChart3 /><strong>명확한 시장 정보</strong><p>판단에 필요한 가격과 흐름을 한 화면에.</p></div>
            <div className="proof"><Clock3 /><strong>언제든 빠른 접근</strong><p>모바일과 웹에서 이어지는 간결한 경험.</p></div>
          </div>
        </section>
        <div className="notice-bar"><span><strong>공지사항</strong>　서비스 이용 전 거래 유의사항을 확인해 주세요.</span><button onClick={() => setNoticeOpen(true)}>자세히 보기 <ArrowRight size={14} style={{ verticalAlign: "middle" }} /></button></div>
      </main>
      <footer><img src="/__mockup/images/multibank-group-logo.png" alt="MultiBank Group" /><span>© 2025 MultiBank Group · 글로벌 시장에 대한 이해를 돕는 거래 서비스</span><span><Headphones size={14} style={{ verticalAlign: "middle", marginRight: 5 }} /> 고객센터</span></footer>
      {noticeOpen && <div className="notice-popover" role="dialog" aria-label="안내"><button onClick={() => setNoticeOpen(false)} aria-label="닫기"><X size={17} /></button><h3>MultiBank Group 안내</h3><p>로그인과 회원가입은 데모 상태로 제공됩니다. 실제 거래 전 상품 설명서와 거래 위험을 반드시 확인해 주세요.</p></div>}
    </div>
  );
}