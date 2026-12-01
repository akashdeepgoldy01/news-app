// SACH — share card
//
// Renders an analysis as a 1080×1080 editorial PNG (topic, both headlines,
// a visible SACH watermark and a link back), then hands it to the native
// share sheet where supported, or downloads it and copies the link.
// Requires sach.js.

const SHARE_COLORS = {
  surface:   '#f8f9fa',
  card:      '#ffffff',
  ink:       '#2b3437',
  inkMuted:  '#586064',
  outline:   '#737c7f',
  primary:   '#545e76',
  secondary: '#48617e',
  chip:      '#d1e4ff',
};

function shareUrl(a) {
  const base = location.origin && location.origin !== 'null'
    ? location.origin + location.pathname.replace(/[^/]*$/, '') + 'index.html'
    : 'index.html';
  const p = new URLSearchParams({ topic: a.topic });
  if (a.lens && a.lens !== 'default') p.set('lens', a.lens);
  if (a.range?.key) p.set('range', a.range.key);
  if (a.range?.key === 'custom') { p.set('from', a.range.from); p.set('to', a.range.to); }
  if (a.country) p.set('country', a.country);
  return `${base}?${p.toString()}`;
}

function shortLinkLabel(url) {
  try {
    const u = new URL(url);
    return (u.host + u.pathname.replace(/\/index\.html$/, '')).replace(/\/$/, '');
  } catch { return 'SACH'; }
}

// Word-wrap `text` to `maxWidth`, at most `maxLines`, ellipsizing the last.
function wrapLines(ctx, text, maxWidth, maxLines) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (let i = 0; i < words.length; i++) {
    const test = line ? line + ' ' + words[i] : words[i];
    if (ctx.measureText(test).width <= maxWidth || !line) {
      line = test;
    } else {
      lines.push(line);
      line = words[i];
      if (lines.length === maxLines) { line = ''; break; }
    }
  }
  if (line) lines.push(line);
  const truncated = lines.length > maxLines || words.join(' ').length > lines.join(' ').length;
  const out = lines.slice(0, maxLines);
  if (truncated && out.length) {
    let last = out[out.length - 1];
    while (last && ctx.measureText(last + '…').width > maxWidth) last = last.replace(/\s*\S+$/, '');
    out[out.length - 1] = (last || out[out.length - 1]) + '…';
  }
  return out;
}

