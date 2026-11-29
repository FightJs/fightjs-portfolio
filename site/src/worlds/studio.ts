import { anim, clamp, cssVar, env, fitCanvas, qs, qsa, reset, runDemo, Scope } from '../env';
import { icon } from '../icons';
import { narrHTML, swapNarr, switchView, type NarrCopy } from '../narr';
import { buildShell, phaseHTML, setPhase, type WorldDef, type WorldInst } from '../types';

const COPY: NarrCopy[] = [
  {
    proj: '直播间智能搭建 Live Craft',
    h: '需求散在聊天里',
    p: '品牌、品类、预算、场地、设备，被说成一句句零散的话，没人替你整理。',
    note: '场景痛点：面向品牌主理人、主播与运营团队，解决直播间筹备阶段的多维沟通断层与反复报价。',
  },
  {
    proj: '直播间智能搭建 Live Craft',
    h: '把聊天变成一张调研表',
    p: '调研表状态机决定下一句问什么；跑题时纠偏，选择题给快捷选项，中断后能续接。产出唯一需求真相源 form_state。',
    note: '状态机引擎：React 19 交互终端配合 FastAPI 驱动调研表状态机，支持跑题纠偏与跨会话断点续接。',
  },
  {
    proj: '直播间智能搭建 Live Craft',
    h: '从调研表到交付包',
    p: '方案文档是唯一真相源：三视图、环绕视频、设备清单都从它派生，打包前交叉校验。',
    note: '管线与校验：结合 Qdrant 向量与知识关系检索生成 plan.json，打包前执行设备与预算交叉校验（演示为预置参考数据）。',
  },
];

const FIELDS: [string, string][] = [
  ['role', '身份'],
  ['vertical', '品类'],
  ['space', '场地'],
  ['budget', '预算档'],
  ['goal', '目标'],
];

const DOC_CARDS: [string, string, string][] = [
  ['fileText', '场景设计说明', '空间尺度与动线'],
  ['sliders', '设备参数清单', '主灯机位与配件'],
  ['checkCircle', '需求确认书', '完整约束快照'],
];

const PIPE = ['调研表', '知识库检索', 'plan.json', '三视图', '环绕视频', '交付包'];

interface TierDef {
  name: string;
  budget: string;
  desc: string;
  lights: number;
  cams: number;
  equip: { cat: string; spec: string; qty: string; desc: string }[];
}

const TIERS: TierDef[] = [
  {
    name: '性价比',
    budget: '约 2w',
    desc: '预算优先 · 单灯单机位',
    lights: 1,
    cams: 1,
    equip: [
      { cat: '灯光', spec: '通用 65cm 柔光箱', qty: '×1', desc: '单主光柔化面部，控制入门成本' },
      { cat: '相机', spec: 'APS-C 微单主机位', qty: '×1', desc: '稳定 1080p60 长时间推流' },
      { cat: '镜头', spec: '24-50mm 标准变焦', qty: '×1', desc: '覆盖半身与桌面展示' },
      { cat: '支架', spec: '基础承重灯架组', qty: '×2', desc: '固定主灯与主机位三脚架' },
      { cat: '背景', spec: '纯色哑光背景幕', qty: '×1', desc: '简洁去杂乱，突出鞋靴主体' },
    ],
  },
  {
    name: '进阶',
    budget: '约 3.6w',
    desc: '均衡推荐 · 双灯布光',
    lights: 2,
    cams: 1,
    equip: [
      { cat: '灯光', spec: '通用 90cm 柔光箱', qty: '×2', desc: '主光 + 侧逆补光，降低硬阴影' },
      { cat: '相机', spec: '全画幅 / APS-C 微单', qty: '×1', desc: '主机位高宽容度出画，稳态散热' },
      { cat: '镜头', spec: '24-70mm 等效变焦', qty: '×1', desc: '兼顾半身带货与鞋面特写' },
      { cat: '支架', spec: '通用承重灯架组', qty: '×3', desc: '双灯位 + 主相机防抖支撑' },
      { cat: '背景', spec: '鞋墙陈列定制背景', qty: '×1', desc: '建立品牌视觉层次与陈列景深' },
    ],
  },
  {
    name: '高配',
    budget: '约 5w',
    desc: '画质优先 · 三灯双机位',
    lights: 3,
    cams: 2,
    equip: [
      { cat: '灯光', spec: '120cm 主灯 + 轮廓条灯', qty: '×3', desc: '主光、辅光与发丝轮廓三点布光' },
      { cat: '相机', spec: '全画幅电影感微单', qty: '×2', desc: '主机位 + 低角度特写双机位' },
      { cat: '镜头', spec: '24-70mm F2.8 恒定', qty: '×2', desc: '浅景深虚化背景，纹理锐利' },
      { cat: '支架', spec: '重型魔术腿支架组', qty: '×4', desc: '高稳固桁架式安全支撑' },
      { cat: '背景', spec: '嵌入式灯带鞋墙柜', qty: '×1', desc: '氛围背光与品牌识别一体成型' },
    ],
  },
];

const PACK: [string, string][] = [
  ['fileText', '设备与规划 PDF'],
  ['image', '三视图预览图'],
  ['video', '环绕预览视频'],
  ['layers', '设备清单 Excel'],
];

const MESSY_ITEMS: [string, string][] = [
  ['想做个好看的直播间', '审美模糊'],
  ['预算大概三四万吧', '预算口头'],
  ['卖鞋的，主要放抖音', '品类+平台'],
  ['场地不大，随便搭搭', '空间未知'],
  ['灯光要显白，别太亮', '布光口语'],
  ['之前买过设备，不知还能不能用', '利旧存疑'],
];

