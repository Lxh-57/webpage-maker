const fs = require('fs');
const path = require('path');
const codegen = require('../main/services/codegen');

const assetsRoot = path.join(__dirname, '..', 'assets');
const backgroundsDir = path.join(assetsRoot, 'backgrounds');
const templatesRoot = path.join(assetsRoot, 'templates');

function writeFile(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}

function createBackgrounds() {
  const defs = {
    aurora: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0b1026"/>
      <stop offset="0.55" stop-color="#1b1b4b"/>
      <stop offset="1" stop-color="#12334a"/>
    </linearGradient>
    <linearGradient id="ribbon1" x1="0" y1="0" x2="1" y2="0.4">
      <stop offset="0" stop-color="#22d3ee" stop-opacity="0"/>
      <stop offset="0.5" stop-color="#22d3ee" stop-opacity="0.85"/>
      <stop offset="1" stop-color="#818cf8" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="ribbon2" x1="0" y1="0" x2="1" y2="0.2">
      <stop offset="0" stop-color="#a78bfa" stop-opacity="0"/>
      <stop offset="0.5" stop-color="#c084fc" stop-opacity="0.8"/>
      <stop offset="1" stop-color="#34d399" stop-opacity="0"/>
    </linearGradient>
    <filter id="blur1"><feGaussianBlur stdDeviation="38"/></filter>
    <filter id="blur2"><feGaussianBlur stdDeviation="90"/></filter>
  </defs>
  <rect width="1600" height="1000" fill="url(#bg)"/>
  <g filter="url(#blur2)" opacity="0.55">
    <circle cx="260" cy="240" r="280" fill="#3b82f6"/>
    <circle cx="1380" cy="760" r="320" fill="#14b8a6"/>
    <circle cx="1050" cy="180" r="240" fill="#a855f7"/>
  </g>
  <g filter="url(#blur1)">
    <path d="M-100 520 C 280 240, 520 760, 860 480 S 1420 260, 1760 520" fill="none" stroke="url(#ribbon1)" stroke-width="130" stroke-linecap="round"/>
    <path d="M-120 700 C 320 460, 640 900, 980 640 S 1500 430, 1780 690" fill="none" stroke="url(#ribbon2)" stroke-width="90" stroke-linecap="round"/>
  </g>
  <g fill="#ffffff" opacity="0.75">
    <circle cx="180" cy="120" r="2.2"/><circle cx="420" cy="80" r="1.6"/><circle cx="660" cy="150" r="2"/>
    <circle cx="930" cy="90" r="1.8"/><circle cx="1210" cy="130" r="2.4"/><circle cx="1450" cy="70" r="1.7"/>
    <circle cx="1500" cy="260" r="2"/><circle cx="80" cy="330" r="1.5"/><circle cx="340" cy="890" r="2"/>
    <circle cx="760" cy="910" r="1.5"/><circle cx="1100" cy="870" r="2.2"/><circle cx="1470" cy="920" r="1.6"/>
  </g>
</svg>`,
    ocean: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#041e42"/>
      <stop offset="0.5" stop-color="#0b4f7a"/>
      <stop offset="1" stop-color="#0ea5b7"/>
    </linearGradient>
    <linearGradient id="wave1" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#67e8f9" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#3b82f6" stop-opacity="0.15"/>
    </linearGradient>
    <linearGradient id="wave2" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#0ea5e9" stop-opacity="0.15"/>
      <stop offset="1" stop-color="#a5f3fc" stop-opacity="0.5"/>
    </linearGradient>
    <filter id="glow"><feGaussianBlur stdDeviation="60"/></filter>
  </defs>
  <rect width="1600" height="1000" fill="url(#bg)"/>
  <g filter="url(#glow)" opacity="0.5">
    <circle cx="1200" cy="180" r="200" fill="#38bdf8"/>
    <circle cx="200" cy="700" r="260" fill="#0dd3c5"/>
  </g>
  <circle cx="1180" cy="210" r="86" fill="#e0f2fe" opacity="0.75"/>
  <path d="M0 620 C 220 540, 380 720, 640 650 S 1040 520, 1280 620 S 1520 700, 1600 640 L 1600 1000 L 0 1000 Z" fill="url(#wave1)"/>
  <path d="M0 720 C 260 640, 460 820, 760 730 S 1180 640, 1420 740 S 1560 780, 1600 750 L 1600 1000 L 0 1000 Z" fill="url(#wave2)"/>
  <path d="M0 830 C 300 760, 560 900, 880 830 S 1320 760, 1600 840 L 1600 1000 L 0 1000 Z" fill="#0b3b66" opacity="0.7"/>
  <g fill="none" stroke="#e0f2fe" stroke-opacity="0.25" stroke-width="3">
    <path d="M 140 600 q 40 -28 80 0 t 80 0"/><path d="M 1120 560 q 40 -28 80 0 t 80 0"/>
    <path d="M 520 680 q 40 -28 80 0 t 80 0"/>
  </g>
</svg>`,
    sunset: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2e1065"/>
      <stop offset="0.4" stop-color="#9d174d"/>
      <stop offset="0.72" stop-color="#f97316"/>
      <stop offset="1" stop-color="#fde68a"/>
    </linearGradient>
    <radialGradient id="sun" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#fff7ed"/>
      <stop offset="0.5" stop-color="#fdba74"/>
      <stop offset="1" stop-color="#fb923c" stop-opacity="0"/>
    </radialGradient>
    <filter id="soft"><feGaussianBlur stdDeviation="48"/></filter>
  </defs>
  <rect width="1600" height="1000" fill="url(#sky)"/>
  <g filter="url(#soft)" opacity="0.75">
    <ellipse cx="420" cy="330" rx="360" ry="80" fill="#f472b6"/>
    <ellipse cx="1220" cy="260" rx="330" ry="70" fill="#c084fc"/>
    <ellipse cx="900" cy="480" rx="420" ry="90" fill="#fb923c"/>
  </g>
  <circle cx="800" cy="640" r="330" fill="url(#sun)"/>
  <path d="M0 720 C 260 640, 500 760, 780 700 S 1300 620, 1600 720 L 1600 1000 L 0 1000 Z" fill="#4c1d95" opacity="0.65"/>
  <path d="M0 820 C 320 730, 620 880, 940 800 S 1400 760, 1600 830 L 1600 1000 L 0 1000 Z" fill="#1e1b4b" opacity="0.85"/>
</svg>`,
    forest: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#052e16"/>
      <stop offset="0.5" stop-color="#14532d"/>
      <stop offset="1" stop-color="#4d7c0f"/>
    </linearGradient>
    <radialGradient id="mist" cx="0.5" cy="0.4" r="0.6">
      <stop offset="0" stop-color="#d9f99d" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#d9f99d" stop-opacity="0"/>
    </radialGradient>
    <filter id="blur"><feGaussianBlur stdDeviation="70"/></filter>
  </defs>
  <rect width="1600" height="1000" fill="url(#bg)"/>
  <ellipse cx="900" cy="360" rx="620" ry="300" fill="url(#mist)"/>
  <g filter="url(#blur)" opacity="0.55">
    <circle cx="300" cy="700" r="240" fill="#22c55e"/>
    <circle cx="1300" cy="640" r="280" fill="#84cc16"/>
  </g>
  <g fill="#052e16" opacity="0.75">
    <path d="M0 1000 L0 620 C 180 560, 320 640, 480 600 C 660 550, 820 680, 1020 620 C 1220 560, 1420 660, 1600 600 L1600 1000 Z"/>
  </g>
  <g fill="#064e3b" opacity="0.9">
    <path d="M0 1000 L0 780 C 220 720, 420 820, 640 770 C 880 720, 1080 830, 1320 780 C 1440 760, 1540 780, 1600 770 L1600 1000 Z"/>
  </g>
  <g fill="#a3e635" opacity="0.55">
    <circle cx="260" cy="780" r="5"/><circle cx="420" cy="850" r="3.5"/><circle cx="700" cy="820" r="4"/>
    <circle cx="980" cy="860" r="5"/><circle cx="1240" cy="800" r="3"/><circle cx="1420" cy="870" r="4"/>
  </g>
</svg>`,
    dusk: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0f172a"/>
      <stop offset="0.45" stop-color="#4c1d95"/>
      <stop offset="0.8" stop-color="#be185d"/>
      <stop offset="1" stop-color="#fb7185"/>
    </linearGradient>
    <filter id="blur"><feGaussianBlur stdDeviation="90"/></filter>
  </defs>
  <rect width="1600" height="1000" fill="url(#bg)"/>
  <g filter="url(#blur)" opacity="0.55">
    <circle cx="420" cy="280" r="300" fill="#6366f1"/>
    <circle cx="1260" cy="760" r="330" fill="#fb7185"/>
    <circle cx="1100" cy="220" r="210" fill="#f59e0b"/>
  </g>
  <g fill="#ffffff">
    <circle cx="140" cy="150" r="2.4" opacity="0.8"/><circle cx="360" cy="90" r="1.6" opacity="0.7"/>
    <circle cx="620" cy="200" r="2" opacity="0.75"/><circle cx="860" cy="120" r="1.8" opacity="0.8"/>
    <circle cx="1080" cy="70" r="2.2" opacity="0.7"/><circle cx="1320" cy="160" r="1.7" opacity="0.8"/>
    <circle cx="1500" cy="120" r="2.3" opacity="0.75"/><circle cx="720" cy="60" r="1.5" opacity="0.65"/>
  </g>
  <path d="M0 780 C 320 700, 560 820, 860 760 S 1320 700, 1600 790 L 1600 1000 L 0 1000 Z" fill="#0b1026" opacity="0.72"/>
</svg>`,
    paper: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fdfcf8"/>
      <stop offset="0.55" stop-color="#f5f0e6"/>
      <stop offset="1" stop-color="#ece4d5"/>
    </linearGradient>
    <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#d6c9b4" stroke-width="1" stroke-opacity="0.45"/>
    </pattern>
    <filter id="blur"><feGaussianBlur stdDeviation="60"/></filter>
  </defs>
  <rect width="1600" height="1000" fill="url(#bg)"/>
  <rect width="1600" height="1000" fill="url(#grid)"/>
  <g filter="url(#blur)" opacity="0.55">
    <circle cx="280" cy="250" r="210" fill="#d8b4fe"/>
    <circle cx="1320" cy="760" r="260" fill="#fecdd3"/>
    <circle cx="1180" cy="220" r="180" fill="#bfdbfe"/>
    <circle cx="420" cy="820" r="190" fill="#bbf7d0"/>
  </g>
  <g fill="none" stroke="#b8a78c" stroke-width="2" opacity="0.45">
    <path d="M 120 880 C 320 820, 420 900, 640 860 S 1000 820, 1240 880"/>
    <path d="M 160 920 C 360 870, 520 940, 760 900 S 1140 870, 1400 920"/>
  </g>
</svg>`
  };
  fs.mkdirSync(backgroundsDir, { recursive: true });
  for (const [id, svg] of Object.entries(defs)) {
    writeFile(path.join(backgroundsDir, `${id}.svg`), svg.trimStart());
  }
}

