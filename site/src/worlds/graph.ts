import { anim, clamp, cssVar, env, fitCanvas, qs, qsa, rand, reset, runDemo, Scope } from '../env';
import { icon } from '../icons';
import { narrHTML, swapNarr, switchView, type NarrCopy } from '../narr';
import { buildShell, phaseHTML, setPhase, type WorldDef, type WorldInst } from '../types';

const COPY: NarrCopy[] = [
  {
    proj: 'GraphRAG-Agent',
    h: '资料散在八种格式里',
    p: 'PDF、DOCX、XLSX、PPTX、HTML、TXT、Markdown、CSV。问一句话，得翻遍每个文件。',
    note: '架构设计：基于 FastAPI 异步任务队列与 React 18 前端协同，统一接入八类常见办公与技术文档。',
  },
  {
    proj: 'GraphRAG-Agent',
    h: '文档变成实体与关系',
    p: '五阶段异步索引：解析、Markdown、分块、图谱抽取、向量化。图谱可以浏览，也能增量编辑。',
    note: '图谱引擎：支持主干概览、局部探索与完整图谱切换，实体与关系支持在画布内增量编辑。',
  },
  {
    proj: 'GraphRAG-Agent',
    h: '按范围提问，三种检索',
    p: 'KG-Only 只看图谱。RRF Agentic 启发式拆出子查询，向量、关键词、图谱三路召回融合并溯源。Auto 按图谱规模自动选。',
    note: '检索与安全：流式回答附带精准段落引用，支持 Fernet 加密的 BYOK 凭据本地存储与校验。',
  },
];

interface DocItem {
  f: string;
  tag: string;
  name: string;
  trait: string;
  clue?: boolean;
  excerpt: string;
  xrayTitle: string;
  xrayBody: string;
}

const DOCS: DocItem[] = [
  {
    f: 'pdf',
    tag: 'PDF',
    name: '季度复盘.pdf',
    trait: '多栏排版 · 18页',
    excerpt: 'Q1 准点率 94%，硬件项待供应链复核。',
    xrayTitle: '双栏跨页流断行',
    xrayBody: '<div class="xr-cols"><span><b>COL 1</b>交付准点率 94%<br/>硬件采购项待</span><span><b>COL 2</b>供应链复核<br/>节点：云舟计划</span></div>',
  },
  {
    f: 'docx',
    tag: 'DOCX',
    name: '评审会纪要.docx',
    trait: '会议纪要 · 32段',
    clue: true,
    excerpt: '预算评审因海屿科技报价未到顺延。',
    xrayTitle: '修订批注嵌套段落',
    xrayBody: '<div class="xr-doc"><em>§3.2 决议</em><span>预算评审因<b>海屿科技</b>报价未到顺延</span></div>',
  },
  {
    f: 'xlsx',
    tag: 'XLSX',
    name: '预算表.xlsx',
    trait: '多表公式 · 4表',
    clue: true,
    excerpt: '报价核对页「供应链分项」标记挂起。',
    xrayTitle: '跨工作表公式引用',
    xrayBody: '<div class="xr-fx"><code>fx</code><span>=VLOOKUP(供应商!B4, 报价!A:D, 4)</span></div>',
  },
  {
    f: 'pptx',
    tag: 'PPTX',
    name: '产品路线图.pptx',
    trait: '幻灯片 · 24页',
    excerpt: 'V2 要求合规与预算评审同周会签。',
    xrayTitle: '图文框非连续坐标',
    xrayBody: '<div class="xr-slides"><span>P12 · Q2 里程碑</span><span>P13 · 合规会签</span></div>',
  },
  {
    f: 'html',
    tag: 'HTML',
    name: '官网说明.html',
    trait: 'DOM结构 · 含表格',
    excerpt: '规格页列出云舟计划协作机构与边界。',
    xrayTitle: '嵌套 DOM 标签树',
    xrayBody: '<div class="xr-code">&lt;section data-org="北辰实验室"&gt;交付边界…&lt;/section&gt;</div>',
  },
  {
    f: 'md',
    tag: 'MD',
    name: '部署笔记.md',
    trait: '技术文档 · 11节',
    excerpt: '异步队列管线，图谱与向量双写同步。',
    xrayTitle: 'Markdown 层级块',
    xrayBody: '<div class="xr-code">## 异步索引管线<br/>- Graph + Vector 双写同步</div>',
  },
  {
    f: 'csv',
    tag: 'CSV',
    name: '供应商清单.csv',
    trait: '逗号分隔 · 48行',
    clue: true,
    excerpt: '海屿科技负责核心硬件报价（周远·苏州）。',
    xrayTitle: '分隔符定界行记录',
    xrayBody: '<div class="xr-code">org,owner,city<br/>海屿科技,周远,苏州</div>',
  },
  {
    f: 'txt',
    tag: 'TXT',
    name: '日志摘录.txt',
    trait: '纯文本 · 非结构化',
    excerpt: '北辰实验室完成合规初检材料归档。',
    xrayTitle: '无标题时序纯文本',
    xrayBody: '<div class="xr-code">[03-14] 北辰实验室 · 合规初检已归档</div>',
  },
];

type T = 'person' | 'place' | 'concept' | 'org' | 'date' | 'other';
type GraphMode = 'backbone' | 'local' | 'full';

interface NodeDef {
  id: string;
  t: T;
  k: number;
  src: string;
  cluster?: 'supply' | 'compliance';
  backbone?: boolean;
  local?: boolean;
}

const NODE_DEFS: NodeDef[] = [
  { id: '云舟计划', t: 'concept', k: 2.35, src: '季度复盘.pdf', backbone: true, local: true },
  { id: '林岚', t: 'person', k: 1.05, src: '评审会纪要.docx', backbone: true },
  { id: '周远', t: 'person', k: 1.05, src: '供应商清单.csv', backbone: true, local: true },
  { id: '许乔', t: 'person', k: 1.05, src: '评审会纪要.docx', backbone: true },
  { id: '陈简', t: 'person', k: 1, src: '部署笔记.md', backbone: true },
  { id: '方知', t: 'person', k: 1, src: '日志摘录.txt' },
  { id: '海屿科技', t: 'org', k: 1.2, src: '供应商清单.csv', backbone: true, local: true },
  { id: '北辰实验室', t: 'org', k: 1.08, src: '日志摘录.txt', backbone: true },
  { id: '苏州', t: 'place', k: 1, src: '供应商清单.csv', cluster: 'supply' },
  { id: '深圳', t: 'place', k: 1, src: '官网说明.html' },
  { id: '预算评审', t: 'concept', k: 1.22, src: '评审会纪要.docx', backbone: true, local: true },
  { id: '数据合规', t: 'concept', k: 1.15, src: '评审会纪要.docx', backbone: true, local: true },
  { id: '供应链', t: 'concept', k: 1.18, src: '预算表.xlsx', backbone: true, local: true },
  { id: '向量索引', t: 'concept', k: 1.1, src: '部署笔记.md', backbone: true },
  { id: '知识图谱', t: 'concept', k: 1.05, src: '部署笔记.md' },
  { id: '2026年Q1', t: 'date', k: 1, src: '季度复盘.pdf', backbone: true },
  { id: '2026年Q2', t: 'date', k: 1, src: '产品路线图.pptx', cluster: 'compliance' },
  { id: '评审会纪要', t: 'other', k: 1.05, src: '评审会纪要.docx', local: true },
  { id: '预算表', t: 'other', k: 1.05, src: '预算表.xlsx', cluster: 'supply', local: true },
  { id: '部署笔记', t: 'other', k: 1, src: '部署笔记.md' },
  { id: '报价单', t: 'other', k: 1.05, src: '预算表.xlsx', cluster: 'supply', local: true },
];

interface LinkDef {
  a: string;
  b: string;
  rel: string;
  edited?: boolean;
}