function panelHTML(): string {
  return `
  <div class="st-app" data-panel>
    <div class="st-topbar">
      <div class="st-top-left">
        <span class="st-top-badge">${icon('ring', 14)}<b>小搭工作台</b></span>
        <span class="st-top-mode" data-top-mode>需求采集</span>
      </div>
      <div class="st-top-right">
        <span class="st-kb-pill">${icon('database', 12)}<span>Qdrant 知识库就绪</span></span>
        <span class="st-state-pill num" data-top-state>0 / 5 必填</span>
      </div>
    </div>

    <section class="st-view" data-view="chat">
      <svg class="st-fly-svg" data-fly-svg aria-hidden="true"></svg>
      <div class="st-chat">
        <header class="st-chead">
          <span class="st-avatar">${icon('ring', 16)}</span>
          <b>小搭 · 直播间搭建助手</b>
          <span class="st-sm-tag" data-sm-badge>自由口述</span>
          <span class="st-sp"></span>
          <span class="st-pill">提前结束并提交</span>
        </header>
        <ol class="st-sm-rail" data-sm-rail aria-label="调研表状态机节点">
          <li data-sm="role">S1 身份</li>
          <li data-sm="vertical">S2 品类</li>
          <li data-sm="deflect" class="is-deflect">${icon('alert', 11)}纠偏拦截</li>
          <li data-sm="budget">S3 预算</li>
          <li data-sm="resume">断点续接</li>
        </ol>
        <div class="st-thread" data-thread></div>
        <div class="st-input" aria-hidden="true">
          <span>描述你的直播品类、场地条件或预算区间…</span>
          <span class="st-send">${icon('send', 14)}</span>
        </div>
      </div>

      <aside class="st-form">
        <div class="st-form-head">
          <div>
            <h4>AI 结构化内容</h4>
            <p class="st-sub">进度仅统计必填信息</p>
          </div>
          <span class="st-prog-num num" data-prog-num>0 / 5</span>
        </div>
        <div class="st-meter" role="img" aria-label="必填信息进度"><span data-fill></span></div>
        <ul class="st-fields">
          ${FIELDS.map(([k, n]) => `<li data-k="${k}"><span class="k">${n}</span><span class="v">待采集</span></li>`).join('')}
        </ul>
        <div class="st-doc-cards" aria-label="下游派生文档骨架">
          ${DOC_CARDS.map(
            ([ic, title, sub], idx) => `
            <div class="st-doc-card" data-doc-card="${idx}">
              ${icon(ic, 13)}
              <div><b>${title}</b><small>${sub}</small></div>
              <span class="st-doc-st" data-doc-card-st="${idx}">缺口</span>
            </div>`,
          ).join('')}
        </div>
        <pre class="st-json" data-json aria-label="form_state 结构化需求状态"></pre>
      </aside>
    </section>

    <section class="st-view" data-view="plan" hidden>
      <div class="st-plan-top">
        <ol class="st-pipe" aria-label="方案管线">${PIPE.map((p) => `<li>${p}</li>`).join('')}</ol>
        <div class="st-kb-hit">
          ${icon('database', 13)}
          <span>已检索知识库：<b>鞋靴布光与鞋墙陈列手册.pdf</b> · <b>爱图仕灯光参数表.pdf</b></span>
          <span class="st-kb-ref">预置参考方案</span>
        </div>
      </div>
      <div class="st-body">
        <section class="st-eq">
          <div class="st-sec-head">
            <h4>推荐设备清单</h4>
            <span class="st-tier-badge" data-tier-badge>进阶 · 2 灯布光</span>
          </div>
          <ul data-eq-list></ul>
          <div class="st-tiers" data-no-advance role="group" aria-label="推荐套餐切换">
            ${TIERS.map(
              (t, idx) => `
              <button type="button" class="${idx === 1 ? 'on' : ''}" data-tier="${idx}">
                <b>${t.name}</b>
                <span class="num">${t.budget}</span>
              </button>`,
            ).join('')}
          </div>
        </section>

        <section class="st-views" data-no-advance>
          <div class="st-sec-head">
            <h4>360° 空间透视</h4>
            <span class="st-az num" data-view-label>正面 0°</span>
          </div>
          <div class="st-3d-wrap" data-3d-wrap>
            <canvas class="plan-3d" role="img" aria-label="可拖拽旋转的 3D 直播间空间布光与机位透视"></canvas>
            <span class="st-3d-hud num" data-3d-hud>AZIMUTH 000° · 拖拽环绕</span>
            <span class="st-3d-tag">预置空间示意</span>
          </div>
          <div class="st-angles">
            <button type="button" class="on" data-a="0">正面 0°</button>
            <button type="button" data-a="120">左侧 120°</button>
            <button type="button" data-a="240">背面 240°</button>
          </div>
        </section>

        <section class="st-pack">
          <div class="st-sec-head">
            <h4>交叉校验与交付</h4>
            <span class="st-truth-tag">plan.json</span>
          </div>
          <div class="st-checks" aria-label="打包前交叉校验">
            <span data-chk="0">预算口径</span>
            <span data-chk="1">机位无遮挡</span>
            <span data-chk="2">清单齐套</span>
          </div>
          <ul>${PACK.map(([ic, n]) => `<li>${icon(ic, 15)}<span>${n}</span><i>✓</i></li>`).join('')}</ul>
          <div class="st-zip">
            ${icon('box', 18)}
            <div><b>交付包 ZIP</b><span>一次带走全套交付物</span></div>
          </div>
        </section>
      </div>
    </section>
  </div>`;
}

