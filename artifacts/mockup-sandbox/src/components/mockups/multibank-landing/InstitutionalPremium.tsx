import { useState } from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight, ChevronDown, Headphones, Menu, ShieldCheck, X } from "lucide-react";
import "./_group.css";

type Market = { name: string; code: string; price: string; change: string; positive: boolean };

const markets: Market[] = [
  { name: "NASDAQ 100", code: "NAS100", price: "19,842.65", change: "+0.84%", positive: true },
  { name: "S&P 500", code: "US500", price: "5,628.02", change: "+0.41%", positive: true },
  { name: "Hang Seng", code: "HK50", price: "18,216.48", change: "-0.32%", positive: false },
  { name: "KOSPI", code: "KOSPI", price: "2,674.31", change: "+0.18%", positive: true },
  { name: "DAX", code: "GER40", price: "18,742.17", change: "+0.57%", positive: true },
  { name: "Nikkei 225", code: "JPN225", price: "38,647.75", change: "-0.16%", positive: false },
];

const notices = [
  ["2025.02.11", "거래 서비스 이용약관 개정 안내"],
  ["2025.01.28", "글로벌 지수 거래시간 변경 안내"],
  ["2025.01.09", "설 연휴 고객센터 운영시간 안내"],
];

function Sparkline({ positive }: { positive: boolean }) {
  return (
    <svg viewBox="0 0 160 42" aria-hidden="true" className="ip-spark">
      <path d={positive ? "M0 34 C18 31,22 35,36 24 S58 30,72 16 S98 23,112 12 S140 17,160 3" : "M0 8 C18 10,24 6,39 16 S60 9,76 23 S101 14,121 29 S143 22,160 38"} fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function InstitutionalPremium() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [modal, setModal] = useState<"login" | "signup" | "support" | null>(null);
  const [activeMarket, setActiveMarket] = useState(0);
  const [noticeOpen, setNoticeOpen] = useState(false);

  const goToMarkets = () => document.getElementById("ip-markets")?.scrollIntoView({ behavior: "smooth" });
  const openTrade = () => { setModal("login"); };

  return (
    <div className="ip-shell">
      <style>{`
        .ip-shell{--ink:#142735;--navy:#071d2b;--deep:#061823;--paper:#f4f6f3;--line:#d9e1dd;--teal:#197d79;--gold:#b69555;--muted:#62737b;font-family:'Plus Jakarta Sans','IBM Plex Sans',sans-serif;color:var(--ink);background:var(--paper);min-height:100vh}
        .ip-shell *{box-sizing:border-box}.ip-shell button{font:inherit;cursor:pointer}.ip-shell a{text-decoration:none;color:inherit}
        .ip-top{height:34px;background:#05141f;color:#b5c1c4;padding:0 clamp(20px,5vw,80px);display:flex;justify-content:space-between;align-items:center;font-size:10px;letter-spacing:.11em;text-transform:uppercase}
        .ip-top span:last-child{color:#d4bd89}.ip-nav{height:78px;background:rgba(7,29,43,.96);color:#eef3ef;display:flex;align-items:center;justify-content:space-between;padding:0 clamp(20px,5vw,80px);position:absolute;z-index:10;top:34px;left:0;right:0;border-bottom:1px solid rgba(255,255,255,.12)}
        .ip-logo{height:35px;width:auto;object-fit:contain}.ip-nav-links{display:flex;align-items:center;gap:34px;margin-left:auto;margin-right:40px;font-size:12px;color:#c4d0d0}.ip-nav-links button{border:0;background:none;color:inherit;padding:10px 0}.ip-nav-links button:hover{color:#dfc57e}
        .ip-actions{display:flex;gap:12px;align-items:center}.ip-ghost,.ip-solid{border:1px solid rgba(222,201,145,.55);padding:11px 19px;font-size:11px;letter-spacing:.05em;background:transparent;color:#e8dfc8}.ip-solid{background:#c2a568;border-color:#c2a568;color:#102330;font-weight:700}.ip-ghost:hover{background:rgba(255,255,255,.08)}.ip-solid:hover{background:#d5bb7b}
        .ip-menu{display:none;background:none;border:0;color:white}.ip-hero{position:relative;min-height:735px;padding:210px clamp(20px,8vw,150px) 100px;display:flex;align-items:center;overflow:hidden;background:#081d2c;color:white}.ip-hero-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;opacity:.74}.ip-hero:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(5,21,32,.93) 0%,rgba(5,21,32,.72) 40%,rgba(5,21,32,.22) 100%)}.ip-hero-content{position:relative;z-index:1;max-width:690px}.ip-kicker{font-family:'Roboto Mono',monospace;color:#dcc47f;letter-spacing:.2em;font-size:11px;text-transform:uppercase}.ip-hero h1{font-family:'Playfair Display',serif;font-size:clamp(42px,6.4vw,82px);line-height:1.08;font-weight:500;letter-spacing:-.045em;margin:22px 0 24px}.ip-hero h1 em{font-style:normal;color:#dec887}.ip-hero p{font-size:16px;line-height:1.9;color:#d2dddb;max-width:540px;margin:0}.ip-hero-actions{display:flex;gap:12px;margin-top:35px}.ip-hero-actions .ip-solid{padding:15px 28px}.ip-hero-actions .ip-ghost{padding:15px 28px;border-color:rgba(255,255,255,.45)}
        .ip-trustbar{position:absolute;z-index:2;bottom:0;left:0;right:0;margin:0 clamp(20px,8vw,150px);transform:translateY(50%);display:grid;grid-template-columns:repeat(3,1fr);background:#f4f6f3;color:var(--ink);box-shadow:0 10px 35px rgba(5,21,32,.16)}.ip-trustbar div{padding:23px 28px;border-right:1px solid var(--line)}.ip-trustbar div:last-child{border:0}.ip-trustbar b{display:block;font-family:'Playfair Display',serif;font-size:24px;font-weight:500;color:#133844}.ip-trustbar span{font-size:10px;color:var(--muted);letter-spacing:.12em;text-transform:uppercase}
        .ip-section{padding:120px clamp(20px,8vw,150px)}.ip-section-head{display:flex;justify-content:space-between;gap:30px;align-items:end;margin-bottom:42px}.ip-section-label{font-family:'Roboto Mono',monospace;color:var(--teal);font-size:11px;letter-spacing:.14em}.ip-section h2{font-family:'Playfair Display',serif;font-size:clamp(34px,4.5vw,58px);line-height:1.08;font-weight:500;letter-spacing:-.04em;margin:14px 0 0;color:var(--navy)}.ip-section-head p{font-size:13px;line-height:1.8;color:var(--muted);max-width:320px;margin:0}
        .ip-market-wrap{background:#e9efeb}.ip-market-grid{display:grid;grid-template-columns:1.2fr .8fr;gap:18px}.ip-lead{background:var(--navy);color:#eef2ed;padding:34px;min-height:330px;position:relative;overflow:hidden}.ip-lead:before{content:"";position:absolute;width:390px;height:390px;border:1px solid rgba(214,195,138,.2);border-radius:50%;right:-180px;bottom:-170px}.ip-lead-top{display:flex;justify-content:space-between;align-items:start}.ip-lead h3{font-family:'Playfair Display',serif;font-size:34px;font-weight:500;margin:11px 0}.ip-code{font:11px 'Roboto Mono',monospace;color:#a5b8ba}.ip-live{font:10px 'Roboto Mono',monospace;color:#e0c681;border:1px solid rgba(224,198,129,.4);padding:7px 10px}.ip-price{font:32px 'Roboto Mono',monospace;margin-top:43px}.ip-price small{font-size:12px;color:#99abac}.ip-change{font:12px 'Roboto Mono',monospace;color:#74c4a1;margin-top:6px}.ip-chart{height:79px;width:100%;color:#c7a968;margin:18px 0 0}.ip-cards{display:grid;grid-template-columns:repeat(2,1fr);gap:1px;background:#ccd8d4}.ip-card{padding:23px;background:#f7f9f6;min-height:164px;transition:transform .2s,background .2s}.ip-card:hover{transform:translateY(-3px);background:#fff}.ip-card.active{background:#fff}.ip-card-top{display:flex;justify-content:space-between;align-items:center}.ip-card code{font:10px 'Roboto Mono',monospace;color:var(--teal)}.ip-card h4{font-size:14px;font-weight:600;margin:20px 0 13px}.ip-card-price{font:14px 'Roboto Mono',monospace}.ip-card-change{font:10px 'Roboto Mono',monospace}.up{color:#16816c}.down{color:#b55755}.ip-spark{color:currentColor;width:100%;height:34px;margin-top:14px}
        .ip-dual{display:grid;grid-template-columns:1fr 1fr;gap:clamp(35px,8vw,130px);align-items:center}.ip-dual h2{margin-bottom:22px}.ip-dual p{font-size:14px;line-height:2;color:var(--muted)}.ip-rule{border-top:1px solid var(--line);margin-top:32px;padding-top:20px;display:flex;gap:30px}.ip-rule b{font:21px 'Playfair Display',serif;color:var(--teal);display:block}.ip-rule span{display:block;font-size:10px;color:var(--muted);margin-top:4px}
        .ip-window{border:1px solid #cdd8d4;padding:34px;background:#f8faf7;position:relative}.ip-window:before{content:"";position:absolute;left:0;top:0;width:5px;height:100%;background:var(--gold)}.ip-window h3{font-family:'Playfair Display',serif;font-size:29px;font-weight:500;margin:0 0 28px}.ip-window-row{display:flex;justify-content:space-between;align-items:center;padding:18px 0;border-top:1px solid var(--line);font-size:13px}.ip-window-row span{color:var(--muted)}.ip-window-row b{font-weight:600;color:var(--navy)}
        .ip-service{background:var(--navy);color:#eef3ef}.ip-service h2{color:#edf2ee}.ip-service .ip-section-label{color:#d8bb70}.ip-service-grid{display:grid;grid-template-columns:1.15fr .85fr;gap:20px}.ip-service-main{padding:36px;background:#0b2a3b;border:1px solid rgba(211,191,133,.25);min-height:250px}.ip-service-main h3{font-family:'Playfair Display',serif;font-size:33px;font-weight:500;margin:16px 0}.ip-service-main p{color:#b8c8c8;font-size:13px;line-height:1.9;max-width:440px}.ip-service-link{display:inline-flex;align-items:center;gap:12px;margin-top:20px;color:#dec887;font-size:12px}.ip-notices{border-top:1px solid rgba(255,255,255,.2)}.ip-notice{display:flex;justify-content:space-between;gap:18px;padding:19px 0;border-bottom:1px solid rgba(255,255,255,.2);font-size:12px}.ip-notice time{font:10px 'Roboto Mono',monospace;color:#a6b8b9;white-space:nowrap}.ip-notice button{background:none;border:0;color:#e5ece8;text-align:left}.ip-notice button:hover{color:#dec887}
        .ip-footer{background:#04131d;color:#b2c0c1;padding:55px clamp(20px,8vw,150px) 30px}.ip-footer-top{display:flex;justify-content:space-between;gap:30px;align-items:start;padding-bottom:42px;border-bottom:1px solid rgba(255,255,255,.13)}.ip-footer img{height:29px;width:auto}.ip-footer p{font-size:11px;line-height:1.8;max-width:400px;color:#829596}.ip-footer-links{display:flex;gap:30px;font-size:11px}.ip-footer-links button{background:none;border:0;color:#b2c0c1}.ip-footer-links button:hover{color:#dec887}.ip-footer-bottom{display:flex;justify-content:space-between;padding-top:22px;font:10px 'Roboto Mono',monospace;color:#718488}.ip-modal-bg{position:fixed;z-index:40;inset:0;background:rgba(2,12,18,.7);display:grid;place-items:center;padding:20px}.ip-modal{width:min(430px,100%);background:#f6f8f4;padding:34px;color:var(--navy);box-shadow:0 20px 70px rgba(0,0,0,.3)}.ip-modal-head{display:flex;justify-content:space-between;align-items:start}.ip-modal h2{font-family:'Playfair Display',serif;font-size:32px;font-weight:500;margin:0 0 8px}.ip-modal p{font-size:12px;color:var(--muted);line-height:1.7}.ip-close{border:0;background:none;color:var(--muted)}.ip-form{display:grid;gap:13px;margin-top:22px}.ip-form label{font-size:11px;color:var(--muted)}.ip-form input{width:100%;border:1px solid #cbd7d2;background:#fff;padding:13px;margin-top:6px;outline:0}.ip-form input:focus{border-color:var(--teal)}.ip-form button{margin-top:8px}.ip-note{font-size:10px;color:var(--muted);margin-top:13px;text-align:center}
        @media(max-width:820px){.ip-top{display:none}.ip-nav{top:0;height:68px}.ip-nav-links,.ip-actions{display:none}.ip-menu{display:block}.ip-hero{padding:130px 22px 125px;min-height:720px}.ip-trustbar{margin:0 22px;grid-template-columns:1fr;transform:translateY(48%)}.ip-trustbar div{border-right:0;border-bottom:1px solid var(--line);padding:15px 20px}.ip-trustbar b{font-size:19px}.ip-section{padding:90px 22px}.ip-market-grid,.ip-dual,.ip-service-grid{grid-template-columns:1fr}.ip-section-head{display:block}.ip-section-head p{margin-top:18px}.ip-cards{grid-template-columns:1fr 1fr}.ip-footer-top,.ip-footer-bottom{display:block}.ip-footer-links{margin-top:28px;flex-wrap:wrap}.ip-footer-bottom span{display:block;margin-top:12px}}
        @media(max-width:460px){.ip-cards{grid-template-columns:1fr}.ip-hero h1{font-size:43px}.ip-hero-actions{flex-direction:column;align-items:stretch}.ip-hero-actions button{text-align:center}.ip-lead{padding:25px}.ip-window{padding:27px 22px}}
        @media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important;transition:none!important}}
      `}</style>
      <div className="ip-top"><span>MultiBank Group · Global Market Access</span><span>한국어 / KRW　　고객센터　 공지사항</span></div>
      <header className="ip-nav">
        <a href="#" aria-label="MultiBank Group 홈"><img className="ip-logo" src="/__mockup/images/multibank-group-logo.png" alt="MultiBank Group" /></a>
        <nav className="ip-nav-links" aria-label="주요 메뉴">
          <button onClick={goToMarkets}>시장</button><button onClick={() => document.getElementById("ip-method")?.scrollIntoView({ behavior: "smooth" })}>거래 방식</button><button onClick={() => document.getElementById("ip-protection")?.scrollIntoView({ behavior: "smooth" })}>안전한 거래</button><button onClick={() => setModal("support")}>고객센터</button>
        </nav>
        <div className="ip-actions"><button className="ip-ghost" onClick={() => setModal("login")}>로그인</button><button className="ip-solid" onClick={() => setModal("signup")}>회원가입</button></div>
        <button className="ip-menu" aria-label="메뉴 열기" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X /> : <Menu />}</button>
        {menuOpen && <div style={{ position: "absolute", top: 68, left: 0, right: 0, background: "#071d2b", padding: "16px 22px", display: "grid", gap: 4 }}>
          <button className="ip-ghost" onClick={goToMarkets}>시장</button><button className="ip-ghost" onClick={() => setModal("support")}>고객센터</button><button className="ip-solid" onClick={() => setModal("signup")}>회원가입</button>
        </div>}
      </header>

      <main>
        <section className="ip-hero">
          <img className="ip-hero-bg" src="/__mockup/images/multibank-hero-original.webp" alt="" aria-hidden="true" />
          <div className="ip-hero-content">
            <div className="ip-kicker">A considered way to trade global markets</div>
            <h1>세계의 움직임을 읽고,<br /><em>기회를 먼저 만나세요</em></h1>
            <p>글로벌 주요 지수와 원자재 시장을 하나의 화면에서 확인하고, 명확한 기준으로 거래하세요. MultiBank Group의 국제적인 시장 인프라가 당신의 다음 판단을 뒷받침합니다.</p>
            <div className="ip-hero-actions"><button className="ip-solid" onClick={openTrade}>지금 거래하기 <ArrowRight size={14} style={{ verticalAlign: "middle", marginLeft: 8 }} /></button><button className="ip-ghost" onClick={() => setModal("signup")}>계정 만들기</button></div>
          </div>
          <div className="ip-trustbar"><div><b>24시간</b><span>글로벌 시장 모니터링</span></div><div><b>6개 시장</b><span>주요 지수 한 화면에서</span></div><div><b>3분 · 5분</b><span>명확한 만기 거래</span></div></div>
        </section>

        <section className="ip-section ip-market-wrap" id="ip-markets">
          <div className="ip-section-head"><div><div className="ip-section-label">01 / MARKET INTELLIGENCE</div><h2>시장의 맥락을<br />한눈에 읽다</h2></div><p>지금 이 순간의 주요 지수. 참고용 실시간 지표로 시장의 방향을 먼저 확인하세요.</p></div>
          <div className="ip-market-grid">
            <div className="ip-lead"><div className="ip-lead-top"><div><span className="ip-code">{markets[activeMarket].code} · GLOBAL INDEX</span><h3>{markets[activeMarket].name}</h3></div><span className="ip-live">LIVE INDICATIVE</span></div><div className="ip-price">{markets[activeMarket].price} <small>USD</small></div><div className="ip-change">{markets[activeMarket].positive ? "+" : ""}{markets[activeMarket].change} 오늘</div><Sparkline positive={markets[activeMarket].positive} /></div>
            <div className="ip-cards">{markets.map((m, i) => <button className={`ip-card ${i === activeMarket ? "active" : ""}`} key={m.code} onClick={() => setActiveMarket(i)} aria-label={`${m.name} 시장 선택`}><div className="ip-card-top"><code>{m.code}</code>{m.positive ? <ArrowUpRight size={15} className="up" /> : <ArrowDownRight size={15} className="down" />}</div><h4>{m.name}</h4><div className="ip-card-price">{m.price}</div><div className={`ip-card-change ${m.positive ? "up" : "down"}`}>{m.change}</div><Sparkline positive={m.positive} /></button>)}</div>
          </div>
        </section>

        <section className="ip-section ip-dual" id="ip-method">
          <div><div className="ip-section-label">02 / A CLEARER METHOD</div><h2>짧은 시간 안에도<br />기준은 분명하게</h2><p>3분과 5분, 두 가지 거래 시간을 제공합니다. 복잡한 조건 대신 시작 시점과 종료 시점을 명확히 확인하고, 자신의 판단에 집중하세요.</p><div className="ip-rule"><div><b>03:00</b><span>3분 거래</span></div><div><b>05:00</b><span>5분 거래</span></div><div><b>01 화면</b><span>간결한 주문</span></div></div></div>
          <div className="ip-window"><h3>오늘의 거래 창구</h3><div className="ip-window-row"><span>거래 가능 시장</span><b>6개 글로벌 지수</b></div><div className="ip-window-row"><span>거래 시간</span><b>평일 09:00 — 05:00</b></div><div className="ip-window-row"><span>거래 방식</span><b>3분 · 5분 만기</b></div><button className="ip-solid" style={{ marginTop: 25, width: "100%" }} onClick={openTrade}>거래 화면 둘러보기</button></div>
        </section>

        <section className="ip-section ip-service" id="ip-protection">
          <div className="ip-section-head"><div><div className="ip-section-label">03 / BUILT AROUND TRUST</div><h2>보이는 것보다<br />중요한 것들</h2></div><p style={{ color: "#aebfc0" }}>좋은 금융 서비스는 빠른 화면에서 끝나지 않습니다. 보호 장치와 사람이 함께 있어야 합니다.</p></div>
          <div className="ip-service-grid"><div className="ip-service-main"><ShieldCheck size={26} color="#d9bd76" /><h3>안전과 명확성을<br />우선하는 운영</h3><p>거래 전 필요한 정보를 분명하게 안내하고, 계정 보호와 주문 기록을 세심하게 관리합니다. 중요한 순간에 무엇을 보고 있는지 알 수 있도록 설계했습니다.</p><button className="ip-service-link" onClick={() => setModal("support")}>보호 정책 자세히 보기 <ArrowRight size={15} /></button></div><div className="ip-notices"><div className="ip-kicker">NOTICE BOARD</div>{notices.map(([date, title]) => <div className="ip-notice" key={title}><time>{date}</time><button onClick={() => setNoticeOpen(true)}>{title} <ArrowRight size={13} style={{ verticalAlign: "middle", marginLeft: 7 }} /></button></div>)}</div></div>
        </section>
      </main>

      <footer className="ip-footer"><div className="ip-footer-top"><div><img src="/__mockup/images/multibank-group-logo.png" alt="MultiBank Group" /><p>글로벌 시장을 더 명확하게, 거래를 더 신중하게. MultiBank Group은 한국 투자자에게 국제적인 시장 접근성을 제공합니다.</p></div><div className="ip-footer-links"><button onClick={() => setModal("support")}>고객센터</button><button onClick={() => setNoticeOpen(true)}>공지사항</button><button onClick={() => setModal("login")}>로그인</button></div></div><div className="ip-footer-bottom"><span>© 2025 MultiBank Group. All rights reserved.</span><span>위험 고지　개인정보처리방침　이용약관</span></div></footer>

      {(modal || noticeOpen) && <div className="ip-modal-bg" role="dialog" aria-modal="true" onClick={() => { setModal(null); setNoticeOpen(false); }}><div className="ip-modal" onClick={(e) => e.stopPropagation()}>{noticeOpen ? <><div className="ip-modal-head"><div><div className="ip-section-label">NOTICE</div><h2>공지사항</h2></div><button className="ip-close" aria-label="닫기" onClick={() => setNoticeOpen(false)}><X /></button></div>{notices.map(([date, title]) => <div className="ip-notice" style={{ color: "var(--ink)", borderColor: "var(--line)" }} key={title}><time style={{ color: "var(--muted)" }}>{date}</time><span>{title}</span></div>)}</> : <><div className="ip-modal-head"><div><div className="ip-section-label">{modal === "support" ? "CLIENT SERVICE" : modal === "signup" ? "JOIN MULTIBANK" : "WELCOME BACK"}</div><h2>{modal === "support" ? "고객센터" : modal === "signup" ? "회원가입" : "로그인"}</h2></div><button className="ip-close" aria-label="닫기" onClick={() => setModal(null)}><X /></button></div><p>{modal === "support" ? "거래와 계정에 관한 문의를 남겨주시면 영업일 기준 빠르게 안내해 드립니다." : "안내된 정보로 안전하게 시작하세요. 이 화면은 서비스 소개를 위한 데모입니다."}</p>{modal === "support" ? <button className="ip-solid" style={{ width: "100%", marginTop: 20 }} onClick={() => setModal(null)}><Headphones size={14} style={{ verticalAlign: "middle", marginRight: 8 }} />상담 요청 남기기</button> : <form className="ip-form" onSubmit={(e) => { e.preventDefault(); setModal(null); }}><label>이메일<input type="email" placeholder="name@example.com" required /></label><label>비밀번호<input type="password" placeholder="비밀번호 입력" required /></label><button className="ip-solid" type="submit">{modal === "signup" ? "계정 만들기" : "로그인"}</button></form>}<div className="ip-note">정식 서비스에서는 본인 인증 절차가 필요합니다.</div></>}</div></div>}
    </div>
  );
}