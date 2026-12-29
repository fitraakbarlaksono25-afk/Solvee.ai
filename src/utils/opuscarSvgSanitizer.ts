const ALLOWED_TAGS: Record<string, string> = {
  svg: 'svg',
  g: 'g',
  path: 'path',
  circle: 'circle',
  ellipse: 'ellipse',
  rect: 'rect',
  line: 'line',
  polyline: 'polyline',
  polygon: 'polygon',
  defs: 'defs',
  lineargradient: 'linearGradient',
  radialgradient: 'radialGradient',
  stop: 'stop',
  clippath: 'clipPath',
  mask: 'mask',
  text: 'text',
  tspan: 'tspan',
};

const DROP_WITH_CONTENT = new Set([
  'script',
  'style',
  'foreignobject',
  'iframe',
  'object',
  'embed',
  'audio',
  'video',
  'animate',
  'animatemotion',
  'animatetransform',
  'set',
  'metadata',
]);

const ALLOWED_ATTRS: Record<string, string> = {
  xmlns: 'xmlns',
  viewbox: 'viewBox',
  width: 'width',
  height: 'height',
  preserveaspectratio: 'preserveAspectRatio',
  id: 'id',
  x: 'x',
  y: 'y',
  dx: 'dx',
  dy: 'dy',
  x1: 'x1',
  y1: 'y1',
  x2: 'x2',
  y2: 'y2',
  cx: 'cx',
  cy: 'cy',
  r: 'r',
  rx: 'rx',
  ry: 'ry',
  fx: 'fx',
  fy: 'fy',
  d: 'd',
  points: 'points',
  fill: 'fill',
  'fill-opacity': 'fill-opacity',
  'fill-rule': 'fill-rule',
  stroke: 'stroke',
  'stroke-width': 'stroke-width',
  'stroke-linecap': 'stroke-linecap',
  'stroke-linejoin': 'stroke-linejoin',
  'stroke-dasharray': 'stroke-dasharray',
  'stroke-dashoffset': 'stroke-dashoffset',
  'stroke-opacity': 'stroke-opacity',
  opacity: 'opacity',
  transform: 'transform',
  'clip-path': 'clip-path',
  'clip-rule': 'clip-rule',
  mask: 'mask',
  offset: 'offset',
  'stop-color': 'stop-color',
  'stop-opacity': 'stop-opacity',
  gradientunits: 'gradientUnits',
  gradienttransform: 'gradientTransform',
  spreadmethod: 'spreadMethod',
  'font-family': 'font-family',
  'font-size': 'font-size',
  'font-weight': 'font-weight',
  'text-anchor': 'text-anchor',
  'dominant-baseline': 'dominant-baseline',
  'letter-spacing': 'letter-spacing',
};

const MAX_SVG_LENGTH = 48_000;