function create(): WorldInst {
  const nav = `<span class="st-brand" data-bridge="brand">${icon('ring', 24)}<b>Livestream Studio Setup Assistant</b></span>${phaseHTML()}`;
  const main = `<div class="st-grid">${narrHTML()}<div class="st-stage">${panelHTML()}</div></div>`;
  const root = buildShell('studio', '直播间智能搭建展示', nav, main);
  const cv = document.createElement('canvas');
  cv.className = 'ambient';
  cv.setAttribute('aria-hidden', 'true');
  root.prepend(cv);

  const narr = qs(root, '[data-narr]');
  const panel = qs(root, '[data-panel]');
  const stage = qs(root, '.st-stage');
  let scope = new Scope();
  let beat = -1;

  /* ---------- ambient: celadon optical studio calibration field ---------- */
  const ctx = cv.getContext('2d');
  let W = 0;
  let H = 0;
  let D = 1;
  let raf = 0;
  let run = false;
  let studioYaw = 0.45;
  let targetYaw = 0.45;
  let activeTier = 1;
  let isDragging3d = false;
  let dragStartX = 0;
  let dragStartYaw = 0;
  let userInteracted3d = false;

  const rings = env.low ? 5 : 8;
  function drawAmbient(t: number) {
    if (!ctx) return;
    ctx.setTransform(D, 0, 0, D, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const cx = W * 0.66;
    const cy = H * 0.54;
    const R = Math.hypot(W, H) * 0.62;
    const ringCol = cssVar(root, '--ring');
    const accentCol = cssVar(root, '--s-accent');

    ctx.strokeStyle = ringCol;
    for (let i = 0; i < rings; i++) {
      const p = env.reduced ? (i + 0.5) / rings : (t * 0.000065 + i / rings) % 1;
      const r = R * p;
      ctx.globalAlpha = Math.pow(1 - p, 1.6) * 0.46;
      ctx.lineWidth = 1 + (1 - p) * 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, 6.283);
      ctx.stroke();
    }

    if (beat >= 1) {
      const arcR = Math.min(W, H) * 0.42;
      const baseRot = beat === 2 ? studioYaw : env.reduced ? 0.3 : t * 0.00018;
      ctx.strokeStyle = accentCol;
      ctx.globalAlpha = beat === 2 ? 0.28 : 0.16;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, arcR, baseRot - 0.8, baseRot + 0.8);
      ctx.stroke();

      const ticks = 24;
      for (let k = 0; k < ticks; k++) {
        const a = baseRot + (k / ticks) * Math.PI * 2;
        const inner = k % 6 === 0 ? arcR - 10 : arcR - 5;
        ctx.globalAlpha = k % 6 === 0 ? 0.3 : 0.14;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
        ctx.lineTo(cx + Math.cos(a) * arcR, cy + Math.sin(a) * arcR);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- 3D Perspective Studio Viewport with Painter's Sort + Dynamic Lighting + Radar ---------- */
  const cv3d = qs<HTMLCanvasElement>(root, '.plan-3d');
  const ctx3d = cv3d.getContext('2d');
  let w3 = 0;
  let h3 = 0;
  let d3 = 1;

  function fit3d() {
    if (!ctx3d) return;
    const f = fitCanvas(cv3d);
    w3 = f.w;
    h3 = f.h;
    d3 = f.dpr;
  }

  function proj(x: number, y: number, z: number, yaw: number, pitch = 0.46) {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);

    const x1 = x * cy - z * sy;
    const z1 = x * sy + z * cy;
    const y2 = y * cp - z1 * sp;
    const z2 = y * sp + z1 * cp;

    const camDist = 330;
    const scale = camDist / (camDist + z2 + 125);
    const mag = Math.min(w3, h3) / 142;
    return {
      x: w3 * 0.52 + x1 * scale * mag,
      y: h3 * 0.56 - y2 * scale * mag,
      z: z2,
      s: scale,
    };
  }

  function drawPoly3D(pts: { x: number; y: number }[], fill?: string, stroke?: string, lw = 1) {
    if (!ctx3d || pts.length < 3) return;
    ctx3d.beginPath();
    ctx3d.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx3d.lineTo(pts[i].x, pts[i].y);
    ctx3d.closePath();
    if (fill) {
      ctx3d.fillStyle = fill;
      ctx3d.fill();
    }
    if (stroke) {
      ctx3d.strokeStyle = stroke;
      ctx3d.lineWidth = lw;
      ctx3d.stroke();
    }
  }

  function drawRadar2D(yaw: number, lightsCount: number, camsCount: number) {
    if (!ctx3d || w3 < 120) return;
    const rx = 10;
    const ry = 10;
    const rw = 66;
    const rh = 66;
    const cx = rx + rw / 2;
    const cy = ry + rh / 2;

    const sheet = cssVar(root, '--s-ui-sheet');
    const rule = cssVar(root, '--s-ui-rule');
    const wallCol = cssVar(root, '--s-3d-wall');
    const camCol = cssVar(root, '--plan-cam');
    const lightCol = cssVar(root, '--plan-light');
    const hostCol = cssVar(root, '--plan-host');

    ctx3d.save();
    ctx3d.globalAlpha = 0.92;
    ctx3d.fillStyle = sheet;
    ctx3d.strokeStyle = rule;
    ctx3d.lineWidth = 1;
    ctx3d.beginPath();
    ctx3d.roundRect(rx, ry, rw, rh, 6);
    ctx3d.fill();
    ctx3d.stroke();
    ctx3d.clip();

    ctx3d.translate(cx, cy);
    // Rotate radar room frame inverse to yaw so camera FOV wedge indicates live viewing angle
    ctx3d.rotate(-yaw);

    // Room square + back wall highlight (sized so rotated corners stay inside clip box)
    ctx3d.strokeStyle = wallCol;
    ctx3d.lineWidth = 1.2;
    ctx3d.strokeRect(-17, -17, 34, 34);
    ctx3d.fillStyle = wallCol;
    ctx3d.fillRect(-17, -18, 34, 2.5);

    // Host dot
    ctx3d.fillStyle = hostCol;
    ctx3d.beginPath();
    ctx3d.arc(0, -6, 2.6, 0, 6.283);
    ctx3d.fill();

    // Light dots
    const lightPts = [
      [-11, 5],
      [11, 5],
      [9, -12],
    ].slice(0, lightsCount);
    ctx3d.fillStyle = lightCol;
    lightPts.forEach(([lx, ly]) => {
      ctx3d.beginPath();
      ctx3d.arc(lx, ly, 2.2, 0, 6.283);
      ctx3d.fill();
    });

    // Primary Camera FOV wedge
    ctx3d.fillStyle = camCol;
    ctx3d.globalAlpha = 0.22;
    ctx3d.beginPath();
    ctx3d.moveTo(0, 12);
    ctx3d.lineTo(-10, -9);
    ctx3d.lineTo(10, -9);
    ctx3d.closePath();
    ctx3d.fill();
    ctx3d.globalAlpha = 1;
    ctx3d.beginPath();
    ctx3d.arc(0, 12, 2.2, 0, 6.283);
    ctx3d.fill();

    if (camsCount > 1) {
      ctx3d.fillStyle = camCol;
      ctx3d.beginPath();
      ctx3d.arc(-9, 8, 1.8, 0, 6.283);
      ctx3d.fill();
    }
    ctx3d.restore();
  }

  function drawStudio3D(t: number) {
    if (!ctx3d || w3 < 10) return;
    studioYaw += (targetYaw - studioYaw) * (env.reduced ? 1 : 0.085);

    ctx3d.setTransform(d3, 0, 0, d3, 0, 0);
    ctx3d.clearRect(0, 0, w3, h3);

    const floorCol = cssVar(root, '--s-3d-floor');
    const gridCol = cssVar(root, '--s-3d-grid');
    const wallCol = cssVar(root, '--s-3d-wall');
    const wallFaceCol = cssVar(root, '--s-3d-wall-face');
    const beamCol = cssVar(root, '--s-3d-beam');
    const poolCol = cssVar(root, '--s-3d-pool');
    const rimCol = cssVar(root, '--s-3d-rim');
    const fovCol = cssVar(root, '--s-3d-fov');
    const lightCol = cssVar(root, '--plan-light');
    const hostCol = cssVar(root, '--plan-host');
    const camCol = cssVar(root, '--plan-cam');

    const yw = studioYaw;
    const S = 72;

    // 1. Studio floor slab (always base layer)
    const floorPts = [proj(-S, 0, -S, yw), proj(S, 0, -S, yw), proj(S, 0, S, yw), proj(-S, 0, S, yw)];
    drawPoly3D(floorPts, floorCol, wallCol, 1.4);

    // Floor blueprint grid
    ctx3d.strokeStyle = gridCol;
    ctx3d.lineWidth = 0.9;
    for (let g = -2; g <= 2; g++) {
      const o = (g / 3) * S;
      const a1 = proj(o, 0, -S, yw);
      const a2 = proj(o, 0, S, yw);
      ctx3d.beginPath();
      ctx3d.moveTo(a1.x, a1.y);
      ctx3d.lineTo(a2.x, a2.y);
      ctx3d.stroke();
      const b1 = proj(-S, 0, o, yw);
      const b2 = proj(S, 0, o, yw);
      ctx3d.beginPath();
      ctx3d.moveTo(b1.x, b1.y);
      ctx3d.lineTo(b2.x, b2.y);
      ctx3d.stroke();
    }

    // Dynamic lighting pools on floor corresponding to active tier
    const tierDef = TIERS[activeTier] ?? TIERS[1];
    const poolCenter = proj(0, 0, -14, yw);
    const poolRad = (34 + tierDef.lights * 10) * poolCenter.s;
    const grad = ctx3d.createRadialGradient(poolCenter.x, poolCenter.y, 2, poolCenter.x, poolCenter.y, poolRad);
    grad.addColorStop(0, poolCol);
    grad.addColorStop(1, 'transparent');
    ctx3d.fillStyle = grad;
    ctx3d.beginPath();
    ctx3d.ellipse(poolCenter.x, poolCenter.y, poolRad, poolRad * 0.56, 0, 0, 6.283);
    ctx3d.fill();

    // 2. Collect Painter's-sorted 3D items (depth descending = farthest drawn first)
    const items: { z: number; draw: () => void }[] = [];

    // Back wall & shoe display rack
    const wallCenter = proj(0, 26, -S, yw);
    items.push({
      z: wallCenter.z,
      draw: () => {
        const wallH = 54;
        const wallPts = [proj(-S, 0, -S, yw), proj(S, 0, -S, yw), proj(S, wallH, -S, yw), proj(-S, wallH, -S, yw)];
        ctx3d.globalAlpha = 0.88;
        drawPoly3D(wallPts, wallFaceCol, wallCol, 1.4);
        ctx3d.globalAlpha = 1;

        if (activeTier === 2) {
          const stripA = proj(-46, 46, -S + 2, yw);
          const stripB = proj(46, 46, -S + 2, yw);
          ctx3d.strokeStyle = rimCol;
          ctx3d.lineWidth = 3;
          ctx3d.beginPath();
          ctx3d.moveTo(stripA.x, stripA.y);
          ctx3d.lineTo(stripB.x, stripB.y);
          ctx3d.stroke();
        }

        for (const sy of [19, 34]) {
          const p1 = proj(-42, sy, -S + 3, yw);
          const p2 = proj(42, sy, -S + 3, yw);
          ctx3d.strokeStyle = wallCol;
          ctx3d.lineWidth = 2.2;
          ctx3d.beginPath();
          ctx3d.moveTo(p1.x, p1.y);
          ctx3d.lineTo(p2.x, p2.y);
          ctx3d.stroke();
          for (let bx = -32; bx <= 32; bx += 16) {
            const bp = proj(bx, sy + 5, -S + 5, yw);
            ctx3d.fillStyle = activeTier === 2 ? rimCol : wallCol;
            ctx3d.globalAlpha = 0.78;
            ctx3d.fillRect(bp.x - 4 * bp.s, bp.y - 3 * bp.s, 8 * bp.s, 6 * bp.s);
          }
        }
        ctx3d.globalAlpha = 1;
      },
    });

    // Anchor desk
    const deskCenter = proj(0, 7, -11, yw);
    items.push({
      z: deskCenter.z,
      draw: () => {
        const deskTop = [proj(-24, 14, -18, yw), proj(24, 14, -18, yw), proj(24, 14, -4, yw), proj(-24, 14, -4, yw)];
        const deskFront = [proj(-24, 0, -4, yw), proj(24, 0, -4, yw), proj(24, 14, -4, yw), proj(-24, 14, -4, yw)];
        const deskBack = [proj(-24, 0, -18, yw), proj(24, 0, -18, yw), proj(24, 14, -18, yw), proj(-24, 14, -18, yw)];
        drawPoly3D(deskBack, wallCol, wallCol, 1);
        drawPoly3D(deskFront, wallCol, wallCol, 1);
        drawPoly3D(deskTop, wallFaceCol, wallCol, 1.3);
      },
    });

    // Host silhouette
    const hostPos = proj(0, 20, -24, yw);
    items.push({
      z: hostPos.z,
      draw: () => {
        const hostHead = proj(0, 26, -24, yw);
        const hostBody = proj(0, 14, -24, yw);
        ctx3d.strokeStyle = hostCol;
        ctx3d.lineWidth = 7 * hostHead.s;
        ctx3d.lineCap = 'round';
        ctx3d.beginPath();
        ctx3d.moveTo(hostBody.x, hostBody.y);
        ctx3d.lineTo(hostHead.x, hostHead.y + 4 * hostHead.s);
        ctx3d.stroke();
        ctx3d.fillStyle = hostCol;
        ctx3d.beginPath();
        ctx3d.arc(hostHead.x, hostHead.y - 4 * hostHead.s, 6.2 * hostHead.s, 0, 6.283);
        ctx3d.fill();
      },
    });

    // Lights (1 / 2 / 3)
    const lightConfigs: { x: number; y: number; z: number; rim?: boolean }[] = [
      { x: -46, y: 42, z: 22 },
      { x: 46, y: 40, z: 22 },
      { x: 34, y: 46, z: -48, rim: true },
    ].slice(0, tierDef.lights);

    lightConfigs.forEach((lg) => {
      const base = proj(lg.x, 0, lg.z, yw);
      items.push({
        z: base.z,
        draw: () => {
          const top = proj(lg.x, lg.y, lg.z, yw);
          const spreadL = proj(-16, 12, -14, yw);
          const spreadR = proj(16, 12, -14, yw);
          if (lg.rim) {
            ctx3d.globalAlpha = 0.24;
            drawPoly3D([top, spreadL, spreadR], rimCol);
            ctx3d.globalAlpha = 1;
          } else {
            drawPoly3D([top, spreadL, spreadR], beamCol);
          }
          ctx3d.strokeStyle = wallCol;
          ctx3d.lineWidth = 1.6;
          ctx3d.beginPath();
          ctx3d.moveTo(base.x, base.y);
          ctx3d.lineTo(top.x, top.y);
          ctx3d.stroke();
          ctx3d.fillStyle = lg.rim ? rimCol : lightCol;
          ctx3d.strokeStyle = wallCol;
          ctx3d.lineWidth = 1.2;
          ctx3d.beginPath();
          ctx3d.roundRect(top.x - 8 * top.s, top.y - 5 * top.s, 16 * top.s, 10 * top.s, 2.5);
          ctx3d.fill();
          ctx3d.stroke();
        },
      });
    });

    // Primary Camera + optional Secondary Low-Angle Camera (High Tier)
    const camConfigs: { x: number; y: number; z: number; tx: number; ty: number; tz: number }[] = [
      { x: 0, y: 26, z: 48, tx: 0, ty: 16, tz: -14 },
      { x: -34, y: 12, z: 30, tx: 0, ty: 24, tz: -56 },
    ].slice(0, tierDef.cams);

    camConfigs.forEach((cm) => {
      const camBase = proj(cm.x, 0, cm.z, yw);
      items.push({
        z: camBase.z,
        draw: () => {
          const camTop = proj(cm.x, cm.y, cm.z, yw);
          const legL = proj(cm.x - 8, 0, cm.z + 7, yw);
          const legR = proj(cm.x + 8, 0, cm.z + 7, yw);
          ctx3d.strokeStyle = camCol;
          ctx3d.lineWidth = 1.6;
          ctx3d.beginPath();
          ctx3d.moveTo(camBase.x, camBase.y);
          ctx3d.lineTo(camTop.x, camTop.y);
          ctx3d.moveTo(legL.x, legL.y);
          ctx3d.lineTo(camTop.x, camTop.y);
          ctx3d.lineTo(legR.x, legR.y);
          ctx3d.stroke();

          const fovTL = proj(cm.tx - 20, cm.ty + 10, cm.tz, yw);
          const fovTR = proj(cm.tx + 20, cm.ty + 10, cm.tz, yw);
          const fovBL = proj(cm.tx - 20, Math.max(2, cm.ty - 10), cm.tz, yw);
          const fovBR = proj(cm.tx + 20, Math.max(2, cm.ty - 10), cm.tz, yw);
          ctx3d.strokeStyle = fovCol;
          ctx3d.lineWidth = 1.1;
          ctx3d.setLineDash([4, 3]);
          ctx3d.globalAlpha = 0.65;
          [fovTL, fovTR, fovBL, fovBR].forEach((fp) => {
            ctx3d.beginPath();
            ctx3d.moveTo(camTop.x, camTop.y);
            ctx3d.lineTo(fp.x, fp.y);
            ctx3d.stroke();
          });
          ctx3d.setLineDash([]);
          ctx3d.globalAlpha = 1;

          ctx3d.fillStyle = camCol;
          ctx3d.beginPath();
          ctx3d.arc(camTop.x, camTop.y, 5 * camTop.s, 0, 6.283);
          ctx3d.fill();
        },
      });
    });

    // Painter's Algorithm sort back-to-front
    items.sort((a, b) => b.z - a.z);
    items.forEach((it) => it.draw());

    // Synchronized Top-Down 2D Radar
    drawRadar2D(yw, tierDef.lights, tierDef.cams);

    // Viewfinder bottom-right / top-right corner brackets
    const pad = 10;
    const len = 10;
    ctx3d.strokeStyle = wallCol;
    ctx3d.globalAlpha = 0.35;
    ctx3d.lineWidth = 1.3;
    ctx3d.beginPath();
    ctx3d.moveTo(w3 - pad - len, pad);
    ctx3d.lineTo(w3 - pad, pad);
    ctx3d.lineTo(w3 - pad, pad + len);
    ctx3d.moveTo(pad, h3 - pad - len);
    ctx3d.lineTo(pad, h3 - pad);
    ctx3d.lineTo(pad + len, h3 - pad);
    ctx3d.moveTo(w3 - pad - len, h3 - pad);
    ctx3d.lineTo(w3 - pad, h3 - pad);
    ctx3d.lineTo(w3 - pad, h3 - pad - len);
    ctx3d.stroke();
    ctx3d.globalAlpha = 1;
    void t;
  }

  function loop(t: number) {
    if (!run) return;
    drawAmbient(t);
    if (beat === 2) drawStudio3D(t);
    raf = requestAnimationFrame(loop);
  }

  function startAmbient() {
    if (!ctx || run) return;
    const f = fitCanvas(cv);
    W = f.w;
    H = f.h;
    D = f.dpr;
    fit3d();
    if (env.reduced) {
      drawAmbient(0);
      if (beat === 2) drawStudio3D(0);
      return;
    }
    run = true;
    raf = requestAnimationFrame(loop);
  }

  const onResize = () => {
    if (ctx) {
      const f = fitCanvas(cv);
      W = f.w;
      H = f.h;
      D = f.dpr;
      fit3d();
      if (!run) {
        drawAmbient(0);
        if (beat === 2) drawStudio3D(0);
      }
    }
  };
  window.addEventListener('resize', onResize);

  const onPtr = (e: PointerEvent) => {
    if (!env.reduced && !env.low && !isDragging3d) {
      const rx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ry = (e.clientY / window.innerHeight - 0.5) * 2;
      panel.style.transform = `perspective(1600px) rotateY(${(-rx * 1.6).toFixed(2)}deg) rotateX(${(ry * 1.2).toFixed(2)}deg)`;
    }
  };
  const onPtrLeave = () => {
    panel.style.transform = '';
  };
  root.addEventListener('pointermove', onPtr);
  root.addEventListener('pointerleave', onPtrLeave);

  /* ---------- Topbar, Bezier Beam, Chat & State Machine helpers ---------- */
  const chatView = qs(root, '.st-view[data-view="chat"]');
  const flySvg = root.querySelector<SVGSVGElement>('[data-fly-svg]')!;
  const topMode = qs(root, '[data-top-mode]');
  const topState = qs(root, '[data-top-state]');
  const smBadge = qs(root, '[data-sm-badge]');
  const smNodes = qsa(root, '[data-sm]');
  const thread = qs(root, '[data-thread]');
  const fill = qs(root, '[data-fill]');
  const progNum = qs(root, '[data-prog-num]');
  const json = qs(root, '[data-json]');
  const docCards = qsa(root, '[data-doc-card]');
  const docCardSts = qsa(root, '[data-doc-card-st]');
  const field = (k: string) => qs(root, `.st-fields [data-k="${k}"]`);

  function fireBezierBeam(fromEl: HTMLElement, toEl: HTMLElement) {
    if (env.reduced || env.low) return;
    const hostR = chatView.getBoundingClientRect();
    const r1 = fromEl.getBoundingClientRect();
    const r2 = toEl.getBoundingClientRect();
    if (!hostR.width || !r1.width || !r2.width) return;

    const x1 = r1.left - hostR.left + r1.width * 0.65;
    const y1 = r1.top - hostR.top + r1.height * 0.5;
    const x2 = r2.left - hostR.left + 8;
    const y2 = r2.top - hostR.top + r2.height * 0.5;
    const cx1 = x1 + (x2 - x1) * 0.45;
    const cy1 = y1 - 32;
    const cx2 = x1 + (x2 - x1) * 0.72;
    const cy2 = y2 + 18;

    const ns = 'http://www.w3.org/2000/svg';
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`);
    path.setAttribute('class', 'st-fly-path');
    flySvg.appendChild(path);
    const len = path.getTotalLength() || 220;
    path.style.strokeDasharray = `${len}`;
    path.style.strokeDashoffset = `${len}`;

    void anim(
      path,
      [
        { strokeDashoffset: len, opacity: 0.95 },
        { strokeDashoffset: 0, opacity: 0.95, offset: 0.68 },
        { strokeDashoffset: -len * 0.25, opacity: 0 },
      ],
      { duration: 480, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'both' },
    ).then(() => path.remove());
  }

  const bubble = (who: 'user' | 'ai', text: string, extra = ''): HTMLElement => {
    const b = document.createElement('div');
    b.className = `bub ${who}`;
    b.innerHTML = text + extra;
    thread.appendChild(b);
    thread.scrollTo({ top: thread.scrollHeight, behavior: env.reduced ? 'auto' : 'smooth' });
    return b;
  };
  const rise = (n: Element | null, d = 440) =>
    anim(n, [{ opacity: 0, transform: 'translateY(14px) scale(0.98)' }, { opacity: 1, transform: 'none' }], { duration: d });

  const setProgress = (n: number, count: number) => {
    fill.style.transform = `scaleX(${n})`;
    const str = `${count} / 5`;
    progNum.textContent = str;
    topState.textContent = `${str} 必填`;
  };

  const renderJson = (obj: Record<string, string>) => {
    const entries = Object.entries(obj);
    if (!entries.length) {
      json.innerHTML = `<span class="jk">// form_state 尚未初始化</span>\n<span class="jp">{ /* 等待状态机采集结构化槽位 */ }</span>`;
      return;
    }
    const lines = entries.map(
      ([k, v], idx) =>
        `  <span class="jk">"${k}"</span><span class="jp">:</span> <span class="jv">"${v}"</span>${idx < entries.length - 1 ? '<span class="jp">,</span>' : ''}`,
    );
    json.innerHTML = `<span class="jp">{</span>\n${lines.join('\n')}\n<span class="jp">}</span>`;
  };

  const fillField = (k: string, v: string) => {
    const li = field(k);
    li.classList.remove('is-missing');
    li.classList.add('done');
    qs(li, '.v').textContent = v;
    void anim(li, [{ backgroundColor: 'var(--s-ui-accent-soft)' }, { backgroundColor: 'transparent' }], { duration: 850 });
  };

  const setSmNode = (key: string, state: 'on' | 'done' | 'clear') => {
    const el = smNodes.find((n) => n.dataset.sm === key);
    if (!el) return;
    el.classList.remove('on', 'done');
    if (state !== 'clear') el.classList.add(state);
  };

  const setDocCardsState = (syncedCount: number) => {
    docCards.forEach((c, i) => {
      const ok = i < syncedCount;
      c.classList.toggle('is-synced', ok);
      if (docCardSts[i]) docCardSts[i].textContent = ok ? '已同步' : '缺口';
    });
  };

  const resetForm = (missingPulse = false) => {
    FIELDS.forEach(([k]) => {
      const li = field(k);
      li.classList.remove('done');
      li.classList.toggle('is-missing', missingPulse);
      qs(li, '.v').textContent = missingPulse ? '缺失' : '待采集';
    });
    smNodes.forEach((n) => n.classList.remove('on', 'done'));
    setProgress(0, 0);
    setDocCardsState(0);
    renderJson({});
  };

  /* ---------- Beat 0: clean aligned scattered requirements ---------- */
  async function tlMessy(sc: Scope) {
    topMode.textContent = '需求痛点 · 自由口述';
    smBadge.textContent = '无状态机约束';
    smBadge.classList.remove('is-active');
    thread.innerHTML = '';
    thread.scrollTop = 0;
    resetForm(true);
    if (env.reduced) {
      for (let i = 0; i < MESSY_ITEMS.length; i++) {
        const [txt, tag] = MESSY_ITEMS[i];
        bubble('user', txt, `<span class="st-frag">${tag}</span>`);
      }
      return;
    }
    let lastAnim: Promise<void> = Promise.resolve();
    for (let i = 0; i < MESSY_ITEMS.length; i++) {
      const [txt, tag] = MESSY_ITEMS[i];
      const b = bubble('user', txt, `<span class="st-frag">${tag}</span>`);
      lastAnim = anim(
        b,
        [
          { opacity: 0, transform: 'translateY(12px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 680 },
      );
      if (!(await sc.sleep(560))) return;
    }
    await lastAnim;
  }

  /* ---------- Beat 1: State machine chat + Bezier fly beam + off-topic deflection ---------- */
  const chipsHTML = (opts: string[]) => `<div class="chips" aria-hidden="true">${opts.map((o) => `<span>${o}</span>`).join('')}</div>`;
  const formAcc: Record<string, string> = {};

  async function ask(sc: Scope, q: string, opts: string[], pick: number, k: string, v: string, prog: number, count: number): Promise<boolean> {
    setSmNode(k, 'on');
    const a = bubble('ai', q, chipsHTML(opts));
    void rise(a);
    if (!(await sc.sleep(580))) return false;
    const chip = qsa(a, '.chips span')[pick];
    chip.classList.add('on');
    fireBezierBeam(chip, field(k));
    if (!(await sc.sleep(280))) return false;
    const u = bubble('user', opts[pick]);
    void rise(u, 360);
    fillField(k, v);
    setSmNode(k, 'done');
    setProgress(prog, count);
    formAcc[k] = v;
    renderJson(formAcc);
    setDocCardsState(count);
    return sc.sleep(360);
  }

  async function tlTalk(sc: Scope) {
    topMode.textContent = '调研表状态机 · 实时采集';
    smBadge.textContent = '状态机运行中';
    smBadge.classList.add('is-active');
    thread.innerHTML = '';
    for (const key of Object.keys(formAcc)) delete formAcc[key];
    resetForm(false);

    if (env.reduced) {
      bubble('ai', '请问您的身份是？', chipsHTML(['主理人（老板）', '主播', '运营', '其他']));
      bubble('user', '主理人（老板）');
      bubble('ai', '报价会在方案里给出，先把预算档定下来。', '<span class="tag">路由纠偏</span>');
      bubble('ai', '预算档大概是？', chipsHTML(['2万内', '2到4万', '4万以上']));
      bubble('user', '2到4万');
      fillField('role', '主理人');
      fillField('vertical', '鞋靴');
      fillField('budget', '2到4万');
      ['role', 'vertical', 'deflect', 'budget', 'resume'].forEach((s) => setSmNode(s, 'done'));
      setProgress(0.6, 3);
      setDocCardsState(3);
      renderJson({ role: '主理人', vertical: '鞋靴', budget: '2到4万', resume_token: 'session_ready' });
      return;
    }

    if (!(await sc.sleep(200))) return;
    if (!(await ask(sc, '请问您的身份是？', ['主理人（老板）', '主播', '运营', '其他'], 0, 'role', '主理人', 0.2, 1))) return;
    if (!(await ask(sc, '主要卖什么品类？', ['鞋靴', '美妆', '食品', '科技'], 0, 'vertical', '鞋靴', 0.4, 2))) return;

    setSmNode('deflect', 'on');
    const off = bubble('user', '能便宜点吗？');
    void rise(off, 360);
    if (!(await sc.sleep(480))) return;
    const back = bubble('ai', '报价会在方案里给出，先把预算档定下来。', '<span class="tag">路由纠偏 · 返回槽位</span>');
    void rise(back);
    if (!(await sc.sleep(740))) return;
    setSmNode('deflect', 'done');

    if (!(await ask(sc, '预算档大概是？', ['2万内', '2到4万', '4万以上'], 1, 'budget', '2到4万', 0.6, 3))) return;
    setSmNode('resume', 'done');
    formAcc.resume_token = 'session_ready';
    renderJson(formAcc);
  }

  /* ---------- Beat 2: 3D spatial viewport + tier linkage + cross-checks ---------- */
  const eqListEl = qs(root, '[data-eq-list]');
  const tierBadgeEl = qs(root, '[data-tier-badge]');
  const tierBtns = qsa<HTMLButtonElement>(root, '[data-tier]');
  const angleBtns = qsa<HTMLButtonElement>(root, '.st-angles button');
  const viewLabel = qs(root, '[data-view-label]');
  const hudEl = qs(root, '[data-3d-hud]');
  const wrap3d = qs(root, '[data-3d-wrap]');

  const renderTier = (tierIdx: number) => {
    activeTier = tierIdx;
    const t = TIERS[tierIdx] ?? TIERS[1];
    tierBtns.forEach((b, i) => b.classList.toggle('on', i === tierIdx));
    tierBadgeEl.textContent = `${t.name} · ${t.lights} 灯 ${t.cams} 机位`;
    eqListEl.innerHTML = t.equip
      .map(
        (e) => `
        <li>
          <span class="k">${e.cat}</span>
          <div class="st-eq-main"><b>${e.spec}</b><em class="num">${e.qty}</em></div>
          <span class="d">${e.desc}</span>
        </li>`,
      )
      .join('');
    if (!env.reduced) {
      void anim(eqListEl, [{ opacity: 0.5, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 240 });
    } else {
      drawStudio3D(0);
    }
  };

  tierBtns.forEach((b) => {
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = Number(b.dataset.tier);
      if (!Number.isNaN(idx)) renderTier(idx);
    });
  });

  const setAngle = (deg: number, fromUser = false) => {
    if (fromUser) userInteracted3d = true;
    angleBtns.forEach((a) => a.classList.toggle('on', Number(a.dataset.a) === deg));
    viewLabel.textContent = deg === 0 ? '正面 0°' : deg === 120 ? '左侧 120°' : '背面 240°';
    const rad = (deg * Math.PI) / 180 + 0.42;
    targetYaw = rad;
    hudEl.textContent = `AZIMUTH ${String(deg).padStart(3, '0')}° · 拖拽环绕`;
    if (env.reduced) {
      studioYaw = targetYaw;
      drawStudio3D(0);
      drawAmbient(0);
    }
  };

  angleBtns.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      setAngle(Number(btn.dataset.a), true);
    });
  });

  wrap3d.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    isDragging3d = true;
    userInteracted3d = true;
    dragStartX = e.clientX;
    dragStartYaw = targetYaw;
    wrap3d.setPointerCapture(e.pointerId);
  });
  wrap3d.addEventListener('pointermove', (e) => {
    if (!isDragging3d) return;
    const dx = e.clientX - dragStartX;
    targetYaw = dragStartYaw + dx * 0.012;
    const deg = (Math.round(((targetYaw - 0.42) * 180) / Math.PI) % 360 + 360) % 360;
    viewLabel.textContent = `自由视角 ${deg}°`;
    hudEl.textContent = `AZIMUTH ${String(deg).padStart(3, '0')}° · 自由环绕`;
    angleBtns.forEach((a) => a.classList.remove('on'));
    if (env.reduced) drawStudio3D(0);
  });
  const stopDrag3d = () => {
    isDragging3d = false;
  };
  wrap3d.addEventListener('pointerup', stopDrag3d);
  wrap3d.addEventListener('pointercancel', stopDrag3d);

  async function tlPlan(sc: Scope, onIntroDone?: () => void) {
    topMode.textContent = '我的方案 · 360° 空间与交付';
    topState.textContent = 'plan.json 已校验';
    userInteracted3d = false;
    fit3d();
    renderTier(1);
    setAngle(0, false);

    const pipe = qsa(root, '.st-pipe li');
    const eq = qsa(root, '.st-eq li');
    const tiers = qsa(root, '.st-tiers button');
    const packs = qsa(root, '.st-pack li');
    const checks = qsa(root, '[data-chk]');
    const zip = qs(root, '.st-zip');

    pipe.forEach((p) => p.classList.remove('on', 'done'));
    checks.forEach((c) => c.classList.remove('on'));
    [...eq, ...tiers, ...packs, zip].forEach((n) => reset(n));

    if (env.reduced) {
      pipe.forEach((p) => p.classList.add('done'));
      checks.forEach((c) => c.classList.add('on'));
      drawStudio3D(0);
      onIntroDone?.();
      return;
    }

    eq.forEach((n, i) => void anim(n, [{ opacity: 0.7, transform: 'translateX(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 400, delay: i * 50 }));
    tiers.forEach((n, i) => void anim(n, [{ opacity: 0.7, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 400, delay: 140 + i * 50 }));
    packs.forEach((n, i) => void anim(n, [{ opacity: 0.7, transform: 'translateX(10px)' }, { opacity: 1, transform: 'none' }], { duration: 400, delay: 180 + i * 50 }));
    void anim(zip, [{ opacity: 0.7, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 450, delay: 280 });

    for (let i = 0; i < pipe.length; i++) {
      if (i > 0) {
        pipe[i - 1].classList.remove('on');
        pipe[i - 1].classList.add('done');
      }
      pipe[i].classList.add('on');
      if (i >= 3 && checks[i - 3]) checks[i - 3].classList.add('on');
      if (!(await sc.sleep(360))) return;
    }
    pipe[pipe.length - 1]?.classList.remove('on');
    pipe[pipe.length - 1]?.classList.add('done');
    checks.forEach((c) => c.classList.add('on'));
    onIntroDone?.();

    let a = 0;
    const seq = [120, 240, 0];
    while (sc.alive && !env.reduced) {
      if (!(await sc.sleep(1900))) return;
      if (!userInteracted3d && !isDragging3d) {
        setAngle(seq[a % 3], false);
        a++;
      }
    }
  }

  const views = ['chat', 'chat', 'plan'];
  const inst: WorldInst = {
    el: root,
    nextLabel: (b) => (b === 2 ? '下一个世界' : b === 0 ? '看它如何整理' : '看最终产出'),
    title: (b) => `直播间智能搭建，${['问题', '能力', '产出'][b]}：${COPY[b].h}`,
    focusEl: () => qs(root, '[data-n="h"]'),
    settled() {
      startAmbient();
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
      if (first) startAmbient();
      if (first && !env.reduced) {
        void anim(stage, [{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }], { duration: 1000, delay: 250, fill: 'backwards' });
      }
      const sameView = views[b] === views[Math.max(0, b - dir)] && !first;
      await Promise.all([swapNarr(narr, COPY[b], instant || first, dir), sameView ? Promise.resolve() : switchView(panel, views[b], instant || first)]);
      if (b === 0) void runDemo(inst, sc, () => tlMessy(sc));
      if (b === 1) void runDemo(inst, sc, () => tlTalk(sc));
      if (b === 2) {
        fit3d();
        if (!env.reduced) {
          inst.demoBusy = true;
          inst.onDemoChange?.();
        }
        void tlPlan(sc, () => {
          if (sc.alive && inst.demoBusy) {
            inst.demoBusy = false;
            inst.onDemoChange?.();
          }
        });
      }
    },
    destroy() {
      scope.cancel();
      inst.demoBusy = false;
      run = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    },
  };
  void clamp;
  return inst;
}

export const studioWorld: WorldDef = { id: 'studio', beats: 3, create };