const LINK_DEFS: LinkDef[] = [
  { a: '云舟计划', b: '林岚', rel: '统筹' },
  { a: '云舟计划', b: '周远', rel: '对接' },
  { a: '云舟计划', b: '许乔', rel: '法务' },
  { a: '云舟计划', b: '陈简', rel: '架构' },
  { a: '云舟计划', b: '方知', rel: '测试' },
  { a: '云舟计划', b: '海屿科技', rel: '合作' },
  { a: '云舟计划', b: '北辰实验室', rel: '送检' },
  { a: '云舟计划', b: '预算评审', rel: '核心节点' },
  { a: '云舟计划', b: '数据合规', rel: '前置条件' },
  { a: '云舟计划', b: '供应链', rel: '依赖' },
  { a: '云舟计划', b: '向量索引', rel: '检索底座' },
  { a: '云舟计划', b: '2026年Q1', rel: '周期' },
  { a: '林岚', b: '预算评审', rel: '主持' },
  { a: '周远', b: '供应链', rel: '负责' },
  { a: '许乔', b: '数据合规', rel: '审核' },
  { a: '陈简', b: '向量索引', rel: '维护' },
  { a: '海屿科技', b: '供应链', rel: '供货' },
  { a: '海屿科技', b: '苏州', rel: '位于' },
  { a: '北辰实验室', b: '深圳', rel: '位于' },
  { a: '预算评审', b: '预算表', rel: '依据' },
  { a: '预算评审', b: '评审会纪要', rel: '记录于' },
  { a: '数据合规', b: '评审会纪要', rel: '同步挂起' },
  { a: '供应链', b: '报价单', rel: '等待' },
  { a: '向量索引', b: '知识图谱', rel: '融合' },
  { a: '知识图谱', b: '部署笔记', rel: '文档' },
  { a: '2026年Q1', b: '预算评审', rel: '排期' },
  { a: '2026年Q2', b: '数据合规', rel: '复核' },
  { a: '方知', b: '北辰实验室', rel: '驻场' },
  { a: '报价单', b: '海屿科技', rel: '出具方' },
];

const LEGEND: [T, string][] = [
  ['person', '人物'],
  ['concept', '概念'],
  ['org', '公司'],
  ['place', '地点'],
  ['date', '日期'],
  ['other', '其他'],
];
const STAGES = ['解析', 'Markdown', '分块', '图谱抽取', '向量化'];

interface GNode extends NodeDef {
  r: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
}

interface GLink {
  i: number;
  j: number;
  rel: string;
  edited?: boolean;
}

interface ClusterBox {
  id: 'supply' | 'compliance';
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  anchorNode: string;
}

function rows(): string {
  return DOCS.map(
    (d, i) => `
    <li class="gr-row-item">
      <button type="button" class="gr-row" data-doc-idx="${i}" data-no-advance>
        <span class="fmt" data-f="${d.f}">${d.tag}</span>
        <span class="gr-row-main">
          <span class="fn">${d.name}</span>
          <small class="tr">${d.trait}</small>
        </span>
        <span class="st" data-doc-st="${i}">待解析</span>
      </button>
    </li>`,
  ).join('');
}

function panelHTML(): string {
  return `
  <div class="gr-app" data-panel>
    <div class="gr-top">
      <span class="gr-logo">G</span>
      <b>GraphRAG Agent</b>
      <span class="gr-top-env">演示工作区 · 本地索引</span>
      <span class="gr-spacer"></span>
      ${icon('bell', 15)}
      <span class="gr-user"><i>o</i>owner</span>
    </div>
    <div class="gr-body">
      <aside class="gr-side">
        <div class="gr-kb">
          <span>云舟知识库</span>
          <small class="num">8 文档 · 312 实体</small>
        </div>
        <ul class="gr-nav">
          <li data-nav="docs">${icon('file', 15)}文档库</li>
          <li data-nav="graph">${icon('graph', 15)}知识图谱</li>
          <li data-nav="qa">${icon('chat', 15)}智能问答</li>
          <li>${icon('history', 15)}问答历史</li>
        </ul>
        <div class="gr-set">${icon('gear', 15)}<span>设置 · BYOK</span></div>
      </aside>
      <div class="gr-content">
        <section class="gr-view" data-view="docs">
          <header class="gr-vhead">
            <h3>文档库</h3>
            <span class="gr-sub num" data-docs-stat>8 个异构文件，尚未建立索引</span>
          </header>
          <div class="gr-rows-wrap">
            <div class="gr-scan-beam" data-scan-beam aria-hidden="true"></div>
            <ul class="gr-rows">${rows()}</ul>
          </div>
          <div class="gr-dilemma" data-dilemma data-no-advance>
            <div class="gr-dilemma-left">
              <div class="gr-dilemma-q">
                <span class="gr-dilemma-badge">${icon('search', 12)}跨文件困境</span>
                <b>「预算评审为什么延期了？」</b>
              </div>
              <p class="gr-dilemma-excerpt" data-doc-preview>点击或悬停上方文件，透视异构结构与线索片段。</p>
            </div>
            <div class="gr-xray" data-xray>
              <div class="gr-xray-head"><span>X-Ray 格式解剖</span><small data-xray-title>修订批注嵌套段落</small></div>
              <div class="gr-xray-body" data-xray-body></div>
            </div>
          </div>
        </section>

        <section class="gr-view" data-view="graph" hidden>
          <header class="gr-vhead gr-vhead-graph">
            <div class="gr-vhead-title">
              <h3>知识图谱</h3>
              <span class="gr-sub num" data-gstat>等待抽取</span>
            </div>
            <div class="gr-gtools" data-no-advance>
              <div class="gr-seg" role="group" aria-label="图谱视图模式">
                <button type="button" class="on" data-gmode="backbone">主干概览</button>
                <button type="button" data-gmode="local">局部探索</button>
                <button type="button" data-gmode="full">完整图谱</button>
              </div>
              <button type="button" class="gr-tool-btn" data-gedit>${icon('edit', 13)}<span>编辑图谱</span></button>
              <button type="button" class="gr-tool-btn icon-only" data-greset aria-label="重置图谱视图" title="重置视图">${icon('refresh', 13)}</button>
            </div>
          </header>
          <div class="gr-pipe-bar">
            <ol class="gr-stages" aria-label="五阶段索引">${STAGES.map((s) => `<li>${s}</li>`).join('')}</ol>
            <span class="gr-pipe-tel num" data-pipe-tel>0 / 5 阶段</span>
          </div>
          <div class="gr-canvaswrap" data-no-advance>
            <canvas class="gr-canvas" role="img" aria-label="云舟项目知识图谱可视化，支持悬停与点击查看节点"></canvas>
            <div class="gr-edit-toast" data-edit-toast hidden>${icon('checkCircle', 13)}<span>已增量保存关系：海屿科技 —[报价延迟]→ 预算评审</span></div>
            <div class="gr-inspector" data-inspector hidden>
              <div class="gr-ins-head">
                <span class="gr-ins-dot" data-ins-dot></span>
                <b data-ins-name>云舟计划</b>
                <small data-ins-type>概念</small>
              </div>
              <p class="gr-ins-meta num" data-ins-meta>关联 12 条关系 · 来源：季度复盘.pdf</p>
            </div>
          </div>
          <div class="gr-legend-bar" data-no-advance>
            <ul class="gr-legend" aria-label="实体类型筛选">
              <li><button type="button" class="on" data-t="all">全部类型</button></li>
              ${LEGEND.map(([t, n]) => `<li><button type="button" data-t="${t}">${n}</button></li>`).join('')}
            </ul>
            <span class="gr-canvas-hint">点击节点展开</span>
          </div>
        </section>

        <section class="gr-view" data-view="qa" hidden>
          <div class="qa">
            <div class="qa-scope-bar">
              <span class="qa-scope-label">检索范围</span>
              <ul class="qa-doc-chips">
                <li class="on"><i></i><span>评审会纪要.docx</span><small class="num">172</small></li>
                <li class="on"><i></i><span>预算表.xlsx</span><small class="num">140</small></li>
              </ul>
              <span class="qa-scope-total num">联合 <b>312 节点 (&gt;200)</b></span>
            </div>
            <div class="qa-main">
              <div class="qa-chat">
                <header class="qa-head">
                  <b>联合问答</b>
                  <div class="gr-seg" data-no-advance role="group" aria-label="检索模式">
                    <button type="button" data-m="kg">KG-Only</button>
                    <button type="button" data-m="rrf">RRF Agentic</button>
                    <button type="button" data-m="auto">Auto</button>
                  </div>
                </header>
                <div class="qa-trace" data-qa-trace data-no-advance></div>
                <div class="qa-thread">
                  <div class="bub user" data-user></div>
                  <div class="bub ai" data-ai></div>
                  <div class="qa-kg-path" data-kg-path hidden>
                    <span>两跳子图路径</span>
                    <code>预算评审 ←[依赖]— 供应链 ←[供货]— 海屿科技</code>
                  </div>
                </div>
                <div class="qa-input" aria-hidden="true">
                  <span>输入问题，检索文档与图谱…</span>
                  <span class="send">${icon('send', 13)}发送</span>
                </div>
              </div>
              <aside class="qa-side" data-no-advance>
                <h4>检索透视</h4>
                <div class="qa-side-body">
                  <div class="qa-mode" data-mode></div>
                  <div class="qa-rrf" data-rrf-box>
                    <div class="qa-rrf-head"><span>三路 RRF 融合</span><small class="num" data-rrf-stat>融合启用</small></div>
                    <div class="qa-rrf-row" data-lane="vec"><span>向量语义</span><i class="bar"><b></b></i><em class="num" data-rrf-val="0">0.84</em></div>
                    <div class="qa-rrf-row" data-lane="kw"><span>关键词</span><i class="bar"><b></b></i><em class="num" data-rrf-val="1">0.78</em></div>
                    <div class="qa-rrf-row" data-lane="kg"><span>图谱两跳</span><i class="bar"><b></b></i><em class="num" data-rrf-val="2">0.91</em></div>
                  </div>
                  <details class="qa-fold" data-sub-fold open hidden>
                    <summary>启发式子查询拆解</summary>
                    <ul class="qa-sub" data-sub></ul>
                  </details>
                  <details class="qa-fold" data-src-fold open hidden>
                    <summary>可溯源原文片段</summary>
                    <ul class="qa-src" data-src></ul>
                  </details>
                </div>
              </aside>
            </div>
          </div>
        </section>
      </div>
    </div>
  </div>`;
}