function escapeAttrValue(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function isSafeAttrValue(attrName: string, rawVal: string): boolean {
  const val = rawVal.trim();
  if (!val || val.length > 16_000) return false;
  const lower = val.toLowerCase();
  if (
    lower.includes('javascript:') ||
    lower.includes('vbscript:') ||
    lower.includes('data:') ||
    lower.includes('expression(') ||
    lower.includes('@import') ||
    lower.includes('http://') ||
    lower.includes('https://')
  ) {
    return false;
  }
  if (attrName === 'xmlns') {
    return val === 'http://www.w3.org/2000/svg';
  }
  if (attrName === 'viewBox') {
    return /^-?\d+(?:\.\d+)?[\s,]+-?\d+(?:\.\d+)?[\s,]+\d+(?:\.\d+)?[\s,]+\d+(?:\.\d+)?$/.test(val);
  }
  if (attrName === 'id') {
    return /^[a-zA-Z_][a-zA-Z0-9_-]{0,63}$/.test(val);
  }
  // Any url(...) reference must point strictly to a local fragment ID
  const urlMatches = val.match(/url\s*\([^)]*\)/gi);
  if (urlMatches) {
    for (const m of urlMatches) {
      if (!/^url\s*\(\s*['"]?#[a-zA-Z_][a-zA-Z0-9_-]{0,63}['"]?\s*\)$/i.test(m)) {
        return false;
      }
    }
  }
  return true;
}

function sanitizeAttributes(rawAttrs: string, isRootSvg: boolean): string {
  const attrRegex = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  const clean: string[] = [];
  const seen = new Set<string>();
  let hasXmlns = false;
  let hasViewBox = false;
  let match: RegExpExecArray | null;

  while ((match = attrRegex.exec(rawAttrs)) !== null) {
    const rawKey = match[1].toLowerCase();
    if (rawKey.startsWith('on')) continue;
    const canonical = ALLOWED_ATTRS[rawKey];
    if (!canonical || seen.has(canonical)) continue;
    const val = match[2] !== undefined ? match[2] : match[3] || '';
    if (!isSafeAttrValue(canonical, val)) continue;
    seen.add(canonical);
    if (canonical === 'xmlns') hasXmlns = true;
    if (canonical === 'viewBox') hasViewBox = true;
    clean.push(`${canonical}="${escapeAttrValue(val.trim())}"`);
  }

  if (isRootSvg) {
    if (!hasXmlns) clean.unshift('xmlns="http://www.w3.org/2000/svg"');
    if (!hasViewBox) clean.push('viewBox="0 0 800 800"');
    // Remove fixed width/height overrides so canvas scales cleanly via viewBox
    return clean.filter((pair) => !pair.startsWith('width=') && !pair.startsWith('height=')).join(' ');
  }

  return clean.join(' ');
}

/**
 * Strictly sanitizes AI-generated SVG markup into pure vector geometry suitable
 * for rendering via <img> onto HTML5 Canvas (never injected into DOM HTML).
 */
export function sanitizeOpuscarSvg(rawInput: string): string | null {
  if (!rawInput || typeof rawInput !== 'string') return null;

  // Strip markdown code fences if present
  let work = rawInput
    .replace(/```(?:svg|xml|html)?/gi, '')
    .replace(/```/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '')
    .replace(/<!(?:DOCTYPE|ENTITY)[^>]*>/gi, '')
    .trim();

  const startIdx = work.search(/<svg\b/i);
  const endIdx = work.toLowerCase().lastIndexOf('</svg>');
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) return null;

  work = work.slice(startIdx, endIdx + 6);
  if (work.length > MAX_SVG_LENGTH) return null;

  // Remove disallowed container elements including their contents
  for (const tag of DROP_WITH_CONTENT) {
    const pairRe = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, 'gi');
    work = work.replace(pairRe, '');
    const selfRe = new RegExp(`<${tag}\\b[^>]*\\/?>`, 'gi');
    work = work.replace(selfRe, '');
  }

  const out: string[] = [];
  const openStack: string[] = [];
  const tokenRe = /<\/?([a-zA-Z][a-zA-Z0-9:-]*)([^>]*)>|([^<]+)/g;
  let primitiveCount = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRe.exec(work)) !== null) {
    if (match[3] !== undefined) {
      // Only keep text nodes inside <text> or <tspan>
      const top = openStack[openStack.length - 1];
      if (top === 'text' || top === 'tspan') {
        const escaped = match[3]
          .replace(/&(?!amp;|lt;|gt;|quot;|apos;)/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        out.push(escaped);
      }
      continue;
    }

    const full = match[0];
    const isClosing = full.startsWith('</');
    const rawTag = match[1].toLowerCase();
    const canonical = ALLOWED_TAGS[rawTag];
    if (!canonical) continue;

    if (isClosing) {
      const idx = openStack.lastIndexOf(canonical);
      if (idx !== -1) {
        while (openStack.length > idx) {
          const popped = openStack.pop();
          if (popped) out.push(`</${popped}>`);
        }
      }
      continue;
    }

    const rawAttrPart = match[2] || '';
    const isSelfClosing = /\/\s*$/.test(rawAttrPart);
    const cleanedAttrPart = isSelfClosing ? rawAttrPart.replace(/\/\s*$/, '') : rawAttrPart;
    const isRoot = canonical === 'svg' && openStack.length === 0;
    if (canonical === 'svg' && openStack.length > 0) continue; // disallow nested <svg>

    const attrs = sanitizeAttributes(cleanedAttrPart, isRoot);
    if (
      canonical === 'path' ||
      canonical === 'circle' ||
      canonical === 'ellipse' ||
      canonical === 'rect' ||
      canonical === 'polygon' ||
      canonical === 'polyline' ||
      canonical === 'line'
    ) {
      primitiveCount += 1;
    }

    if (isSelfClosing) {
      out.push(attrs ? `<${canonical} ${attrs}/>` : `<${canonical}/>`);
    } else {
      openStack.push(canonical);
      out.push(attrs ? `<${canonical} ${attrs}>` : `<${canonical}>`);
    }
  }

  while (openStack.length > 0) {
    const popped = openStack.pop();
    if (popped) out.push(`</${popped}>`);
  }

  const sanitized = out.join('');
  if (primitiveCount < 2 || !sanitized.startsWith('<svg') || !sanitized.endsWith('</svg>')) {
    return null;
  }
  return sanitized;
}

export function svgMarkupToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