function setSpacing(ctx, px) {
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${px}px`;
}

function fillRounded(ctx, x, y, w, h, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
  ctx.fill();
}

async function renderShareCard(a, link) {
  const S = 1080, PAD = 88, W = S - PAD * 2;
  const canvas = document.createElement('canvas');
  canvas.width = S; canvas.height = S;
  const ctx = canvas.getContext('2d');

  try {
    await Promise.all([
      document.fonts.load('italic 400 60px Newsreader'),
      document.fonts.load('500 38px Newsreader'),
      document.fonts.load('italic 500 300px Newsreader'),
      document.fonts.load('700 20px "Public Sans"'),
      document.fonts.load('400 22px "Public Sans"'),
    ]);
  } catch {}

  // Paper
  ctx.fillStyle = SHARE_COLORS.surface;
  ctx.fillRect(0, 0, S, S);

  // Watermark: oversized italic mark, diagonal, very faint
  ctx.save();
  ctx.translate(S / 2, S / 2);
  ctx.rotate(-Math.PI / 9);
  ctx.globalAlpha = 0.045;
  ctx.fillStyle = SHARE_COLORS.primary;
  ctx.font = 'italic 500 340px Newsreader, Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SACH', 0, 0);
  ctx.restore();

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  // Kicker
  let y = 136;
  ctx.font = '700 20px "Public Sans", Arial, sans-serif';
  ctx.fillStyle = SHARE_COLORS.outline;
  setSpacing(ctx, 6);
  ctx.fillText('PERSPECTIVES ON', PAD, y);
  setSpacing(ctx, 0);

  // Topic
  ctx.font = 'italic 400 58px Newsreader, Georgia, serif';
  ctx.fillStyle = SHARE_COLORS.ink;
  const topicLines = wrapLines(ctx, a.topic, W, 3);
  y += 72;
  for (const l of topicLines) { ctx.fillText(l, PAD, y); y += 68; }

  // Meta (lens · range · country)
  const meta = analysisMeta(a);
  if (meta) {
    y += 2;
    ctx.font = '700 18px "Public Sans", Arial, sans-serif';
    ctx.fillStyle = SHARE_COLORS.outline;
    setSpacing(ctx, 4);
    ctx.fillText(meta.toUpperCase(), PAD, y);
    setSpacing(ctx, 0);
    y += 18;
  }

  // Two panels share the remaining height above the footer
  const footerTop = S - 118;
  const gap = 22;
  const panelTop = y + 28;
  const panelH = Math.min(260, Math.floor((footerTop - panelTop - gap) / 2));
  const panels = [
    { label: 'MAINSTREAM MEDIA', color: SHARE_COLORS.primary,   title: cleanText(a.mainstream?.title) },
    { label: 'CONTRARIAN VIEW',  color: SHARE_COLORS.secondary, title: cleanText(a.contrarian?.title) },
  ];
  panels.forEach((p, i) => {
    const top = panelTop + i * (panelH + gap);
    fillRounded(ctx, PAD, top, W, panelH, 24, SHARE_COLORS.card);
    // accent rule on the left, tonal not loud
    fillRounded(ctx, PAD, top, 8, panelH, 4, i === 0 ? SHARE_COLORS.primary : SHARE_COLORS.chip);

    ctx.font = '700 19px "Public Sans", Arial, sans-serif';
    ctx.fillStyle = p.color;
    setSpacing(ctx, 5);
    ctx.fillText(p.label, PAD + 48, top + 58);
    setSpacing(ctx, 0);

    ctx.font = '500 38px Newsreader, Georgia, serif';
    ctx.fillStyle = SHARE_COLORS.ink;
    const maxLines = Math.max(1, Math.floor((panelH - 100) / 48));
    let ly = top + 112;
    for (const l of wrapLines(ctx, p.title, W - 96, maxLines)) { ctx.fillText(l, PAD + 48, ly); ly += 48; }
  });

  // Footer: link left, mark right
  const fy = S - 64;
  ctx.font = '400 22px "Public Sans", Arial, sans-serif';
  ctx.fillStyle = SHARE_COLORS.outline;
  const linkText = wrapLines(ctx, shortLinkLabel(link), W - 220, 1)[0] || '';
  ctx.fillText(linkText, PAD, fy);

  ctx.font = 'italic 500 46px Newsreader, Georgia, serif';
  ctx.fillStyle = SHARE_COLORS.primary;
  ctx.globalAlpha = 0.85;
  ctx.textAlign = 'right';
  ctx.fillText('SACH', S - PAD, fy + 4);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  return await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
}

function slugify(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'analysis';
}

async function shareAnalysisCard(a) {
  const link = shareUrl(a);
  const blob = await renderShareCard(a, link);
  if (!blob) throw new Error('Could not render image');
  const name = `sach-${slugify(a.topic)}.png`;
  const file = new File([blob], name, { type: 'image/png' });
  const text = `Both sides of "${a.topic}" on SACH: ${link}`;

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'SACH', text });
      return 'shared';
    } catch (e) {
      if (e && e.name === 'AbortError') return 'cancelled';
      // fall through to download
    }
  }

  const url = URL.createObjectURL(blob);
  const aEl = document.createElement('a');
  aEl.href = url; aEl.download = name;
  document.body.appendChild(aEl); aEl.click(); aEl.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);

  try { await navigator.clipboard.writeText(link); return 'downloaded+copied'; }
  catch { return 'downloaded'; }
}