function create(): WorldInst {
  const nav = `<span class="gr-brand" data-bridge="brand"><span class="gr-mark">G</span><span>GraphRAG-Agent</span></span>${phaseHTML()}`;
  const main = `<div class="gr-grid">${narrHTML()}<div class="gr-stage">${panelHTML()}</div></div>`;
  const root = buildShell('graph', 'GraphRAG-Agent 展示', nav, main);
  const amb = document.createElement('canvas');
  amb.className = 'ambient';
  amb.setAttribute('aria-hidden', 'true');
  root.prepend(amb);

  const narr = qs(root, '[data-narr]');
  const panel = qs(root, '[data-panel]');
  const stage = qs(root, '.gr-stage');

  let scope = new Scope();
  let beat = -1;
  let activeScanFormat = -1;

  /* ---------- ambient: document shards gathering into a living signal graph ---------- */
  const actx = amb.getContext('2d');
  const fmtKeys = ['--fmt-pdf', '--fmt-docx', '--fmt-xlsx', '--fmt-pptx', '--fmt-html', '--fmt-md', '--fmt-csv', '--fmt-txt'];
  interface Sh {
    sx: number;
    sy: number;
    gx: number;
    gy: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    vr: number;
    c: string;
    fmtIdx: number;
    ph: number;
    link: number[];
  }
  interface AmbPulse {
    from: number;
    to: number;
    t: number;
    spd: number;
  }
  let shards: Sh[] = [];
  let ambPulses: AmbPulse[] = [];
  let aW = 0;
  let aH = 0;
  let aD = 1;
  let aRaf = 0;
  let aRun = false;
  let aMorph = 0;
  let aTarget = 0;
  const aptr = { x: -999, y: -999 };

  function initAmbient() {
    if (!actx) return;
    const f = fitCanvas(amb);
    aW = f.w;
    aH = f.h;
    aD = f.dpr;
    const n = env.low ? 26 : 46;
    const cols = fmtKeys.map((k) => cssVar(root, k));
    shards = Array.from({ length: n }, (_, i) => {
      const a = i * 2.399963;
      const rad = 0.32 + 0.62 * Math.sqrt((i + 0.5) / n);
      return {
        sx: rand(0, aW),
        sy: rand(0, aH),
        gx: aW * 0.5 + Math.cos(a) * rad * aW * 0.62,
        gy: aH * 0.52 + Math.sin(a) * rad * aH * 0.62,
        x: rand(-80, aW + 80),
        y: rand(-80, aH + 80),
        vx: 0,
        vy: 0,
        rot: rand(-0.6, 0.6),
        vr: rand(-0.004, 0.004),
        c: cols[i % cols.length],
        fmtIdx: i % cols.length,
        ph: rand(0, 6.28),
        link: [],
      };
    });
    shards.forEach((s, i) => {
      const near = shards
        .map((o, j) => ({ j, d: (o.gx - s.gx) ** 2 + (o.gy - s.gy) ** 2 }))
        .filter((o) => o.j !== i)
        .sort((a, b) => a.d - b.d)
        .slice(0, 2);
      s.link = near.map((o) => o.j);
    });
    ambPulses = env.low
      ? []
      : shards.slice(0, 14).map((s, idx) => ({
          from: idx,
          to: s.link[0] ?? (idx + 1) % shards.length,
          t: rand(0, 1),
          spd: rand(0.004, 0.009),
        }));
  }

  function aStep(t: number) {
    if (!actx || !aRun) return;
    aMorph += (aTarget - aMorph) * 0.035;
    actx.setTransform(aD, 0, 0, aD, 0, 0);
    actx.clearRect(0, 0, aW, aH);
    const interact = !env.low && !env.reduced;
    actx.lineWidth = 1;
    actx.strokeStyle = cssVar(root, '--edge');
    const pulseCol = cssVar(root, '--g-pulse');
    if (aMorph > 0.05) {
      actx.globalAlpha = 0.34 * aMorph;
      actx.beginPath();
      shards.forEach((s) =>
        s.link.forEach((j) => {
          actx.moveTo(s.x, s.y);
          actx.lineTo(shards[j].x, shards[j].y);
        }),
      );
      actx.stroke();
    }
    for (const s of shards) {
      const isLitShard = beat === 0 && activeScanFormat >= 0 && s.fmtIdx === activeScanFormat;
      const pull = isLitShard ? 0.16 : 0;
      const baseTx = aTarget ? s.gx : s.sx + Math.sin(t * 0.0004 + s.ph) * 30;
      const baseTy = aTarget ? s.gy : s.sy + Math.cos(t * 0.00035 + s.ph) * 24;
      const tx = baseTx + (aW * 0.62 - baseTx) * pull;
      const ty = baseTy + (aH * 0.5 - baseTy) * pull;
      let ax = (tx - s.x) * (isLitShard ? 0.03 : 0.012);
      let ay = (ty - s.y) * (isLitShard ? 0.03 : 0.012);
      if (interact) {
        const dx = s.x - aptr.x;
        const dy = s.y - aptr.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 14000) {
          const d = Math.sqrt(d2) || 1;
          const f = (1 - d2 / 14000) * 0.9;
          ax += (dx / d) * f;
          ay += (dy / d) * f;
        }
      }
      s.vx = (s.vx + ax) * 0.9;
      s.vy = (s.vy + ay) * 0.9;
      s.x += s.vx;
      s.y += s.vy;
      s.rot += s.vr * (1 - aMorph);
      actx.save();
      actx.translate(s.x, s.y);
      actx.rotate(s.rot * (1 - aMorph));
      actx.fillStyle = s.c;
      actx.globalAlpha = isLitShard ? 0.85 : 0.42;
      const w = 15;
      const h = 19;
      const m = aMorph;
      const rr = (Math.min(w, h) / 2) * m + 2 * (1 - m);
      const ww = w + (11 - w) * m;
      const hh = h + (11 - h) * m;
      actx.beginPath();
      actx.roundRect(-ww / 2, -hh / 2, ww, hh, rr);
      actx.fill();
      if (isLitShard) {
        actx.strokeStyle = pulseCol;
        actx.lineWidth = 1.6;
        actx.stroke();
      }
      if (m < 0.6) {
        actx.globalAlpha = 0.5 * (1 - m);
        actx.fillStyle = cssVar(root, '--color-paper');
        for (let k = 0; k < 3; k++) actx.fillRect(-w / 2 + 3, -h / 2 + 5 + k * 4, w - 6 - (k === 2 ? 4 : 0), 1.4);
      }
      actx.restore();
    }
    if (aMorph > 0.3 && !env.reduced) {
      actx.fillStyle = pulseCol;
      for (const p of ambPulses) {
        p.t = (p.t + p.spd) % 1;
        const a = shards[p.from];
        const b = shards[p.to];
        if (!a || !b) continue;
        const px = a.x + (b.x - a.x) * p.t;
        const py = a.y + (b.y - a.y) * p.t;
        actx.globalAlpha = Math.sin(p.t * Math.PI) * 0.58 * aMorph;
        actx.beginPath();
        actx.arc(px, py, 2.3, 0, 6.283);
        actx.fill();
      }
    }
    actx.globalAlpha = 1;
    aRaf = requestAnimationFrame(aStep);
  }

  function runAmbient() {
    if (!actx || aRun) return;
    initAmbient();
    if (env.reduced) {
      aMorph = aTarget;
      shards.forEach((s) => {
        s.x = aTarget ? s.gx : s.sx;
        s.y = aTarget ? s.gy : s.sy;
      });
      aRun = true;
      aStep(0);
      aRun = false;
      return;
    }
    aRun = true;
    aRaf = requestAnimationFrame(aStep);
  }

  const onPtr = (e: PointerEvent) => {
    const r = amb.getBoundingClientRect();
    aptr.x = e.clientX - r.left;
    aptr.y = e.clientY - r.top;
    if (!env.reduced && !env.low) {
      const rx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ry = (e.clientY / window.innerHeight - 0.5) * 2;
      panel.style.transform = `perspective(1600px) rotateY(${(-rx * 1.8).toFixed(2)}deg) rotateX(${(ry * 1.3).toFixed(2)}deg)`;
    }
  };
  const onPtrLeave = () => {
    aptr.x = -999;
    aptr.y = -999;
    panel.style.transform = '';
  };
  root.addEventListener('pointermove', onPtr);
  root.addEventListener('pointerleave', onPtrLeave);
  const onResizeAmb = () => {
    if (actx && (aRun || env.reduced)) {
      const was = aRun;
      aRun = false;
      cancelAnimationFrame(aRaf);
      initAmbient();
      aRun = was;
      if (was) aRaf = requestAnimationFrame(aStep);
    }
  };
  window.addEventListener('resize', onResizeAmb);

  /* ---------- Beat 0: X-Ray format anatomy & shard sync ---------- */
  const docBtns = qsa<HTMLButtonElement>(root, '[data-doc-idx]');
  const docPreview = qs(root, '[data-doc-preview]');
  const xrayTitle = qs(root, '[data-xray-title]');
  const xrayBody = qs(root, '[data-xray-body]');
  const docsStat = qs(root, '[data-docs-stat]');
  const scanBeam = qs(root, '[data-scan-beam]');
  const dilemmaEl = qs(root, '[data-dilemma]');

  const selectDocPreview = (i: number) => {
    const d = DOCS[i];
    if (!d) return;
    activeScanFormat = i;
    docBtns.forEach((b, k) => b.classList.toggle('is-inspected', k === i));
    docPreview.innerHTML = `<b>${d.name}</b>：${d.excerpt}`;
    xrayTitle.textContent = d.xrayTitle;
    xrayBody.innerHTML = d.xrayBody;
  };
  docBtns.forEach((b, i) => {
    b.addEventListener('mouseenter', () => {
      if (beat === 0) selectDocPreview(i);
    });
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      selectDocPreview(i);
    });
  });

  /* ---------- Beat 1: collision-free interactive HiDPI knowledge graph ---------- */
  const gcv = qs<HTMLCanvasElement>(root, '.gr-canvas');
  const gctx = gcv.getContext('2d');
  const nodes: GNode[] = NODE_DEFS.map((d) => ({ ...d, r: 10 * d.k, x: 0, y: 0, vx: 0, vy: 0, born: Infinity }));
  const idx = new Map(nodes.map((n, i) => [n.id, i]));
  const baseLinks: GLink[] = LINK_DEFS.map((l) => ({ i: idx.get(l.a)!, j: idx.get(l.b)!, rel: l.rel }));
  const editedLink: GLink = { i: idx.get('海屿科技')!, j: idx.get('预算评审')!, rel: '报价延迟', edited: true };
  let gMode: GraphMode = 'backbone';
  let typeFilter: T | 'all' = 'all';
  let expandedClusters = new Set<'supply' | 'compliance'>();
  let editSaved = false;
  let hoverIdx = -1;
  let hoverCluster: 'supply' | 'compliance' | null = null;
  let selectedIdx = -1;

  const nodeColor: Record<string, string> = {};
  const typeLabel: Record<T, string> = {
    person: '人物',
    place: '地点',
    concept: '概念',
    org: '公司',
    date: '日期',
    other: '其他',
  };
  let gW = 0;
  let gH = 0;
  let gD = 1;
  let gRaf = 0;
  let gRun = false;
  let gLaid = false;
  let lastCount = -1;
  let clusters: ClusterBox[] = [];

  const gstat = qs(root, '[data-gstat]');
  const gmodeBtns = qsa<HTMLButtonElement>(root, '[data-gmode]');
  const geditBtn = qs<HTMLButtonElement>(root, '[data-gedit]');
  const gresetBtn = qs<HTMLButtonElement>(root, '[data-greset]');
  const editToast = qs(root, '[data-edit-toast]');
  const inspector = qs(root, '[data-inspector]');
  const insDot = qs(root, '[data-ins-dot]');
  const insName = qs(root, '[data-ins-name]');
  const insType = qs(root, '[data-ins-type]');
  const insMeta = qs(root, '[data-ins-meta]');
  const legendBtns = qsa<HTMLButtonElement>(root, '.gr-legend button');

  function activeLinks(): GLink[] {
    return editSaved ? [...baseLinks, editedLink] : baseLinks;
  }

  function isNodeVisibleInMode(n: GNode): boolean {
    if (gMode === 'full') return true;
    if (gMode === 'local') return !!n.local;
    if (n.cluster && expandedClusters.has(n.cluster)) return true;
    return !!n.backbone;
  }

  const NODE_POS: Record<string, [number, number]> = {
    云舟计划: [0.5, 0.5],
    '2026年Q1': [0.24, 0.16],
    预算评审: [0.4, 0.19],
    北辰实验室: [0.27, 0.34],
    林岚: [0.13, 0.39],
    深圳: [0.1, 0.21],
    预算表: [0.39, 0.36],
    方知: [0.32, 0.49],
    许乔: [0.58, 0.17],
    数据合规: [0.68, 0.32],
    评审会纪要: [0.54, 0.33],
    '2026年Q2': [0.85, 0.36],
    海屿科技: [0.18, 0.57],
    供应链: [0.33, 0.7],
    周远: [0.47, 0.83],
    苏州: [0.09, 0.69],
    报价单: [0.26, 0.84],
    向量索引: [0.77, 0.54],
    陈简: [0.65, 0.76],
    知识图谱: [0.87, 0.67],
    部署笔记: [0.8, 0.84],
  };

  function layout() {
    const f = fitCanvas(gcv);
    gW = f.w;
    gH = f.h;
    gD = f.dpr;
    LEGEND.forEach(([t]) => (nodeColor[t] = cssVar(root, `--node-${t}`)));
    const sx = gW / 540;
    const sy = gH / 320;
    const s = Math.min(sx, sy);

    clusters = [
      {
        id: 'compliance',
        label: '合规条款 · 6',
        x: clamp(gW * 0.85, 66, gW - 66),
        y: clamp(gH * 0.16, 26, gH - 46),
        w: 96,
        h: 28,
        anchorNode: '数据合规',
      },
      {
        id: 'supply',
        label: '供应链细项 · 8',
        x: clamp(gW * 0.15, 66, gW - 66),
        y: clamp(gH * 0.81, 26, gH - 46),
        w: 102,
        h: 28,
        anchorNode: '供应链',
      },
    ];

    const targets = nodes.map((n) => {
      const p = NODE_POS[n.id] ?? [0.5, 0.5];
      return { x: gW * p[0], y: gH * p[1] };
    });

    nodes.forEach((n, i) => {
      n.x = targets[i].x;
      n.y = targets[i].y;
      n.vx = 0;
      n.vy = 0;
      n.r = i === 0 ? Math.max(24, 11 * n.k * s) : Math.max(8.5, 10 * n.k * s);
    });

    // Bounded label-box collision separation while preserving balanced quadrant positions
    const minX = 64 * Math.max(0.82, sx);
    const minY = 38 * Math.max(0.82, sy);
    for (let it = 0; it < 45; it++) {
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          if (Math.abs(dx) < minX && Math.abs(dy) < minY) {
            const pushX = (minX - Math.abs(dx)) * 0.14 * (dx >= 0 ? 1 : -1);
            const pushY = (minY - Math.abs(dy)) * 0.18 * (dy >= 0 ? 1 : -1);
            if (i > 0) {
              a.x += pushX;
              a.y += pushY;
            }
            if (j > 0) {
              b.x -= pushX;
              b.y -= pushY;
            }
          }
        }
      }

      nodes.forEach((n, i) => {
        if (i === 0) {
          n.x = targets[0].x;
          n.y = targets[0].y;
          return;
        }
        // Gentle anchor spring so nodes never drift into a pile
        n.x += (targets[i].x - n.x) * 0.08;
        n.y += (targets[i].y - n.y) * 0.08;

        // Keep backbone nodes clear of the two collapsed cluster capsule rects
        if (n.backbone) {
          for (const cl of clusters) {
            const dx = n.x - cl.x;
            const dy = n.y - cl.y;
            const clearX = cl.w / 2 + 34;
            const clearY = cl.h / 2 + 24;
            if (Math.abs(dx) < clearX && Math.abs(dy) < clearY) {
              const penX = clearX - Math.abs(dx);
              const penY = clearY - Math.abs(dy);
              if (penX < penY) n.x += penX * 0.35 * (dx >= 0 ? 1 : -1);
              else n.y += penY * 0.35 * (dy >= 0 ? 1 : -1);
            }
          }
        }

        n.x = clamp(n.x, n.r + 36, gW - n.r - 36);
        n.y = clamp(n.y, n.r + 18, gH - n.r - 28);
      });
    }

    gLaid = true;
  }

  function updateInspector() {
    const target = selectedIdx >= 0 ? selectedIdx : hoverIdx;
    if (target < 0 || !nodes[target] || nodes[target].born > performance.now() || !isNodeVisibleInMode(nodes[target])) {
      inspector.hidden = true;
      return;
    }
    const n = nodes[target];
    const deg = activeLinks().filter((l) => l.i === target || l.j === target).length;
    inspector.hidden = false;
    insDot.style.background = nodeColor[n.t] || cssVar(root, '--g-ui-accent');
    insName.textContent = n.id;
    insType.textContent = typeLabel[n.t];
    insMeta.textContent = `关联 ${deg} 条关系 · 来源：${n.src}`;
  }

  function ensureVisibleNodesBorn() {
    const now = performance.now();
    nodes.forEach((n, k) => {
      if (isNodeVisibleInMode(n) && n.born > now + 2000) {
        n.born = now + k * 25;
      }
    });
  }

  function gDraw(t: number) {
    if (!gctx || !gLaid) return;
    const now = performance.now();
    gctx.setTransform(gD, 0, 0, gD, 0, 0);
    gctx.clearRect(0, 0, gW, gH);

    // Apply subtle spring settling on vx/vy
    if (!env.reduced) {
      nodes.forEach((n, i) => {
        if (i === 0) return;
        n.x = clamp(n.x + n.vx, n.r + 38, gW - n.r - 38);
        n.y = clamp(n.y + n.vy, n.r + 22, gH - n.r - 32);
        n.vx *= 0.88;
        n.vy *= 0.88;
      });
    }

    const al = (n: GNode) => (isNodeVisibleInMode(n) ? clamp((now - n.born) / 380, 0, 1) : 0);
    const focusIdx = selectedIdx >= 0 ? selectedIdx : hoverIdx;
    const links = activeLinks();
    const adjacent = new Set<number>();
    if (focusIdx >= 0) {
      adjacent.add(focusIdx);
      links.forEach((l) => {
        if (l.i === focusIdx) adjacent.add(l.j);
        if (l.j === focusIdx) adjacent.add(l.i);
      });
    }

    const edgeColor = cssVar(root, '--edge');
    const accentColor = cssVar(root, '--g-ui-accent');
    const pulseColor = cssVar(root, '--g-pulse');
    const ink = cssVar(root, '--g-ui-ink');
    const sheet = cssVar(root, '--g-ui-sheet');
    const accInk = cssVar(root, '--g-ui-accent-ink');
    const clusterRing = cssVar(root, '--g-cluster-ring');
    const bodyFont = cssVar(root, '--font-body');

    const pos = (n: GNode, i: number) => ({
      x: n.x + (env.reduced ? 0 : Math.sin(t * 0.00085 + i) * 1.4),
      y: n.y + (env.reduced ? 0 : Math.cos(t * 0.001 + i * 1.3) * 1.4),
    });

    // Draw curved directed edges
    links.forEach((l, li) => {
      const a = nodes[l.i];
      const b = nodes[l.j];
      const p = Math.min(al(a), al(b));
      if (p <= 0) return;
      const pa = pos(a, l.i);
      const pb = pos(b, l.j);
      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = -dy / dist;
      const ny = dx / dist;
      const bend = ((li % 2 === 0 ? 1 : -1) * Math.min(18, dist * 0.13)) * (l.edited ? 1.8 : 1);
      const cx = (pa.x + pb.x) / 2 + nx * bend;
      const cy = (pa.y + pb.y) / 2 + ny * bend;

      const isFocusEdge = focusIdx >= 0 && (l.i === focusIdx || l.j === focusIdx);
      const isDimmed = (focusIdx >= 0 && !isFocusEdge) || (typeFilter !== 'all' && a.t !== typeFilter && b.t !== typeFilter);
      gctx.strokeStyle = l.edited || isFocusEdge ? accentColor : edgeColor;
      gctx.lineWidth = l.edited ? 2.2 : isFocusEdge ? 1.9 : 1.15;
      gctx.globalAlpha = (isDimmed ? 0.16 : l.edited ? 0.95 : isFocusEdge ? 0.88 : 0.56) * p;

      const ex = pa.x + dx * p;
      const ey = pa.y + dy * p;
      const qx = pa.x + (cx - pa.x) * p;
      const qy = pa.y + (cy - pa.y) * p;
      gctx.beginPath();
      gctx.moveTo(pa.x, pa.y);
      gctx.quadraticCurveTo(qx, qy, ex, ey);
      gctx.stroke();

      if (p > 0.85) {
        const tx = pb.x - qx;
        const ty = pb.y - qy;
        const ang = Math.atan2(ty, tx);
        const ax = pb.x - Math.cos(ang) * (b.r + 3);
        const ay = pb.y - Math.sin(ang) * (b.r + 3);
        gctx.fillStyle = l.edited || isFocusEdge ? accentColor : edgeColor;
        gctx.beginPath();
        gctx.moveTo(ax, ay);
        gctx.lineTo(ax - Math.cos(ang - 0.42) * 6, ay - Math.sin(ang - 0.42) * 6);
        gctx.lineTo(ax - Math.cos(ang + 0.42) * 6, ay - Math.sin(ang + 0.42) * 6);
        gctx.closePath();
        gctx.fill();
      }

      if (!env.reduced && !isDimmed && p >= 1 && (li % 4 === 0 || l.edited || isFocusEdge)) {
        const pt = (t * 0.00055 + li * 0.23) % 1;
        const u = 1 - pt;
        const px = u * u * pa.x + 2 * u * pt * cx + pt * pt * pb.x;
        const py = u * u * pa.y + 2 * u * pt * cy + pt * pt * pb.y;
        gctx.globalAlpha = Math.sin(pt * Math.PI) * 0.9;
        gctx.fillStyle = l.edited ? accentColor : pulseColor;
        gctx.beginPath();
        gctx.arc(px, py, l.edited ? 3 : 2.1, 0, 6.283);
        gctx.fill();
      }

      if ((isFocusEdge || l.edited) && p >= 0.95) {
        const mx = 0.25 * pa.x + 0.5 * cx + 0.25 * pb.x;
        const my = 0.25 * pa.y + 0.5 * cy + 0.25 * pb.y;
        gctx.font = `600 10px ${bodyFont}`;
        const tw = gctx.measureText(l.rel).width + 10;
        gctx.globalAlpha = 0.95;
        gctx.fillStyle = l.edited ? accentColor : sheet;
        gctx.strokeStyle = accentColor;
        gctx.lineWidth = 1;
        gctx.beginPath();
        gctx.roundRect(mx - tw / 2, my - 9, tw, 18, 9);
        gctx.fill();
        if (!l.edited) gctx.stroke();
        gctx.fillStyle = l.edited ? accInk : accentColor;
        gctx.textAlign = 'center';
        gctx.textBaseline = 'middle';
        gctx.fillText(l.rel, mx, my + 0.5);
      }
    });

    // Draw collapsed capsule clusters in backbone mode (cleanly fitted, zero overflow)
    if (gMode === 'backbone') {
      clusters.forEach((cl) => {
        if (expandedClusters.has(cl.id)) return;
        const anchorIdx = idx.get(cl.anchorNode)!;
        const anchor = nodes[anchorIdx];
        if (!anchor || al(anchor) < 0.5) return;
        const ap = pos(anchor, anchorIdx);
        gctx.globalAlpha = 0.65;
        gctx.strokeStyle = clusterRing;
        gctx.lineWidth = 1.2;
        gctx.setLineDash([4, 3]);
        gctx.beginPath();
        gctx.moveTo(ap.x, ap.y);
        gctx.lineTo(cl.x, cl.y);
        gctx.stroke();

        const isHov = hoverCluster === cl.id;
        gctx.globalAlpha = isHov ? 1 : 0.94;
        gctx.fillStyle = clusterRing;
        gctx.beginPath();
        gctx.roundRect(cl.x - cl.w / 2, cl.y - cl.h / 2, cl.w, cl.h, 14);
        gctx.fill();

        gctx.strokeStyle = isHov ? accentColor : ink;
        gctx.lineWidth = isHov ? 2 : 1.3;
        gctx.beginPath();
        gctx.roundRect(cl.x - cl.w / 2 - 3, cl.y - cl.h / 2 - 3, cl.w + 6, cl.h + 6, 17);
        gctx.stroke();
        gctx.setLineDash([]);

        gctx.fillStyle = accInk;
        gctx.textAlign = 'center';
        gctx.textBaseline = 'middle';
        gctx.font = `700 10.5px ${bodyFont}`;
        gctx.fillText(cl.label, cl.x, cl.y + 0.5);
        gctx.fillStyle = ink;
        gctx.font = `500 9.5px ${bodyFont}`;
        gctx.fillText('点击展开', cl.x, cl.y + cl.h / 2 + 12);
      });
    }

    // Draw entity nodes
    gctx.textAlign = 'center';
    gctx.textBaseline = 'middle';
    nodes.forEach((n, i) => {
      const a = al(n);
      if (a <= 0) return;
      const e = 1 - Math.pow(1 - a, 3);
      const p = pos(n, i);
      const isDim = (focusIdx >= 0 && !adjacent.has(i)) || (typeFilter !== 'all' && n.t !== typeFilter);
      const isFocus = focusIdx === i;

      if (a < 1 && !env.reduced) {
        gctx.globalAlpha = (1 - a) * 0.5;
        gctx.strokeStyle = nodeColor[n.t];
        gctx.lineWidth = 2;
        gctx.beginPath();
        gctx.arc(p.x, p.y, n.r * (1 + 1.8 * a), 0, 6.283);
        gctx.stroke();
      }
      if (isFocus) {
        gctx.globalAlpha = 0.28;
        gctx.fillStyle = nodeColor[n.t];
        gctx.beginPath();
        gctx.arc(p.x, p.y, n.r + 7, 0, 6.283);
        gctx.fill();
      }
      gctx.globalAlpha = isDim ? 0.22 * e : e;
      gctx.fillStyle = nodeColor[n.t];
      gctx.beginPath();
      gctx.arc(p.x, p.y, n.r * e, 0, 6.283);
      gctx.fill();

      if (isFocus || i === 0) {
        gctx.strokeStyle = sheet;
        gctx.lineWidth = 2;
        gctx.stroke();
      }

      gctx.fillStyle = i === 0 ? accInk : ink;
      const fs = i === 0 ? Math.max(11, n.r * 0.44) : Math.max(10.5, n.r * 0.9);
      gctx.font = `600 ${fs}px ${bodyFont}`;
      if (i === 0) gctx.fillText(n.id, p.x, p.y);
      else gctx.fillText(n.id, p.x, p.y + n.r + fs * 0.95);
    });

    gctx.globalAlpha = 1;
    const visNodes = nodes.filter((n) => al(n) > 0).length;
    const visLinks = links.filter((l) => al(nodes[l.i]) > 0 && al(nodes[l.j]) > 0).length;
    const collapsedLeft = gMode === 'backbone' ? 2 - expandedClusters.size : 0;
    const stateHash = visNodes * 1000 + visLinks * 10 + collapsedLeft;
    if (stateHash !== lastCount) {
      lastCount = stateHash;
      gstat.textContent = visNodes === 0 ? '等待抽取' : `${visNodes}/${nodes.length} 实体 · ${visLinks} 关系`;
    }
  }

  function gStep(t: number) {
    if (!gRun) return;
    gDraw(t);
    gRaf = requestAnimationFrame(gStep);
  }
  function gStart() {
    if (gRun) return;
    layout();
    if (env.reduced) {
      gDraw(0);
      return;
    }
    gRun = true;
    gRaf = requestAnimationFrame(gStep);
  }
  function gStop() {
    gRun = false;
    cancelAnimationFrame(gRaf);
  }
  const onResizeG = () => {
    if (gLaid) {
      layout();
      gDraw(performance.now());
    }
  };
  window.addEventListener('resize', onResizeG);

  const hitTest = (clientX: number, clientY: number) => {
    const r = gcv.getBoundingClientRect();
    const x = clientX - r.left;
    const y = clientY - r.top;
    const now = performance.now();
    if (gMode === 'backbone') {
      for (const cl of clusters) {
        if (!expandedClusters.has(cl.id) && Math.abs(x - cl.x) <= cl.w / 2 + 6 && Math.abs(y - cl.y) <= cl.h / 2 + 6) {
          return { node: -1, cluster: cl.id };
        }
      }
    }
    let best = -1;
    let bestD = Infinity;
    nodes.forEach((n, i) => {
      if (!isNodeVisibleInMode(n) || n.born > now) return;
      const d = Math.hypot(x - n.x, y - n.y);
      if (d <= n.r + 8 && d < bestD) {
        best = i;
        bestD = d;
      }
    });
    return { node: best, cluster: null as 'supply' | 'compliance' | null };
  };

  gcv.addEventListener('pointermove', (e) => {
    if (beat !== 1) return;
    const hit = hitTest(e.clientX, e.clientY);
    hoverIdx = hit.node;
    hoverCluster = hit.cluster;
    gcv.style.cursor = hit.node >= 0 || hit.cluster ? 'pointer' : 'default';
    updateInspector();
    if (env.reduced) gDraw(0);
  });
  gcv.addEventListener('pointerleave', () => {
    hoverIdx = -1;
    hoverCluster = null;
    gcv.style.cursor = 'default';
    updateInspector();
  });
  gcv.addEventListener('click', (e) => {
    e.stopPropagation();
    if (beat !== 1) return;
    const hit = hitTest(e.clientX, e.clientY);
    if (hit.cluster) {
      expandedClusters.add(hit.cluster);
      nodes.forEach((n) => {
        if (n.cluster === hit.cluster) {
          n.born = performance.now() - 80;
          n.vx += rand(-2.5, 2.5);
          n.vy += rand(-2, 2);
        }
      });
      lastCount = -1;
      if (env.reduced) gDraw(0);
      return;
    }
    selectedIdx = selectedIdx === hit.node ? -1 : hit.node;
    updateInspector();
    if (env.reduced) gDraw(0);
  });

  const applyGraphMode = (m: GraphMode) => {
    gMode = m;
    gmodeBtns.forEach((b) => b.classList.toggle('on', b.dataset.gmode === m));
    if (m === 'full') expandedClusters = new Set(['supply', 'compliance']);
    ensureVisibleNodesBorn();
    selectedIdx = -1;
    lastCount = -1;
    updateInspector();
    if (env.reduced) gDraw(0);
  };
  gmodeBtns.forEach((b) => {
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      if (b.dataset.gmode) applyGraphMode(b.dataset.gmode as GraphMode);
    });
  });

  geditBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    editSaved = !editSaved;
    geditBtn.classList.toggle('on', editSaved);
    editToast.hidden = !editSaved;
    if (editSaved) {
      applyGraphMode('local');
      selectedIdx = idx.get('预算评审')!;
      nodes[selectedIdx].vx += 1.4;
      updateInspector();
      if (!env.reduced) {
        void anim(editToast, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 280 });
      }
    }
    lastCount = -1;
    if (env.reduced) gDraw(0);
  });

  gresetBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    expandedClusters.clear();
    typeFilter = 'all';
    selectedIdx = -1;
    editSaved = false;
    geditBtn.classList.remove('on');
    editToast.hidden = true;
    legendBtns.forEach((b) => b.classList.toggle('on', b.dataset.t === 'all'));
    applyGraphMode('backbone');
  });

  legendBtns.forEach((b) => {
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      const t = (b.dataset.t || 'all') as T | 'all';
      typeFilter = t;
      legendBtns.forEach((x) => x.classList.toggle('on', x === b));
      if (t !== 'all' && gMode === 'backbone') applyGraphMode('full');
      if (env.reduced) gDraw(0);
    });
  });

  /* ---------- beat timelines ---------- */
  const setNav = (name: string) => qsa(root, '[data-nav]').forEach((li) => li.classList.toggle('on', li.dataset.nav === name));

  async function tlDocs(sc: Scope) {
    const rowEls = qsa(root, '.gr-row');
    const stEls = qsa(root, '[data-doc-st]');
    activeScanFormat = -1;
    docsStat.textContent = '8 个异构文件，尚未建立索引';
    rowEls.forEach((r, i) => {
      reset(r);
      r.classList.remove('is-clue', 'is-inspected');
      if (stEls[i]) stEls[i].textContent = '待解析';
    });
    dilemmaEl.classList.remove('is-lit');
    reset(scanBeam);
    scanBeam.style.opacity = '0';

    if (env.reduced) {
      rowEls.forEach((r, i) => {
        if (DOCS[i].clue) r.classList.add('is-clue');
        if (stEls[i]) stEls[i].textContent = DOCS[i].clue ? '线索命中' : '已解析';
      });
      docsStat.textContent = '已扫描 8 份文档 · 3 份含跨文件关联线索';
      dilemmaEl.classList.add('is-lit');
      selectDocPreview(1);
      return;
    }

    rowEls.forEach((r, i) => {
      const dx = (i % 2 ? 1 : -1) * rand(32, 95);
      void anim(
        r,
        [{ opacity: 0.25, transform: `translate(${dx}px, ${rand(-36, 36)}px) rotate(${rand(-5, 5)}deg)` }, { opacity: 1, transform: 'none' }],
        { duration: 760, delay: 80 + i * 65 },
      );
    });
    if (!(await sc.sleep(820))) return;

    docsStat.textContent = '正在扫描 8 种异构文档结构…';
    void anim(
      scanBeam,
      [
        { opacity: 0, transform: 'translateY(-10%)' },
        { opacity: 0.9, transform: 'translateY(10%)', offset: 0.15 },
        { opacity: 0.9, transform: 'translateY(340%)', offset: 0.85 },
        { opacity: 0, transform: 'translateY(390%)' },
      ],
      { duration: 920, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
    for (let i = 0; i < rowEls.length; i++) {
      activeScanFormat = i;
      if (!(await sc.sleep(95))) return;
      const isClue = !!DOCS[i].clue;
      if (isClue) rowEls[i].classList.add('is-clue');
      if (stEls[i]) stEls[i].textContent = isClue ? '线索命中' : '已解析';
    }
    docsStat.textContent = '已扫描 8 份文档 · 3 份含跨文件关联线索';
    dilemmaEl.classList.add('is-lit');
    selectDocPreview(2);
  }

  function bfsOrder(): number[] {
    const seen = new Set<number>([0]);
    const q = [0];
    const out: number[] = [];
    while (q.length) {
      const v = q.shift()!;
      out.push(v);
      baseLinks.forEach(({ i, j }) => {
        const o = i === v ? j : j === v ? i : -1;
        if (o >= 0 && !seen.has(o)) {
          seen.add(o);
          q.push(o);
        }
      });
    }
    return out;
  }

  async function tlGraph(sc: Scope) {
    expandedClusters.clear();
    typeFilter = 'all';
    selectedIdx = -1;
    editSaved = false;
    geditBtn.classList.remove('on');
    editToast.hidden = true;
    legendBtns.forEach((b) => b.classList.toggle('on', b.dataset.t === 'all'));
    gMode = 'backbone';
    gmodeBtns.forEach((b) => b.classList.toggle('on', b.dataset.gmode === 'backbone'));
    updateInspector();

    gStart();
    const order = bfsOrder();
    nodes.forEach((n) => (n.born = Infinity));
    order.slice(0, 5).forEach((ni) => (nodes[ni].born = -1e9));
    lastCount = -1;
    const stages = qsa(root, '.gr-stages li');
    const pipeTel = qs(root, '[data-pipe-tel]');
    stages.forEach((s) => s.classList.remove('on', 'done'));

    if (env.reduced) {
      nodes.forEach((n) => (n.born = -1e9));
      stages.forEach((s) => s.classList.add('done'));
      pipeTel.textContent = '5 / 5 阶段 · 124 分块';
      gDraw(0);
      return;
    }

    gDraw(performance.now());
    for (let i = 0; i < stages.length; i++) {
      stages[i].classList.add('on');
      pipeTel.textContent = `${i + 1} / 5 阶段 · ${STAGES[i]}`;
      if (i === 3) {
        const t0 = performance.now() + 50;
        const visOrder = order.filter((ni) => nodes[ni].backbone && nodes[ni].born > 0);
        visOrder.forEach((ni, k) => (nodes[ni].born = t0 + k * 80));
        if (!(await sc.sleep(visOrder.length * 80 + 360))) return;
      } else {
        if (!(await sc.sleep(320))) return;
      }
      stages[i].classList.remove('on');
      stages[i].classList.add('done');
    }
    pipeTel.textContent = '5 / 5 阶段 · 124 分块';
  }

  async function typeInto(node: HTMLElement, text: string, sc: Scope, per = 24): Promise<boolean> {
    if (env.reduced) {
      node.textContent = text;
      return sc.alive;
    }
    node.textContent = '';
    for (let i = 1; i <= text.length; i++) {
      node.textContent = text.slice(0, i);
      if (!(await sc.sleep(per))) return false;
    }
    return true;
  }

  /* ---------- Beat 2: 3-mode QA + Trace Strip + RRF 3-way fusion + bidirectional provenance ---------- */
  const segBtns = qsa<HTMLButtonElement>(root, '.qa .gr-seg button');
  const setSeg = (m: string) => segBtns.forEach((s) => s.classList.toggle('on', s.dataset.m === m));
  const userEl = qs(root, '[data-user]');
  const aiEl = qs(root, '[data-ai]');
  const traceEl = qs(root, '[data-qa-trace]');
  const kgPathEl = qs(root, '[data-kg-path]');
  const modeEl = qs(root, '[data-mode]');
  const subEl = qs(root, '[data-sub]');
  const srcEl = qs(root, '[data-src]');
  const subFoldEl = qs<HTMLDetailsElement>(root, '[data-sub-fold]');
  const srcFoldEl = qs<HTMLDetailsElement>(root, '[data-src-fold]');
  const rrfBoxEl = qs(root, '[data-rrf-box]');
  const rrfStatEl = qs(root, '[data-rrf-stat]');
  const rrfBars = qsa(root, '.qa-rrf-row .bar b');
  const rrfVals = qsa(root, '[data-rrf-val]');

  const Q_TEXT = '预算评审为什么延期了？';
  const A1_TEXT = '预算评审与数据合规评审相关联，并依赖海屿科技的供应链报价。';
  const A2_HEAD = '预算评审延期，是因为海屿科技的供应链报价迟到；数据合规评审依赖';
  const A2_TAIL = '同一份报价。';
  const SRCS: { doc: string; excerpt: string }[] = [
    { doc: '评审会纪要 · 第 3 段', excerpt: '“海屿科技报价延迟，评审顺延。”' },
    { doc: '预算表 · 报价核对页', excerpt: '“供应链待确认，合规同步挂起。”' },
  ];
  const SUBS = ['预算评审 延期原因', '供应链报价 到达时间', '数据合规 依赖项'];
  const RRF_SCORES = [0.84, 0.78, 0.91];

  const highlightCite = (citeIdx: number) => {
    const items = qsa(root, '.qa-src li');
    items.forEach((li, i) => {
      li.classList.toggle('is-active', i === citeIdx);
      if (i === citeIdx) li.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    qsa(root, '.bub.ai .cite, .qa-trace-chip').forEach((btn) => {
      btn.classList.toggle('is-active', Number((btn as HTMLElement).dataset.cite) === citeIdx);
    });
  };

  const bindCiteLinks = () => {
    qsa(root, '.bub.ai .cite, .qa-trace-chip').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const c = Number((btn as HTMLElement).dataset.cite);
        highlightCite(c);
      });
    });
    qsa(root, '.qa-src li').forEach((li, i) => {
      li.addEventListener('click', (e) => {
        e.stopPropagation();
        highlightCite(i);
      });
    });
  };

  const setRrfBars = (active: boolean) => {
    rrfBoxEl.classList.toggle('is-bypassed', !active);
    rrfStatEl.textContent = active ? 'Top-2' : '仅图谱';
    rrfBars.forEach((b, i) => {
      b.style.transform = `scaleX(${active ? RRF_SCORES[i] : i === 2 ? 0.85 : 0})`;
    });
    rrfVals.forEach((v, i) => {
      v.textContent = active ? RRF_SCORES[i].toFixed(2) : i === 2 ? '0.85' : '—';
    });
  };

  const renderTraceStrip = (m: 'kg' | 'rrf' | 'auto') => {
    if (m === 'kg') {
      traceEl.innerHTML = `
        <div class="qa-trace-inner is-kg">
          <span class="tr-node">海屿科技</span>
          <i class="tr-wire"></i>
          <span class="tr-node">供应链</span>
          <i class="tr-wire"></i>
          <span class="tr-node">预算评审</span>
          <span class="tr-miss">无原文锚点</span>
        </div>`;
      return;
    }
    const label = m === 'auto' ? 'Auto' : '三路';
    traceEl.innerHTML = `
      <div class="qa-trace-inner">
        <span class="tr-mode">${label}</span>
        <div class="tr-lanes">
          <i class="l-vec">向量</i>
          <i class="l-kw">BM25</i>
          <i class="l-kg">图谱</i>
        </div>
        <span class="tr-merge">→</span>
        <div class="tr-cites">
          <button type="button" class="qa-trace-chip" data-cite="0">[1]纪要</button>
          <button type="button" class="qa-trace-chip" data-cite="1">[2]预算</button>
        </div>
      </div>`;
  };

  const renderSrcHTML = () =>
    SRCS.map(
      (s, i) => `
      <li data-no-advance>
        <div class="qa-src-top"><span class="cite">${i + 1}</span><b>${s.doc}</b></div>
        <p class="qa-src-ex">${s.excerpt}</p>
      </li>`,
    ).join('');

  const applyQAMode = (m: string) => {
    setSeg(m);
    userEl.textContent = Q_TEXT;
    userEl.classList.add('show');
    aiEl.classList.add('show');
    if (m === 'kg') {
      renderTraceStrip('kg');
      kgPathEl.hidden = false;
      modeEl.innerHTML = '<b>KG-Only</b>命中实体两跳子图作答，无文档溯源。';
      aiEl.innerHTML = `${A1_TEXT}<span class="tag">无文档来源</span>`;
      subFoldEl.hidden = true;
      srcFoldEl.hidden = true;
      setRrfBars(false);
    } else {
      const isAuto = m === 'auto';
      renderTraceStrip(isAuto ? 'auto' : 'rrf');
      kgPathEl.hidden = true;
      modeEl.innerHTML = isAuto
        ? '<b>Auto</b>超 200 节点阈值，自动启用 RRF。'
        : '<b>RRF Agentic</b>启发式拆 3 子查询，三路召回融合。';
      aiEl.innerHTML = `${A2_HEAD}<span class="nowrap-tail">${A2_TAIL}<button type="button" class="cite" data-cite="0" data-no-advance>1</button><button type="button" class="cite" data-cite="1" data-no-advance>2</button></span>`;
      subFoldEl.hidden = false;
      srcFoldEl.hidden = false;
      subEl.innerHTML = SUBS.map((s) => `<li>${s}</li>`).join('');
      srcEl.innerHTML = renderSrcHTML();
      setRrfBars(true);
      bindCiteLinks();
      highlightCite(0);
    }
    if (!env.reduced) {
      void anim(modeEl, [{ opacity: 0.4, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 240 });
    }
  };
  segBtns.forEach((s) => {
    s.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!inst.demoBusy && s.dataset.m) applyQAMode(s.dataset.m);
    });
  });

  async function tlQA(sc: Scope) {
    userEl.textContent = '';
    aiEl.innerHTML = '';
    modeEl.textContent = '';
    subEl.innerHTML = '';
    srcEl.innerHTML = '';
    traceEl.innerHTML = '';
    kgPathEl.hidden = true;
    subFoldEl.hidden = true;
    srcFoldEl.hidden = true;
    subFoldEl.open = true;
    srcFoldEl.open = true;
    userEl.classList.remove('show');
    aiEl.classList.remove('show');
    setSeg('');
    setRrfBars(false);

    if (env.reduced) {
      applyQAMode('auto');
      return;
    }

    userEl.textContent = Q_TEXT;
    userEl.classList.add('show');
    setSeg('kg');
    renderTraceStrip('kg');
    kgPathEl.hidden = false;
    modeEl.innerHTML = '<b>KG-Only</b>命中实体两跳子图作答，无文档溯源。';
    aiEl.classList.add('show');
    aiEl.textContent = A1_TEXT;
    if (!(await sc.sleep(300))) return;
    aiEl.insertAdjacentHTML('beforeend', '<span class="tag">无文档来源</span>');
    if (!(await sc.sleep(950))) return;

    setSeg('rrf');
    kgPathEl.hidden = true;
    renderTraceStrip('rrf');
    modeEl.innerHTML = '<b>RRF Agentic</b>启发式拆 3 子查询，三路召回融合。';
    aiEl.textContent = '';
    subFoldEl.hidden = false;
    for (const s of SUBS) {
      subEl.insertAdjacentHTML('beforeend', `<li>${s}</li>`);
      void anim(subEl.lastElementChild, [{ opacity: 0, transform: 'translateX(14px)' }, { opacity: 1, transform: 'none' }], { duration: 360 });
      if (!(await sc.sleep(190))) return;
    }
    setRrfBars(true);
    if (!(await typeInto(aiEl, A2_HEAD + A2_TAIL, sc, 22))) return;
    aiEl.innerHTML = `${A2_HEAD}<span class="nowrap-tail">${A2_TAIL}<button type="button" class="cite" data-cite="0" data-no-advance>1</button><button type="button" class="cite" data-cite="1" data-no-advance>2</button></span>`;
    srcFoldEl.hidden = false;
    for (let i = 0; i < SRCS.length; i++) {
      srcEl.insertAdjacentHTML(
        'beforeend',
        `<li data-no-advance><div class="qa-src-top"><span class="cite">${i + 1}</span><b>${SRCS[i].doc}</b></div><p class="qa-src-ex">${SRCS[i].excerpt}</p></li>`,
      );
      void anim(srcEl.lastElementChild, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 360 });
      if (!(await sc.sleep(240))) return;
    }
    bindCiteLinks();
    highlightCite(0);
    if (!(await sc.sleep(850))) return;

    setSeg('auto');
    renderTraceStrip('auto');
    modeEl.innerHTML = '<b>Auto</b>超 200 节点阈值，自动启用 RRF。';
    await anim(modeEl, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 400 });
  }

  const views = ['docs', 'graph', 'qa'];

  const inst: WorldInst = {
    el: root,
    nextLabel: (b) => (b === 2 ? '下一个世界' : b === 0 ? '看它如何运作' : '看最终产出'),
    title: (b) => `GraphRAG-Agent，${['问题', '能力', '产出'][b]}：${COPY[b].h}`,
    focusEl: () => qs(root, '[data-n="h"]'),
    settled() {
      runAmbient();
    },
    async show(b, dir, instant) {
      scope.cancel();
      scope = new Scope();
      const sc = scope;
      inst.demoBusy = false;
      inst.onDemoChange?.();
      const first = beat < 0;
      beat = b;
      root.dataset.beat = String(b);
      setPhase(root, b);
      setNav(views[b]);
      aTarget = b === 0 ? 0 : 1;
      if (!actx || first) runAmbient();
      if (b !== 1) gStop();
      if (first && !env.reduced) {
        void anim(
          panel,
          [
            { opacity: 0, transform: 'perspective(1600px) rotateY(-16deg) rotateX(5deg) translateX(60px)' },
            { opacity: 1, transform: 'perspective(1600px) rotateY(0) rotateX(0) translateX(0)' },
          ],
          { duration: 1300, delay: 250, fill: 'backwards' },
        );
        void anim(stage, [{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: 150, fill: 'backwards' });
      }
      await Promise.all([swapNarr(narr, COPY[b], instant || first, dir), switchView(panel, views[b], instant || first)]);
      if (b === 0) void runDemo(inst, sc, () => tlDocs(sc));
      if (b === 1) void runDemo(inst, sc, () => tlGraph(sc));
      if (b === 2) void runDemo(inst, sc, () => tlQA(sc));
    },
    destroy() {
      scope.cancel();
      inst.demoBusy = false;
      gStop();
      aRun = false;
      cancelAnimationFrame(aRaf);
      window.removeEventListener('resize', onResizeAmb);
      window.removeEventListener('resize', onResizeG);
    },
  };
  return inst;
}

export const graphWorld: WorldDef = { id: 'graph', beats: 3, create };
