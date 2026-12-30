// Antigravity Studio — 14 Reusable Deterministic 60fps Motion Effects Library
// Requires: ../core/motion.js (window.STUDIO)
window.FX = (function () {
  const S = window.STUDIO;

  // 1. 开场动画 (Intro Curtain & Theatrical Split)
  function introCurtain(ctx, w, h, p, opts = {}) {
    const open = S.ease.inOutQuart(S.clamp(p, 0, 1));
    const halfW = (w * 0.5) * (1 - open);
    const col = opts.curtainColor || "#101E1B";
    const gold = opts.accent || "#D89B3C";

    ctx.save();
    // Left & Right heavy velvet/paper curtains
    if (halfW > 1) {
      ctx.fillStyle = col;
      ctx.fillRect(0, 0, halfW, h);
      ctx.fillRect(w - halfW, 0, halfW, h);
      // Gold trim along inner seam
      ctx.fillStyle = gold;
      ctx.fillRect(halfW - 4, 0, 4, h);
      ctx.fillRect(w - halfW, 0, 4, h);
    }
    // Center emblem splits and fades as curtains open
    const titleOp = 1 - S.ease.outCubic(S.invLerp(0.15, 0.72, p));
    if (titleOp > 0.01 && opts.title) {
      ctx.globalAlpha = titleOp;
      ctx.fillStyle = "#F4EDE1";
      ctx.font = `700 ${opts.fontSize || 76}px 'Noto Serif SC', Georgia, serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const spread = open * 60;
      ctx.fillText(opts.title, w * 0.5, h * 0.47 - spread * 0.4);
      if (opts.subtitle) {
        ctx.fillStyle = gold;
        ctx.font = "600 24px Georgia, serif";
        ctx.fillText(opts.subtitle, w * 0.5, h * 0.53 + spread * 0.3);
      }
    }
    ctx.restore();
  }

  // 2. 视差滚动 (Multi-Plane Parallax Scrolling)
  function parallaxLayers(ctx, w, h, scrollY, layers) {
    for (const layer of layers) {
      ctx.save();
      const offsetY = -scrollY * (layer.speed ?? 1.0);
      ctx.translate(0, offsetY);
      layer.draw(ctx, w, h, scrollY);
      ctx.restore();
    }
  }

  // 3. 吸顶导航 (Sticky Editorial Header with Live Progress Bar)
  function stickyHeader(ctx, w, scrollY, triggerY, pinY, opts = {}) {
    const pinned = scrollY >= triggerY;
    const y = pinned ? pinY : (pinY + (triggerY - scrollY));
    const h = opts.height || 92;
    const bg = pinned ? (opts.pinnedBg || "rgba(16, 30, 27, 0.92)") : (opts.idleBg || "rgba(242, 235, 224, 0.95)");
    const fg = pinned ? (opts.pinnedFg || "#F4EDE1") : (opts.idleFg || "#182320");
    const accent = opts.accent || "#D89B3C";

    ctx.save();
    ctx.fillStyle = bg;
    ctx.fillRect(0, y, w, h);
    ctx.strokeStyle = pinned ? "rgba(216,155,60,0.45)" : "rgba(24,35,32,0.18)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, y + h); ctx.lineTo(w, y + h); ctx.stroke();

    // Left badge & title
    ctx.fillStyle = accent;
    ctx.font = "700 20px Georgia, monospace"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillText(opts.badge || "CHAPTER 01", 56, y + h * 0.5);
    ctx.fillStyle = fg;
    ctx.font = "700 30px 'Noto Serif SC', serif";
    ctx.fillText(opts.title || "吸顶导航标题", 230, y + h * 0.5);

    // Right status pill
    ctx.fillStyle = pinned ? "#C84B28" : "rgba(24,35,32,0.12)";
    ctx.fillRect(w - 196, y + h * 0.5 - 18, 140, 36);
    ctx.fillStyle = pinned ? "#FAF5EB" : "#4A4338";
    ctx.font = "700 18px Georgia, monospace"; ctx.textAlign = "center";
    ctx.fillText(pinned ? "PINNED" : "SCROLL", w - 126, y + h * 0.5 + 1);

    // Live reading progress line along bottom edge
    if (opts.progress !== undefined) {
      ctx.fillStyle = accent;
      ctx.fillRect(0, y + h - 4, w * S.clamp(opts.progress, 0, 1), 4);
    }
    ctx.restore();
  }

  // 4. 滚动渐显 (Staggered Clip-Masked Scroll Reveal)
  function scrollReveal(ctx, x, y, w, h, p, drawFn) {
    const easeP = S.ease.outCubic(S.clamp(p, 0, 1));
    if (easeP <= 0.001) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 10, y - 10, w + 20, h + 20);
    ctx.clip();
    ctx.globalAlpha = S.clamp(easeP * 1.15, 0, 1);
    ctx.translate(0, (1 - easeP) * 58);
    drawFn(ctx, x, y, w, h, easeP);
    ctx.restore();
  }

  // 5. 悬停菜单 (Hover / Spotlight Focus Menu with Virtual Pointer)
  function hoverSpotlightMenu(ctx, x, y, w, items, activeFloat, opts = {}) {
    const rowH = opts.rowH || 108;
    const gap = opts.gap || 16;
    const accent = opts.accent || "#C84B28";
    const gold = opts.gold || "#D89B3C";

    items.forEach((item, idx) => {
      const dist = Math.abs(activeFloat - idx);
      const focus = S.ease.outCubic(S.clamp(1 - dist, 0, 1));
      const ry = y + idx * (rowH + gap);
      const shiftX = focus * 24;

      ctx.save();
      ctx.translate(x + shiftX, ry);
      // Card background morphs from muted cream to rich dark obsidian when hovered!
      ctx.fillStyle = focus > 0.35 ? `rgba(18, 30, 27, ${(0.55 + focus * 0.42).toFixed(2)})` : "rgba(242, 235, 224, 0.90)";
      ctx.fillRect(0, 0, w - shiftX, rowH);
      ctx.strokeStyle = focus > 0.35 ? gold : "rgba(24,35,32,0.18)";
      ctx.lineWidth = 1.5 + focus * 2;
      ctx.strokeRect(0, 0, w - shiftX, rowH);

      // Left active indicator bar
      if (focus > 0.05) {
        ctx.fillStyle = accent;
        ctx.fillRect(0, 0, 10 * focus, rowH);
      }

      // Index number + label
      ctx.fillStyle = focus > 0.35 ? gold : "#8A7D6B";
      ctx.font = "700 22px Georgia, monospace"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText(`0${idx + 1}`, 30, rowH * 0.5);

      ctx.fillStyle = focus > 0.35 ? "#F6EFE2" : "#1D2421";
      ctx.font = `700 ${Math.round(32 + focus * 6)}px 'Noto Serif SC', serif`;
      ctx.fillText(item.label, 90, rowH * 0.44);

      if (item.sub) {
        ctx.fillStyle = focus > 0.35 ? "rgba(242,189,99,0.88)" : "rgba(70,64,56,0.65)";
        ctx.font = "500 20px 'Noto Serif SC', sans-serif";
        ctx.fillText(item.sub, 90, rowH * 0.76);
      }

      // Right arrow pops in on hover
      ctx.globalAlpha = 0.25 + focus * 0.75;
      ctx.fillStyle = focus > 0.35 ? gold : "#1D2421";
      ctx.font = "700 32px Georgia, serif"; ctx.textAlign = "right";
      ctx.fillText("→", w - shiftX - 28 + focus * 8, rowH * 0.5);
      ctx.restore();
    });

    // Smooth virtual editorial pointer ring gliding down the menu
    const ptrY = y + activeFloat * (rowH + gap) + rowH * 0.5;
    const ptrX = x + w - 85;
    ctx.save();
    ctx.strokeStyle = accent; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ptrX, ptrY, 18, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "rgba(200,75,40,0.22)"; ctx.fill();
    ctx.restore();
  }

  // 6. 跑马灯 (Infinite Seamless Editorial Marquee Ribbon)
  function marqueeRibbon(ctx, x, y, w, h, t, opts = {}) {
    const text = (opts.text || "ANTIGRAVITY STUDIO  ·  MIXED MEDIA  ·  60FPS  ·  ") + "  ";
    const speed = opts.speed ?? 160; // px per second (negative = rightwards)
    const bg = opts.bg || "#135D45";
    const fg = opts.fg || "#F4EDE1";
    const tilt = opts.tilt || 0;

    ctx.save();
    ctx.translate(x + w * 0.5, y + h * 0.5);
    ctx.rotate(tilt);
    ctx.beginPath(); ctx.rect(-w * 0.6, -h * 0.5, w * 1.2, h); ctx.clip();
    ctx.fillStyle = bg; ctx.fillRect(-w * 0.6, -h * 0.5, w * 1.2, h);

    ctx.font = opts.font || "700 34px Georgia, 'Noto Serif SC', serif";
    ctx.fillStyle = fg; ctx.textBaseline = "middle"; ctx.textAlign = "left";
    const tw = ctx.measureText(text).width;
    const offset = ((t * speed) % tw + tw) % tw;
    for (let drawX = -w * 0.6 - offset; drawX < w * 0.7; drawX += tw) {
      ctx.fillText(text, drawX, 2);
    }
    ctx.restore();
  }

  // 7. 横向滚动 (Horizontal Side-Tracking Gallery)
  function horizontalGallery(ctx, w, y, cardW, cardH, p, cards, opts = {}) {
    const gap = opts.gap || 44;
    const totalSpan = (cards.length - 1) * (cardW + gap);
    const scrollX = S.ease.inOutCubic(S.clamp(p, 0, 1)) * totalSpan;
    const centerX = w * 0.5;

    cards.forEach((card, i) => {
      const cx = centerX + i * (cardW + gap) - scrollX;
      if (cx + cardW < -100 || cx - cardW > w + 100) return;
      const distNorm = S.clamp(Math.abs(cx - centerX) / (cardW + gap), 0, 1);
      const scale = S.lerp(1.04, 0.90, distNorm);

      ctx.save();
      ctx.translate(cx, y + cardH * 0.5);
      ctx.scale(scale, scale);
      ctx.shadowColor = "rgba(0,0,0,0.32)"; ctx.shadowBlur = 28; ctx.shadowOffsetY = 14;
      ctx.fillStyle = card.bg || "#F4EDE0";
      ctx.fillRect(-cardW * 0.5, -cardH * 0.5, cardW, cardH);
      ctx.shadowColor = "transparent";
      ctx.strokeStyle = distNorm < 0.25 ? "#D89B3C" : "rgba(24,35,32,0.22)";
      ctx.lineWidth = distNorm < 0.25 ? 4 : 2;
      ctx.strokeRect(-cardW * 0.5, -cardH * 0.5, cardW, cardH);

      if (card.draw) card.draw(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, 1 - distNorm);
      ctx.restore();
    });
  }

  // 8. 遮罩展开 (Mask Reveal: iris | slit | diagonal)
  function maskReveal(ctx, w, h, p, shape, drawUnder, drawOver) {
    drawUnder(ctx, w, h);
    const ep = S.ease.inOutCubic(S.clamp(p, 0, 1));
    if (ep <= 0.001) return;
    ctx.save();
    ctx.beginPath();
    if (shape === "iris") {
      const maxR = Math.hypot(w, h) * 0.6;
      ctx.arc(w * 0.5, h * 0.5, maxR * ep, 0, Math.PI * 2);
    } else if (shape === "slit") {
      const rw = w * ep;
      ctx.rect((w - rw) * 0.5, 0, rw, h);
    } else {
      // diagonal sweep
      const reach = (w + h) * ep;
      ctx.moveTo(0, 0); ctx.lineTo(reach, 0); ctx.lineTo(0, reach); ctx.closePath();
    }
    ctx.clip();
    drawOver(ctx, w, h);
    ctx.restore();
  }

  // 9. 滚动叙事 (Scrollytelling: Pinned Visual Stage + Scrolling Story Cards)
  function scrollytellingStage(ctx, w, h, stepFloat, steps, drawPinnedVisual) {
    // Pinned visual canvas occupies upper/full backdrop and smoothly morphs with stepFloat!
    drawPinnedVisual(ctx, w, h, stepFloat);

    // Foreground scrolling story cards glide up over bottom zone
    const cardW = w - 160, cardH = 210, spacing = 420;
    steps.forEach((st, idx) => {
      const rel = idx - stepFloat; // 0 = centered in focus zone
      const cy = h * 0.74 + rel * spacing;
      if (cy < h * 0.42 || cy > h + 160) return;
      const alpha = S.clamp(1 - Math.abs(rel) * 0.9, 0, 1);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "rgba(16, 28, 25, 0.90)";
      ctx.fillRect(80, cy - cardH * 0.5, cardW, cardH);
      ctx.strokeStyle = "#D89B3C"; ctx.lineWidth = 2;
      ctx.strokeRect(80, cy - cardH * 0.5, cardW, cardH);
      ctx.fillStyle = "#D89B3C"; ctx.font = "700 20px Georgia, monospace"; ctx.textAlign = "left";
      ctx.fillText(`STEP 0${idx + 1} // ${st.tag}`, 114, cy - 48);
      ctx.fillStyle = "#F6EFE2"; ctx.font = "700 34px 'Noto Serif SC', serif";
      ctx.fillText(st.title, 114, cy + 6);
      ctx.fillStyle = "rgba(235,223,200,0.82)"; ctx.font = "500 24px 'Noto Serif SC', sans-serif";
      ctx.fillText(st.body, 114, cy + 56);
      ctx.restore();
    });
  }

  // 10. Bonus: 文字拆分入场 (Split-Text Baseline Rise)
  function splitTextRise(ctx, text, cx, cy, p, opts = {}) {
    const chars = Array.from(text);
    const font = opts.font || "700 64px 'Noto Serif SC', Georgia, serif";
    ctx.save();
    ctx.font = font; ctx.fillStyle = opts.color || "#182320"; ctx.textBaseline = "alphabetic";
    const widths = chars.map(ch => ctx.measureText(ch).width + (opts.tracking || 4));
    const totalW = widths.reduce((a, b) => a + b, 0);
    let curX = cx - totalW * 0.5;
    const hClip = opts.lineH || 90;

    ctx.beginPath(); ctx.rect(curX - 20, cy - hClip * 0.85, totalW + 40, hClip); ctx.clip();
    chars.forEach((ch, i) => {
      const stagger = i * (opts.stagger || 0.045);
      const cp = S.ease.outQuart(S.invLerp(stagger, stagger + 0.45, p));
      ctx.save();
      ctx.globalAlpha = cp;
      ctx.fillText(ch, curX, cy + (1 - cp) * 72);
      ctx.restore();
      curX += widths[i];
    });
    ctx.restore();
  }

  // 11. Bonus: 数字滚动计数器 (Odometer Number Counter)
  function odometerCounter(ctx, fromVal, toVal, x, y, p, opts = {}) {
    const val = S.lerp(fromVal, toVal, S.ease.outQuart(S.clamp(p, 0, 1)));
    const str = (opts.prefix || "") + (opts.decimals ? val.toFixed(opts.decimals) : Math.round(val)) + (opts.suffix || "");
    ctx.save();
    ctx.font = opts.font || "900 132px Georgia, serif";
    ctx.fillStyle = opts.color || "#C84B28";
    ctx.textAlign = opts.align || "center"; ctx.textBaseline = "middle";
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  // 12. Bonus: 手绘红笔下划线 (Red-Pen Hand-Drawn Underline)
  function penUnderline(ctx, x1, y1, x2, y2, p, opts = {}) {
    const ep = S.ease.outCubic(S.clamp(p, 0, 1));
    if (ep <= 0.01) return;
    ctx.save();
    ctx.strokeStyle = opts.color || "#C83B22";
    ctx.lineWidth = opts.width || 8; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    const curX = S.lerp(x1, x2, ep), curY = S.lerp(y1, y2, ep);
    ctx.quadraticCurveTo((x1 + curX) * 0.5, (y1 + curY) * 0.5 - 6 * ep, curX, curY);
    ctx.stroke();
    ctx.restore();
  }

  // 13. Bonus: 卡片堆叠甩落 (Card Deck Stack)
  function cardDeckStack(ctx, cx, cy, p, cards) {
    cards.forEach((c, idx) => {
      const cp = S.ease.outQuart(S.invLerp(idx * 0.25, idx * 0.25 + 0.35, p));
      if (cp <= 0.001) return;
      ctx.save();
      ctx.translate(cx + (1 - cp) * (idx % 2 === 0 ? -360 : 360) + (c.ox || 0), cy + (1 - cp) * -180 + (c.oy || 0));
      ctx.rotate(S.lerp(idx % 2 === 0 ? -0.35 : 0.35, c.rot || 0, cp));
      ctx.shadowColor = "rgba(0,0,0,0.28)"; ctx.shadowBlur = 24; ctx.shadowOffsetY = 12;
      ctx.fillStyle = c.bg || "#F4ECD9";
      ctx.fillRect(-260, -130, 520, 260);
      ctx.shadowColor = "transparent";
      ctx.strokeStyle = "rgba(40,34,26,0.25)"; ctx.lineWidth = 2;
      ctx.strokeRect(-260, -130, 520, 260);
      ctx.fillStyle = "#182320"; ctx.font = "700 42px 'Noto Serif SC', serif"; ctx.textAlign = "left";
      ctx.fillText(c.title, -220, -25);
      ctx.fillStyle = "#8C3B22"; ctx.font = "600 22px Georgia, serif";
      ctx.fillText(c.sub || "", -220, 35);
      ctx.restore();
    });
  }

  // 14. Bonus: 高光扫光 (Specular Spotlight Sweep)
  function spotlightSweep(ctx, x, y, w, h, p, opts = {}) {
    const ep = S.clamp(p, 0, 1);
    if (ep <= 0 || ep >= 1) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    const sx = S.lerp(x - w * 0.4, x + w * 1.4, ep);
    const g = ctx.createLinearGradient(sx - 120, y, sx + 120, y + h * 0.4);
    g.addColorStop(0, "rgba(255,248,224,0)");
    g.addColorStop(0.5, `rgba(255,248,224,${opts.alpha || 0.32})`);
    g.addColorStop(1, "rgba(255,248,224,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  return {
    introCurtain, parallaxLayers, stickyHeader, scrollReveal,
    hoverSpotlightMenu, marqueeRibbon, horizontalGallery, maskReveal,
    scrollytellingStage, splitTextRise, odometerCounter, penUnderline,
    cardDeckStack, spotlightSweep
  };
})();