const templates = [
  {
    id: 'portfolio',
    name: '个人作品集',
    description: '深色质感布局，展示个人简介与精选项目案例。',
    tags: ['设计', '作品集', '深色'],
    accent: '#7c5cff',
    title: '林夏 · 个人作品集',
    page: { background: '#0b1020', color: '#e8ecf7', accent: '#7c5cff', maxWidth: '1080px', padding: '40px 32px' },
    css: `
body {
  background:
    radial-gradient(circle at 15% 10%, rgba(124, 92, 255, 0.28), transparent 40%),
    radial-gradient(circle at 85% 0%, rgba(34, 211, 238, 0.18), transparent 38%),
    #0b1020;
}
.page-content { padding-top: 56px; }
.hero { display: flex; align-items: center; gap: 28px; padding: 36px; border-radius: 24px; background: rgba(255,255,255,0.045); border: 1px solid rgba(255,255,255,0.1); }
.avatar { flex: 0 0 auto; width: 104px; height: 104px; border-radius: 50%; display: grid; place-items: center; font-size: 2.4rem; font-weight: 700; color: #fff; background: linear-gradient(135deg, #7c5cff, #22d3ee); box-shadow: 0 12px 30px rgba(124,92,255,0.35); }
.eyebrow { margin: 0 0 6px; font-size: 0.78rem; letter-spacing: 0.18em; color: #a5b4fc; font-weight: 600; }
.hero h1 { margin: 0 0 10px; font-size: 2.4rem; }
.lead { margin: 0 0 20px; color: #c7d2fe; max-width: 580px; }
.actions { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.ghost { display: inline-block; padding: 0.68em 1.4em; border-radius: 10px; border: 1px solid rgba(255,255,255,0.24); color: #e0e7ff; font-weight: 600; }
.ghost:hover { text-decoration: none; background: rgba(255,255,255,0.08); }
h2 { margin-top: 44px !important; font-size: 1.45rem !important; }
.projects { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
.card { background: rgba(255,255,255,0.045); border: 1px solid rgba(255,255,255,0.1); border-radius: 18px; padding: 18px; }
.card h3 { margin: 14px 0 6px; font-size: 1.08rem; }
.card p { margin: 0 0 12px; font-size: 0.9rem; color: #a5b4fc; }
.thumb { height: 140px; border-radius: 12px; display: flex; align-items: flex-end; padding: 12px; font-weight: 700; font-size: 1.4rem; color: rgba(255,255,255,0.9); }
.t1 { background: linear-gradient(135deg, #10b981, #065f46); }
.t2 { background: linear-gradient(135deg, #f472b6, #7c3aed); }
.t3 { background: linear-gradient(135deg, #f59e0b, #b91c1c); }
.tags { display: flex; gap: 8px; flex-wrap: wrap; }
.tags span { font-size: 0.75rem; padding: 4px 10px; border-radius: 999px; background: rgba(124,92,255,0.2); color: #c4b5fd; }
.footer { margin-top: 48px; padding-top: 22px; border-top: 1px solid rgba(255,255,255,0.1); display: flex; justify-content: space-between; flex-wrap: wrap; gap: 12px; color: #94a3b8; font-size: 0.9rem; }
@media (max-width: 760px) { .hero { flex-direction: column; align-items: flex-start; } .projects { grid-template-columns: 1fr; } }
`,
    js: '',
    body: `
<main class="page-content">
  <header class="hero">
    <div class="avatar">林</div>
    <div>
      <p class="eyebrow">VISUAL DESIGNER · 2026</p>
      <h1>你好，我是林夏</h1>
      <p class="lead">专注品牌视觉与数字产品体验的设计师，用简洁的线条和有温度的色彩讲好每一个故事。</p>
      <div class="actions">
        <button type="button">查看作品</button>
        <a class="ghost" href="#contact">联系我</a>
      </div>
    </div>
  </header>
  <h2>精选项目</h2>
  <div class="projects">
    <article class="card">
      <div class="thumb t1">01</div>
      <h3>山野茶品牌重塑</h3>
      <p>从包装到线上店铺的一体化视觉系统。</p>
      <div class="tags"><span>品牌</span><span>包装</span></div>
    </article>
    <article class="card">
      <div class="thumb t2">02</div>
      <h3>流光音乐 App</h3>
      <p>轻盈的播放体验与沉浸式专辑封面布局。</p>
      <div class="tags"><span>产品</span><span>动效</span></div>
    </article>
    <article class="card">
      <div class="thumb t3">03</div>
      <h3>城市漫游计划</h3>
      <p>以街区插画记录城市里被忽略的小角落。</p>
      <div class="tags"><span>插画</span><span>出版</span></div>
    </article>
  </div>
  <footer id="contact" class="footer">
    <span>© 2026 林夏视觉设计</span>
    <span>hello@linxia.design</span>
  </footer>
</main>`
  },
  {
    id: 'landing',
    name: '产品落地页',
    description: '清晰的产品介绍结构，包含首屏、功能亮点与转化按钮。',
    tags: ['产品', '营销', '浅色'],
    accent: '#2563eb',
    title: 'FlowNote — 让灵感有迹可循',
    page: { background: '#f6f8ff', color: '#0f172a', accent: '#2563eb', maxWidth: '1080px', padding: '28px 32px' },
    css: `
.nav { display: flex; align-items: center; justify-content: space-between; padding: 10px 0 28px; }
.brand { display: flex; align-items: center; gap: 10px; font-weight: 800; font-size: 1.1rem; color: #0f172a; }
.logo { width: 34px; height: 34px; border-radius: 10px; background: linear-gradient(135deg, #2563eb, #38bdf8); display: grid; place-items: center; color: #fff; font-size: 0.95rem; }
.nav-links { display: flex; align-items: center; gap: 22px; font-size: 0.92rem; }
.nav-links a { color: #475569; }
.nav button { padding: 0.55em 1.15em; font-size: 0.9rem; }
.hero { display: grid; grid-template-columns: 1.05fr 0.95fr; gap: 36px; align-items: center; padding: 26px 0 34px; }
.badge { display: inline-block; margin: 0 0 14px; padding: 5px 12px; border-radius: 999px; background: #dbeafe; color: #1d4ed8; font-size: 0.78rem; font-weight: 700; }
.hero h1 { margin: 0 0 14px; font-size: 2.7rem; line-height: 1.18; }
.hero .lead { font-size: 1.05rem; color: #475569; margin: 0 0 24px; }
.hero-actions { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.hero-actions .secondary { background: #fff; color: #1e293b; border: 1px solid #e2e8f0; box-shadow: 0 4px 12px rgba(15,23,42,0.06); }
.mockup { background: #fff; border-radius: 22px; padding: 18px; border: 1px solid #e2e8f0; box-shadow: 0 24px 60px rgba(37, 99, 235, 0.16); }
.mockup-bar { display: flex; gap: 6px; margin-bottom: 14px; }
.mockup-bar i { width: 10px; height: 10px; border-radius: 50%; background: #e2e8f0; display: block; }
.mock-row { height: 46px; border-radius: 12px; margin-bottom: 10px; background: linear-gradient(90deg, #eff6ff, #dbeafe); }
.mock-row.short { width: 68%; background: linear-gradient(90deg, #eef2ff, #e0e7ff); }
.mock-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 4px; }
.mock-grid div { height: 74px; border-radius: 12px; background: #f8fafc; border: 1px solid #e2e8f0; }
.features { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; margin: 26px 0 34px; }
.feature { background: #fff; border: 1px solid #e8edf7; border-radius: 18px; padding: 22px; }
.feature .ico { width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center; font-size: 1.2rem; margin-bottom: 12px; background: #eff6ff; }
.feature h3 { margin: 0 0 6px; font-size: 1.05rem; }
.feature p { margin: 0; font-size: 0.9rem; color: #64748b; }
.cta { background: linear-gradient(135deg, #1d4ed8, #0ea5e9); color: #fff; border-radius: 24px; padding: 34px; display: flex; align-items: center; justify-content: space-between; gap: 24px; flex-wrap: wrap; }
.cta h2 { margin: 0 0 6px; font-size: 1.6rem; color: #fff; }
.cta p { margin: 0; color: #dbeafe; }
.cta button { background: #fff; color: #1d4ed8; box-shadow: 0 8px 20px rgba(15,23,42,0.15); }
.footer { text-align: center; padding: 26px 0 8px; color: #94a3b8; font-size: 0.85rem; }
@media (max-width: 820px) { .hero { grid-template-columns: 1fr; } .features { grid-template-columns: 1fr; } .nav-links { display: none; } }
`,
    js: '',
    body: `
<main class="page-content">
  <nav class="nav">
    <div class="brand"><span class="logo">F</span>FlowNote</div>
    <div class="nav-links">
      <a href="#features">功能</a>
      <a href="#pricing">定价</a>
      <a href="#about">关于</a>
    </div>
    <button type="button">免费试用</button>
  </nav>
  <section class="hero">
    <div>
      <p class="badge">全新 2.0 版本 · 现已发布</p>
      <h1>让灵感有迹可循，让协作更轻盈</h1>
      <p class="lead">FlowNote 把零散的想法、会议纪要和待办事项收进同一个空间，用更自然的方式梳理你的每一天。</p>
      <div class="hero-actions">
        <button type="button">立即免费开始</button>
        <button type="button" class="secondary">观看演示</button>
      </div>
    </div>
    <div class="mockup">
      <div class="mockup-bar"><i></i><i></i><i></i></div>
      <div class="mock-row"></div>
      <div class="mock-row short"></div>
      <div class="mock-grid"><div></div><div></div><div></div><div></div></div>
    </div>
  </section>
  <h2 id="features" style="text-align:center; margin-bottom: 6px;">为什么选择 FlowNote</h2>
  <p style="text-align:center; color:#64748b; margin-bottom: 18px;">三个恰到好处的设计，让记录与整理不再费力。</p>
  <section class="features">
    <div class="feature">
      <div class="ico">✍️</div>
      <h3>丝滑记录</h3>
      <p>打开即写，支持快捷指令与智能模板，灵感不必等待。</p>
    </div>
    <div class="feature">
      <div class="ico">🧩</div>
      <h3>自由整理</h3>
      <p>双向链接与看板视图，让信息之间的关系一目了然。</p>
    </div>
    <div class="feature">
      <div class="ico">⚡</div>
      <h3>实时协作</h3>
      <p>评论、提醒与版本历史，团队同步只需一瞬间。</p>
    </div>
  </section>
  <section class="cta">
    <div>
      <h2>准备好开始了吗？</h2>
      <p>注册即可获得 14 天完整版体验，无需绑定信用卡。</p>
    </div>
    <button type="button">免费获取 FlowNote</button>
  </section>
  <footer class="footer">© 2026 FlowNote · 用心做好每一款效率工具</footer>
</main>`
  },
  {
    id: 'personal',
    name: '个人主页',
    description: '温柔粉色系个人名片，适合展示简介、社交链接与近况。',
    tags: ['个人', '简介', '柔和'],
    accent: '#db2777',
    title: '苏晚 · 个人主页',
    page: { background: '#fff7fb', color: '#3b2f4a', accent: '#db2777', maxWidth: '860px', padding: '56px 32px' },
    css: `
body { background: radial-gradient(circle at 20% 0%, #ffe4f1, transparent 45%), radial-gradient(circle at 90% 30%, #e0e7ff, transparent 40%), #fff7fb; }
.page-content { text-align: center; }
.profile-card { background: rgba(255,255,255,0.78); border: 1px solid rgba(219, 39, 119, 0.12); border-radius: 28px; padding: 42px 36px; box-shadow: 0 24px 60px rgba(219, 39, 119, 0.1); }
.avatar { width: 112px; height: 112px; margin: 0 auto 18px; border-radius: 36px; display: grid; place-items: center; font-size: 2.5rem; font-weight: 700; color: #fff; background: linear-gradient(135deg, #f472b6, #a78bfa); box-shadow: 0 14px 30px rgba(219,39,119,0.25); transform: rotate(-3deg); }
.profile-card h1 { margin: 0 0 6px; font-size: 2.2rem; }
.role { margin: 0 0 16px; color: #db2777; font-weight: 600; font-size: 0.95rem; letter-spacing: 0.06em; }
.bio { max-width: 560px; margin: 0 auto 24px; color: #6b5b7b; }
.socials { display: flex; justify-content: center; gap: 12px; flex-wrap: wrap; }
.socials a { display: inline-block; padding: 0.6em 1.25em; border-radius: 999px; border: 1px solid #fbcfe8; background: #fff; color: #be185d; font-weight: 600; font-size: 0.9rem; }
.socials a:hover { text-decoration: none; background: #fdf2f8; }
.socials a.primary { background: #db2777; color: #fff; border-color: #db2777; box-shadow: 0 8px 18px rgba(219,39,119,0.25); }
.section { margin-top: 34px; text-align: left; background: rgba(255,255,255,0.72); border: 1px solid rgba(219,39,119,0.1); border-radius: 22px; padding: 26px 28px; }
.section h2 { margin: 0 0 14px; font-size: 1.15rem; }
.now-list { list-style: none; padding: 0; margin: 0; }
.now-list li { display: flex; gap: 12px; align-items: flex-start; padding: 10px 0; border-bottom: 1px dashed #f3e8f4; color: #5b4b6b; }
.now-list li:last-child { border-bottom: 0; }
.now-list b { flex: 0 0 76px; color: #be185d; font-weight: 600; }
.quote { margin: 28px 0 0; padding: 18px 22px; border-radius: 18px; background: linear-gradient(135deg, #fdf2f8, #eef2ff); color: #7c3aed; font-style: italic; }
.footer { margin-top: 26px; color: #a78bb8; font-size: 0.85rem; }
`,
    js: '',
    body: `
<main class="page-content">
  <section class="profile-card">
    <div class="avatar">晚</div>
    <h1>苏晚</h1>
    <p class="role">插画师 · 独立开发者 · 咖啡爱好者</p>
    <p class="bio">喜欢把日常的小确幸画成温暖的插画，也喜欢用代码做一点有用的小工具。正在慢慢搭建属于自己的数字花园。</p>
    <div class="socials">
      <a class="primary" href="#now">最近在做</a>
      <a href="#contact">作品集</a>
      <a href="#contact">小红书</a>
      <a href="#contact">GitHub</a>
    </div>
  </section>
  <section id="now" class="section">
    <h2>最近在做</h2>
    <ul class="now-list">
      <li><b>创作</b><span>完成「二十四节气」系列插画的春日篇。</span></li>
      <li><b>学习</b><span>尝试用 Three.js 做一些可爱的小场景。</span></li>
      <li><b>阅读</b><span>重读《设计中的设计》，每天十页。</span></li>
    </ul>
  </section>
  <blockquote class="quote">“把热爱变成日常，把日常过成作品。”</blockquote>
  <footer id="contact" class="footer">© 2026 苏晚 · 联系邮箱 hi@suwan.studio</footer>
</main>`
  },
  {
    id: 'blog',
    name: '博客文章',
    description: '舒适阅读排版，适合长文、随笔与技术分享。',
    tags: ['博客', '文章', '阅读'],
    accent: '#0f766e',
    title: '慢下来，才能看清方向',
    page: { background: '#fbfaf7', color: '#1f2937', accent: '#0f766e', maxWidth: '760px', padding: '56px 32px' },
    css: `
.article-header { padding-bottom: 26px; border-bottom: 1px solid #e7e5e4; margin-bottom: 28px; }
.kicker { margin: 0 0 10px; color: #0f766e; font-weight: 700; font-size: 0.82rem; letter-spacing: 0.12em; }
.article-header h1 { margin: 0 0 16px; font-size: 2.35rem; line-height: 1.28; }
.meta { display: flex; align-items: center; gap: 12px; color: #78716c; font-size: 0.9rem; flex-wrap: wrap; }
.author-dot { width: 30px; height: 30px; border-radius: 50%; background: linear-gradient(135deg, #14b8a6, #0f766e); display: inline-grid; place-items: center; color: #fff; font-weight: 700; font-size: 0.8rem; }
.tags { display: flex; gap: 8px; margin-top: 14px; flex-wrap: wrap; }
.tags span { font-size: 0.78rem; padding: 4px 10px; border-radius: 999px; background: #ccfbf1; color: #0f766e; font-weight: 600; }
.lead { font-size: 1.12rem; color: #44403c; }
.page-content h2 { font-size: 1.45rem; margin-top: 1.8em; }
.page-content p { color: #374151; }
.article-footer { margin-top: 40px; padding: 22px 24px; border-radius: 18px; background: #f0fdfa; border: 1px solid #ccfbf1; display: flex; align-items: center; gap: 16px; }
.article-footer .avatar { width: 48px; height: 48px; border-radius: 50%; background: linear-gradient(135deg, #14b8a6, #0f766e); color: #fff; display: grid; place-items: center; font-weight: 700; flex: 0 0 auto; }
.article-footer p { margin: 0; font-size: 0.9rem; color: #115e59; }
.article-footer strong { display: block; color: #134e4a; margin-bottom: 2px; }
`,
    js: '',
    body: `
<main class="page-content">
  <header class="article-header">
    <p class="kicker">思考 · 随笔</p>
    <h1>慢下来，才能看清方向</h1>
    <div class="meta">
      <span class="author-dot">言</span>
      <span>沈知言</span>
      <span>·</span>
      <span>2026 年 5 月 18 日</span>
      <span>·</span>
      <span>约 6 分钟阅读</span>
    </div>
    <div class="tags"><span>生活</span><span>专注</span><span>写作</span></div>
  </header>
  <p class="lead">我们总以为效率来自更快地完成更多事情，但真正让人走远的，往往是停下来想清楚的那几分钟。</p>
  <p>过去一年，我试着每周留出一个没有安排的下午。不设目标，不列清单，只是散步、读书，或者坐在窗边发呆。起初这种「空白」让我有些不安，仿佛不忙起来就是在浪费时间。</p>
  <p>但慢慢地，我发现很多被忽略的念头会在这些空白里浮出来：一个搁置很久的项目突然有了新的思路，一段紧张的关系也找到了更柔软的表达方式。</p>
  <blockquote>“方向感不是从忙碌中挤出来的，它需要一点安静的空间慢慢显影。”</blockquote>
  <h2>给生活留一点余白</h2>
  <p>余白不是懒惰，而是一种主动的选择。它意味着我们愿意相信，停下来并不会错过什么，反而能让我们更清楚地看到真正重要的事。</p>
  <p>你可以从很小的地方开始：把通勤的最后十分钟留给观察，把睡前的十五分钟留给纸笔，或者只是认真喝完一杯茶。</p>
  <h2>三个小练习</h2>
  <ul>
    <li>每天写三行「此刻」：此刻看到、听到、想到的各一件。</li>
    <li>每周删掉一件可做可不做的事，把时间还给自己。</li>
    <li>遇到选择时，先问「我真正想要的是什么」，而不是「别人会怎么选」。</li>
  </ul>
  <p>慢下来不是退后，而是为了更笃定地向前。愿你在忙碌的世界里，仍然拥有属于自己的节奏。</p>
  <section class="article-footer">
    <div class="avatar">言</div>
    <p><strong>沈知言</strong>自由撰稿人，记录日常里的微小发现。每周更新一篇关于生活与成长的随笔。</p>
  </section>
</main>`
  },
  {
    id: 'resume',
    name: '个人简历',
    description: '专业双栏简历版式，突出经历、技能与联系方式。',
    tags: ['求职', '简历', '专业'],
    accent: '#0ea5e9',
    title: '陈一鸣 · 个人简历',
    page: { background: '#ffffff', color: '#1e293b', accent: '#0ea5e9', maxWidth: '960px', padding: '44px 40px' },
    css: `
.resume-header { display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; padding-bottom: 24px; border-bottom: 2px solid #0f172a; flex-wrap: wrap; }
.resume-header h1 { margin: 0 0 6px; font-size: 2.3rem; letter-spacing: 0.02em; }
.job-title { margin: 0; color: #0ea5e9; font-weight: 700; letter-spacing: 0.08em; font-size: 0.9rem; }
.contact { display: flex; flex-direction: column; gap: 4px; font-size: 0.88rem; color: #475569; text-align: right; }
.resume-grid { display: grid; grid-template-columns: 1.6fr 1fr; gap: 36px; margin-top: 28px; }
.resume-grid h2 { margin: 0 0 14px !important; font-size: 1rem !important; text-transform: uppercase; letter-spacing: 0.12em; color: #0f172a; padding-bottom: 8px; border-bottom: 1px solid #e2e8f0; }
.item { margin-bottom: 20px; }
.item-head { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; flex-wrap: wrap; }
.item-head h3 { margin: 0; font-size: 1.03rem; }
.item-head span { font-size: 0.82rem; color: #64748b; white-space: nowrap; }
.company { margin: 2px 0 8px; color: #0ea5e9; font-weight: 600; font-size: 0.88rem; }
.item ul { margin: 0; padding-left: 1.15em; color: #475569; font-size: 0.9rem; }
.item li { margin: 4px 0; }
.skill-group { margin-bottom: 18px; }
.skill-group h3 { margin: 0 0 8px; font-size: 0.9rem; color: #334155; }
.pills { display: flex; gap: 8px; flex-wrap: wrap; }
.pills span { font-size: 0.8rem; padding: 4px 11px; border-radius: 8px; background: #e0f2fe; color: #0369a1; font-weight: 600; }
.summary { font-size: 0.9rem; color: #475569; margin: 0; }
.award { font-size: 0.88rem; color: #475569; margin: 0 0 8px; }
@media (max-width: 720px) { .resume-grid { grid-template-columns: 1fr; } .contact { text-align: left; } }
`,
    js: '',
    body: `
<main class="page-content">
  <header class="resume-header">
    <div>
      <h1>陈一鸣</h1>
      <p class="job-title">资深前端工程师 · 全栈方向</p>
    </div>
    <div class="contact">
      <span>chenyiming@example.com</span>
      <span>138-0000-0000</span>
      <span>上海 · 可接受远程</span>
    </div>
  </header>
  <div class="resume-grid">
    <div>
      <h2>工作经历</h2>
      <div class="item">
        <div class="item-head"><h3>高级前端工程师</h3><span>2023.04 — 至今</span></div>
        <p class="company">星云科技有限公司</p>
        <ul>
          <li>负责企业级低代码平台的前端架构设计，支撑 20+ 业务团队。</li>
          <li>推动构建流程升级，首屏加载时间降低 42%，构建耗时缩短 60%。</li>
        </ul>
      </div>
      <div class="item">
        <div class="item-head"><h3>前端开发工程师</h3><span>2020.07 — 2023.03</span></div>
        <p class="company">青禾数字</p>
        <ul>
          <li>参与核心 SaaS 产品从 0 到 1 的研发，服务超过 5,000 家企业客户。</li>
          <li>设计并落地组件库与可视化图表规范，团队研发效率提升约 30%。</li>
        </ul>
      </div>
      <div class="item">
        <div class="item-head"><h3>前端实习生</h3><span>2019.06 — 2019.12</span></div>
        <p class="company">远山实验室</p>
        <ul>
          <li>参与数据可视化大屏开发，独立完成多套图表组件。</li>
        </ul>
      </div>
      <h2 style="margin-top: 28px !important;">教育背景</h2>
      <div class="item">
        <div class="item-head"><h3>计算机科学与技术 · 本科</h3><span>2016.09 — 2020.06</span></div>
        <p class="company">东海大学</p>
      </div>
    </div>
    <div>
      <h2>个人简介</h2>
      <p class="summary">热爱把复杂问题拆解成优雅的交互体验，注重工程质量和团队协作，持续关注前端性能与设计系统。</p>
      <h2 style="margin-top: 26px !important;">专业技能</h2>
      <div class="skill-group">
        <h3>前端核心</h3>
        <div class="pills"><span>JavaScript</span><span>TypeScript</span><span>React</span><span>Vue</span><span>CSS</span></div>
      </div>
      <div class="skill-group">
        <h3>工程与运维</h3>
        <div class="pills"><span>Node.js</span><span>Vite</span><span>Docker</span><span>CI/CD</span></div>
      </div>
      <div class="skill-group">
        <h3>设计协作</h3>
        <div class="pills"><span>Figma</span><span>设计系统</span><span>无障碍</span></div>
      </div>
      <h2 style="margin-top: 26px !important;">荣誉证书</h2>
      <p class="award">2024 年度最佳技术贡献奖</p>
      <p class="award">开源项目 star 数 3.2k+</p>
      <p class="award">英语 CET-6 · 技术文档写作</p>
    </div>
  </div>
</main>`
  },
  {
    id: 'event',
    name: '活动邀请',
    description: '高对比度活动海报页，展示时间、地点、议程与报名入口。',
    tags: ['活动', '邀请函', '霓虹'],
    accent: '#f472b6',
    title: '2026 夏日设计沙龙',
    page: { background: '#120c1f', color: '#f5f3ff', accent: '#f472b6', maxWidth: '920px', padding: '44px 32px' },
    css: `
body { background: radial-gradient(circle at 85% 10%, rgba(244,114,182,0.28), transparent 40%), radial-gradient(circle at 10% 85%, rgba(56,189,248,0.22), transparent 42%), #120c1f; }
.hero-event { padding: 40px 36px; border-radius: 28px; background: linear-gradient(135deg, rgba(244,114,182,0.18), rgba(139,92,246,0.16)); border: 1px solid rgba(244,114,182,0.3); margin-bottom: 28px; }
.badge { display: inline-block; margin: 0 0 16px; padding: 6px 14px; border-radius: 999px; background: rgba(244,114,182,0.18); color: #f9a8d4; font-weight: 700; font-size: 0.8rem; letter-spacing: 0.1em; }
.hero-event h1 { margin: 0 0 12px; font-size: 2.7rem; line-height: 1.2; background: linear-gradient(90deg, #f9a8d4, #c4b5fd, #7dd3fc); -webkit-background-clip: text; background-clip: text; color: transparent; }
.hero-event .sub { margin: 0 0 22px; color: #d8cff5; font-size: 1.05rem; }
.info-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
.info-card { background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1); border-radius: 16px; padding: 16px 18px; }
.info-card small { display: block; color: #a78bfa; font-size: 0.75rem; letter-spacing: 0.12em; margin-bottom: 6px; }
.info-card strong { display: block; font-size: 1.02rem; color: #fff; }
.info-card span { display: block; margin-top: 4px; font-size: 0.84rem; color: #c4b5fd; }
.about { padding: 24px 26px; border-radius: 20px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08); margin-bottom: 26px; }
.about h2 { margin: 0 0 10px; font-size: 1.25rem; }
.about p { margin: 0; color: #d8cff5; font-size: 0.95rem; }
.agenda { list-style: none; padding: 0; margin: 0 0 28px; }
.agenda li { display: flex; gap: 18px; padding: 14px 4px; border-bottom: 1px solid rgba(255,255,255,0.08); align-items: baseline; }
.agenda time { flex: 0 0 86px; color: #f9a8d4; font-weight: 700; font-size: 0.9rem; }
.agenda span { color: #e9e3ff; font-size: 0.95rem; }
.rsvp { text-align: center; padding: 28px 24px; border-radius: 22px; background: linear-gradient(135deg, #ec4899, #8b5cf6); box-shadow: 0 20px 50px rgba(168, 85, 247, 0.35); }
.rsvp h2 { margin: 0 0 6px; font-size: 1.4rem; color: #fff; }
.rsvp p { margin: 0 0 18px; color: #fce7f3; font-size: 0.92rem; }
.rsvp button { background: #fff; color: #be185d; box-shadow: 0 8px 22px rgba(15,23,42,0.2); }
.footer { text-align: center; margin-top: 24px; color: #9ca3af; font-size: 0.82rem; }
@media (max-width: 720px) { .info-grid { grid-template-columns: 1fr; } .hero-event h1 { font-size: 2rem; } }
`,
    js: '',
    body: `
<main class="page-content">
  <header class="hero-event">
    <p class="badge">SUMMER DESIGN SALON · VOL. 05</p>
    <h1>2026 夏日设计沙龙</h1>
    <p class="sub">一场关于色彩、交互与未来生活方式的灵感聚会，邀请每一位热爱创造的你。</p>
    <div class="info-grid">
      <div class="info-card"><small>DATE</small><strong>2026.07.18 周六</strong><span>14:00 — 18:00</span></div>
      <div class="info-card"><small>PLACE</small><strong>滨江艺术中心</strong><span>三层 · 星光剧场</span></div>
      <div class="info-card"><small>SEATS</small><strong>限量 120 席</strong><span>免费报名 · 先到先得</span></div>
    </div>
  </header>
  <section class="about">
    <h2>关于这场沙龙</h2>
    <p>我们邀请了来自产品设计、品牌视觉与创意技术领域的六位分享者，用轻松的对谈和真实案例，聊聊设计如何走进日常。现场还设有自由交流区和限定周边体验。</p>
  </section>
  <h2 style="margin-bottom: 8px;">活动议程</h2>
  <ul class="agenda">
    <li><time>14:00</time><span>签到入场 · 灵感墙互动</span></li>
    <li><time>14:30</time><span>主题分享：色彩如何传递情绪</span></li>
    <li><time>15:20</time><span>圆桌对谈：AI 时代的设计师</span></li>
    <li><time>16:10</time><span>茶歇与自由交流</span></li>
    <li><time>16:40</time><span>工作坊：半小时完成一张夏日海报</span></li>
  </ul>
  <section class="rsvp">
    <h2>期待在现场见到你</h2>
    <p>点击下方按钮预留席位，我们会将电子入场券发送到你的邮箱。</p>
    <button type="button">立即报名参加</button>
  </section>
  <footer class="footer">主办：夏日设计沙龙组委会 · 滨江艺术中心</footer>
</main>`
  }
];

