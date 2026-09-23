import "./_group.css";
import { useState } from "react";
import type { ReactNode } from "react";

const markets = [
  { symbol: "NASDAQ100", name: "NASDAQ 100", price: "19,842.30", change: "+0.82%", positive: true, points: "M0 48 L18 43 L32 45 L48 30 L64 34 L82 20 L100 24 L120 8" },
  { symbol: "SP500", name: "S&P 500", price: "5,634.21", change: "+0.41%", positive: true, points: "M0 43 L18 39 L34 42 L50 27 L66 31 L84 18 L103 21 L120 10" },
  { symbol: "HANGSENG", name: "Hang Seng", price: "17,936.12", change: "-0.28%", positive: false, points: "M0 15 L18 23 L34 20 L48 32 L66 28 L84 40 L102 35 L120 47" },
  { symbol: "KOSPI", name: "KOSPI", price: "2,758.49", change: "+0.63%", positive: true, points: "M0 39 L17 36 L32 41 L48 24 L67 28 L84 14 L101 19 L120 7" },
  { symbol: "DAX", name: "DAX", price: "18,742.91", change: "+0.19%", positive: true, points: "M0 45 L18 41 L35 35 L50 39 L67 25 L84 29 L101 16 L120 20" },
  { symbol: "NIKKEI225", name: "Nikkei 225", price: "38,703.51", change: "-0.14%", positive: false, points: "M0 12 L18 20 L35 17 L50 30 L68 27 L85 39 L102 34 L120 46" },
];

function ActionButton({ children, quiet = false }: { children: ReactNode; quiet?: boolean }) {
  return <button className={`mb-action ${quiet ? "mb-action-quiet" : ""}`} onClick={() => undefined}>{children}</button>;
}

export function Current() {
  const [market, setMarket] = useState(0);
  const [category, setCategory] = useState<"all" | "index">("all");
  const lead = markets[market];
  return (
    <div className="multibank-current">
      <header className="mb-header">
        <div className="mb-utility"><span>GLOBAL MARKET ACCESS · MULTI BANK GROUP</span><div><button>고객센터</button><button>공지사항</button><span className="mb-kor">KOR / KRW</span></div></div>
        <div className="mb-nav">
          <a href="#top" className="mb-logo"><img src="/__mockup/images/multibank-group-logo.png" alt="MultiBank Group" /></a>
          <nav><button>옵션거래</button><button>거래내역</button><button>입출금</button><button>공지</button><button>고객센터</button><button onClick={() => document.getElementById("market-overview")?.scrollIntoView({ behavior: "smooth" })}>시장데이터</button></nav>
          <div className="mb-auth"><ActionButton quiet>로그인</ActionButton><ActionButton>회원가입</ActionButton></div>
          <button className="mb-menu" aria-label="메뉴 열기">☰</button>
        </div>
      </header>

      <main id="top">
        <section className="mb-hero">
          <img className="mb-hero-image" src="/__mockup/images/multibank-hero-original.webp" alt="" aria-hidden="true" />
          <div className="mb-hero-shade" />
          <div className="mb-shell mb-hero-inner">
            <div className="mb-hero-meta mb-mono"><span>MULTI BANK GROUP</span><span><i /> GLOBAL MARKET ACCESS</span></div>
            <div className="mb-hero-copy mb-reveal">
              <p className="mb-eyebrow mb-mono">WORLD MARKETS · ONE PLATFORM</p>
              <h1>세계의 움직임을 읽고,<strong>기회를 먼저 만나세요</strong></h1>
              <p className="mb-hero-description">글로벌 주요 지수와 원자재 시장을 하나의 화면에서 확인하고<br className="mb-desktop" /> 빠르고 명확한 거래를 시작하세요.</p>
              <div className="mb-hero-actions"><ActionButton>지금 거래하기</ActionButton><ActionButton quiet>무료로 시작하기</ActionButton></div>
            </div>
            <div className="mb-hero-facts mb-mono"><span><i />실시간 시장 데이터</span><span>글로벌 핵심 종목 6개</span><span>안전한 거래 환경</span></div>
          </div>
        </section>

        <section id="market-overview" className="mb-market mb-shell">
          <div className="mb-market-top"><div className="mb-tabs"><button className={category === "all" ? "active" : ""} onClick={() => setCategory("all")}>전체 시장</button><button className={category === "index" ? "active" : ""} onClick={() => setCategory("index")}>지수</button></div><span className="mb-mono mb-market-live">LIVE INDICATIVE PRICES · KRW</span></div>
          <div className="mb-terminal">
            <div className="mb-terminal-intro"><div><p className="mb-eyebrow mb-mono">02 / MARKETS</p><h2>시장의 흐름을<br /><strong>한눈에 읽다</strong></h2><p>글로벌 주요 지수의 현재 움직임을 한 화면에서 확인하세요.</p></div><div className="mb-selected"><div><small className="mb-mono">SELECTED MARKET</small><b className="mb-mono">{lead.symbol}</b></div><div><small className="mb-mono">CHANGE</small><b className={`mb-mono ${lead.positive ? "up" : "down"}`}>{lead.change}</b></div></div></div>
            <div className="mb-chart"><div className="mb-chart-head"><div><small className="mb-mono">MARKET TERMINAL / LIVE</small><h3>{lead.name}</h3></div><span className={lead.positive ? "up" : "down"}>{lead.positive ? "UP" : "DOWN"}</span></div><svg viewBox="0 0 120 55" preserveAspectRatio="none" aria-label={`${lead.name} price trend`}><path d={`${lead.points} L120 55 L0 55 Z`} fill={lead.positive ? "rgba(214,168,79,.18)" : "rgba(18,107,255,.16)"} /><path d={lead.points} fill="none" stroke={lead.positive ? "#D6A84F" : "#126BFF"} strokeWidth="1.5" /></svg><div className="mb-price"><div><b className="mb-mono">{lead.price}</b><small className="mb-mono">INDICATIVE PRICE · KRW</small></div><ActionButton quiet>거래 시작</ActionButton></div></div>
          </div>
          <div className="mb-market-strip">{markets.map((item, index) => <button className={`mb-market-card ${index === market ? "selected" : ""}`} key={item.symbol} onClick={() => setMarket(index)}><span className="mb-mono">{item.symbol}</span><em className={item.positive ? "up" : "down"}>{item.change}</em><b className="mb-mono">{item.price}</b><small>{item.name}</small></button>)}</div>

          <section className="mb-brand"><p className="mb-eyebrow mb-mono">03 / MULTI BANK GROUP</p><img src="/__mockup/images/multibank-group-logo.png" alt="MultiBank Group" /><p>글로벌 시장의 중심,<br className="mb-mobile" /> Multi Bank Group에서 투자하세요</p><small className="mb-mono">NASDAQ 100 · S&amp;P 500 · 글로벌 지수 3분·5분 거래</small></section>
          <section className="mb-trust"><div className="mb-section-heading"><p className="mb-eyebrow mb-mono">04 / WHY MULTI BANK GROUP</p><h2>왜 Multi Bank Group인가?</h2></div><div className="mb-trust-grid">{[["◈", "실시간 시세", "글로벌 지수의 가격 변동을 지연 없이 실시간으로 확인하세요."], ["✓", "투명한 정산", "명확한 기준의 스트라이크 가격으로 공정하게 정산됩니다."], ["▣", "자산 보안", "은행급 보안 시스템으로 회원님의 자산을 안전하게 보호합니다."], ["◌", "24시간 운영", "연중무휴 24시간, 언제든 원하는 시간에 거래할 수 있습니다."]].map(([icon, title, text]) => <article key={title}><div className="mb-trust-icon" aria-hidden="true">{icon}</div><h3>{title}</h3><p>{text}</p></article>)}</div></section>
          <section className="mb-insight"><div className="mb-insight-callout"><p className="mb-eyebrow mb-mono">05 / INSIGHT</p><h2>공지사항 &amp;<br />투자정보</h2><p>Multi Bank Group의 새로운 소식과 안내를 확인하세요.</p><ActionButton>공지사항 보기</ActionButton></div><div className="mb-updates"><div><small className="mb-mono">LATEST UPDATES</small><h3>최근 안내</h3></div><button className="mb-view-all">VIEW ALL →</button><div className="mb-notices"><button>서비스 이용약관 및 개인정보 처리방침 안내 <span>›</span></button><button>글로벌 지수 3분·5분 거래 상품 안내 <span>›</span></button><button>안전한 거래를 위한 회원 보안 안내 <span>›</span></button></div></div></section>
        </section>
      </main>

      <footer className="mb-footer"><div className="mb-shell"><div className="mb-footer-grid"><div><img src="/__mockup/images/multibank-group-logo.png" alt="MultiBank Group" /><p>MULTI BANK GROUP / GLOBAL MULTI-ASSET TRADING</p></div><div><b className="mb-mono">MARKETS</b><a>옵션거래</a><a>시장데이터</a><a>거래내역</a></div><div><b className="mb-mono">SUPPORT</b><a>공지사항</a><a>고객센터</a><a>쪽지함</a></div><div><b className="mb-mono">ACCOUNT</b><a>로그인</a><a>회원가입</a><a>거래 시작</a></div></div><div className="mb-footer-bottom mb-mono"><span>MULTI BANK GROUP / GLOBAL MARKET ACCESS</span><span>© 2026 MULTI BANK GROUP. ALL RIGHTS RESERVED.</span></div></div></footer>
    </div>
  );
}