function createTemplates() {
  for (const tpl of templates) {
    const dir = path.join(templatesRoot, tpl.id);
    fs.mkdirSync(dir, { recursive: true });
    const page = codegen.normalizePage(tpl.page);
    const css = codegen.buildInitialCss(page, tpl.css.trim());
    const js = tpl.js && tpl.js.trim() ? tpl.js : codegen.buildDefaultJs();
    const generated = codegen.generate({ html: tpl.body, title: tpl.title, page, css, js });
    writeFile(path.join(dir, 'index.html'), generated.html);
    writeFile(path.join(dir, 'styles.css'), generated.css);
    writeFile(path.join(dir, 'script.js'), generated.js);
    writeFile(path.join(dir, 'template.json'), JSON.stringify({
      id: tpl.id,
      name: tpl.name,
      description: tpl.description,
      tags: tpl.tags,
      accent: tpl.accent,
      thumb: 'thumb.svg'
    }, null, 2));
    writeFile(path.join(dir, 'thumb.svg'), makeThumb(tpl));
  }
}

function makeThumb(tpl) {
  const bg = tpl.page.background || '#ffffff';
  const accent = tpl.accent || '#4f46e5';
  const title = tpl.name;
  const dark = /^#(0|1|2)/i.test(bg);
  const text = dark ? '#ffffff' : '#111827';
  const sub = dark ? 'rgba(255,255,255,0.72)' : 'rgba(17,24,39,0.62)';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 300">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${bg}"/>
      <stop offset="1" stop-color="${accent}" stop-opacity="${dark ? '0.55' : '0.28'}"/>
    </linearGradient>
  </defs>
  <rect width="480" height="300" rx="20" fill="url(#g)"/>
  <circle cx="420" cy="40" r="90" fill="${accent}" opacity="0.28"/>
  <circle cx="70" cy="270" r="70" fill="${accent}" opacity="0.18"/>
  <rect x="34" y="34" width="132" height="16" rx="8" fill="${accent}" opacity="0.85"/>
  <rect x="34" y="64" width="250" height="22" rx="8" fill="${text}" opacity="0.88"/>
  <rect x="34" y="98" width="190" height="12" rx="6" fill="${sub}"/>
  <rect x="34" y="120" width="220" height="12" rx="6" fill="${sub}" opacity="0.7"/>
  <rect x="34" y="160" width="126" height="34" rx="10" fill="${accent}"/>
  <rect x="34" y="216" width="130" height="46" rx="12" fill="${text}" opacity="0.1"/>
  <rect x="176" y="216" width="130" height="46" rx="12" fill="${text}" opacity="0.1"/>
  <rect x="318" y="216" width="128" height="46" rx="12" fill="${text}" opacity="0.1"/>
  <text x="34" y="284" font-family="Microsoft YaHei, PingFang SC, sans-serif" font-size="16" font-weight="700" fill="${text}" opacity="0.82">${title}</text>
  <text x="446" y="284" text-anchor="end" font-family="Segoe UI, sans-serif" font-size="12" fill="${sub}">${tpl.tags.join(' · ')}</text>
</svg>`;
}

createBackgrounds();
createTemplates();
console.log('Assets generated:', {
  backgrounds: fs.readdirSync(backgroundsDir).length,
  templates: templates.map((t) => t.id)
});
