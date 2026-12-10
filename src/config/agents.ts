/**
 * Shopping-agent configuration.
 *
 * 👉 REPLACE THE PLACEHOLDER REFERRAL CODES BELOW WITH YOUR OWN.
 *    Every "Buy on …" button and the Link Converter use these.
 */
export type AgentId = 'kakobuy' | 'allchinabuy' | 'superbuy' | 'oopbuy' | 'cssbuy' | 'cnfans';

export interface Agent {
  id: AgentId;
  name: string;
  /** Brand colour used for the agent pill and primary CTA. */
  color: string;
  /** Your affiliate / referral code. */
  referralCode: string;
}

export const AGENTS: Record<AgentId, Agent> = {
  kakobuy: { id: 'kakobuy', name: 'Kakobuy', color: '#E11D48', referralCode: 'YOUR_KAKO_CODE' },
  allchinabuy: { id: 'allchinabuy', name: 'AllChinaBuy', color: '#2563EB', referralCode: 'YOUR_ACB_CODE' },
  superbuy: { id: 'superbuy', name: 'Superbuy', color: '#0284C7', referralCode: 'YOUR_SUPERBUY_CODE' },
  oopbuy: { id: 'oopbuy', name: 'OopBuy', color: '#EA580C', referralCode: 'YOUR_OOPBUY_CODE' },
  cssbuy: { id: 'cssbuy', name: 'CSSBuy', color: '#4F46E5', referralCode: 'YOUR_CSSBUY_CODE' },
  cnfans: { id: 'cnfans', name: 'CNFans', color: '#DC2626', referralCode: 'YOUR_CNFANS_CODE' },
};

export const AGENT_ORDER: AgentId[] = ['kakobuy', 'allchinabuy', 'superbuy', 'oopbuy', 'cssbuy', 'cnfans'];
export const DEFAULT_AGENT: AgentId = 'kakobuy';
export const AGENT_STORAGE_KEY = 'ma:agent';

export function isAgentId(v: unknown): v is AgentId {
  return typeof v === 'string' && v in AGENTS;
}

/* ------------------------------------------------------------------ */
/* Source link parsing                                                 */
/* ------------------------------------------------------------------ */

export type Platform = 'taobao' | 'weidian' | '1688';

export interface SourceLink {
  platform: Platform;
  id: string;
}

const CANONICAL: Record<Platform, (id: string) => string> = {
  taobao: (id) => `https://item.taobao.com/item.htm?id=${id}`,
  weidian: (id) => `https://weidian.com/item.html?itemID=${id}`,
  '1688': (id) => `https://detail.1688.com/offer/${id}.html`,
};

export function canonicalSourceUrl(src: SourceLink): string {
  return CANONICAL[src.platform](src.id);
}

function safeUrl(raw: string): URL | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    return new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }
}

function normalisePlatform(v: string | null): Platform | null {
  if (!v) return null;
  const s = v.toLowerCase();
  if (s.includes('weidian') || s === 'wd' || s === 'micro') return 'weidian';
  if (s.includes('1688') || s === 'ali_1688') return '1688';
  if (s.includes('taobao') || s.includes('tmall') || s === 'tb') return 'taobao';
  return null;
}

/**
 * Extracts the underlying marketplace item from a raw Taobao / Weidian / 1688 link
 * OR from an existing agent link (Kakobuy, ACB, Superbuy, OopBuy, CSSBuy, CNFans…).
 */
export function parseSourceLink(raw: string, depth = 0): SourceLink | null {
  const url = safeUrl(raw);
  if (!url || depth > 3) return null;
  const host = url.hostname.toLowerCase();
  const p = url.searchParams;

  // Raw marketplaces
  if (host.includes('weidian.com')) {
    const id = p.get('itemID') ?? p.get('itemId') ?? p.get('id');
    return id ? { platform: 'weidian', id } : null;
  }
  if (host.includes('taobao.com') || host.includes('tmall.com')) {
    const id = p.get('id');
    return id ? { platform: 'taobao', id } : null;
  }
  if (host.includes('1688.com')) {
    const m = url.pathname.match(/offer\/(\d+)/);
    return m ? { platform: '1688', id: m[1] } : null;
  }

  // Agent links that wrap the original URL in a query param
  const nested = p.get('url') ?? p.get('productUrl') ?? p.get('link');
  if (nested) {
    const inner = parseSourceLink(decodeURIComponent(nested), depth + 1);
    if (inner) return inner;
  }

  // Agent links with shop_type / platform + id
  const platform = normalisePlatform(p.get('shop_type') ?? p.get('platform') ?? p.get('channel'));
  const id = p.get('id') ?? p.get('itemId') ?? p.get('goodsId');
  if (platform && id) return { platform, id };

  // CSSBuy-style paths: /item-micro-123.html (weidian), /item-1688-123.html, /item-123.html (taobao)
  const css = url.pathname.match(/item-(micro-|1688-)?(\d+)/);
  if (css) {
    const plat: Platform = css[1] === 'micro-' ? 'weidian' : css[1] === '1688-' ? '1688' : 'taobao';
    return { platform: plat, id: css[2] };
  }

  // OopBuy-style paths: /product/weidian/123
  const path = url.pathname.match(/\/(taobao|weidian|1688|tmall)\/(\d+)/i);
  if (path) {
    const plat = normalisePlatform(path[1]);
    if (plat) return { platform: plat, id: path[2] };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Agent link builders                                                 */
/* ------------------------------------------------------------------ */

const enc = encodeURIComponent;

/**
 * Agent URL formats as of late 2026. If an agent changes its URL scheme,
 * this is the only place you need to edit.
 */
const BUILDERS: Record<AgentId, (src: SourceLink, code: string) => string> = {
  kakobuy: (src, code) =>
    `https://www.kakobuy.com/item/details?url=${enc(canonicalSourceUrl(src))}&affcode=${enc(code)}`,
  allchinabuy: (src, code) =>
    `https://www.allchinabuy.com/en/page/buy/?nTag=Home-search&from=search-input&_search=url&url=${enc(
      canonicalSourceUrl(src),
    )}&partnercode=${enc(code)}`,
  superbuy: (src, code) =>
    `https://www.superbuy.com/en/page/buy/?nTag=Home-search&from=search-input&_search=url&url=${enc(
      canonicalSourceUrl(src),
    )}&partnercode=${enc(code)}`,
  oopbuy: (src, code) =>
    `https://www.oopbuy.com/product/${src.platform === '1688' ? '1688' : src.platform}/${src.id}?inviteCode=${enc(code)}`,
  cssbuy: (src, code) => {
    const prefix = src.platform === 'weidian' ? 'micro-' : src.platform === '1688' ? '1688-' : '';
    return `https://www.cssbuy.com/item-${prefix}${src.id}.html?promotionCode=${enc(code)}`;
  },
  cnfans: (src, code) =>
    `https://cnfans.com/product/?shop_type=${src.platform === '1688' ? 'ali_1688' : src.platform}&id=${src.id}&ref=${enc(
      code,
    )}`,
};

/**
 * Rewrites any raw marketplace or agent link into an affiliate link for `agentId`.
 * Falls back to the original URL if the link can't be parsed.
 */
export function buildAgentUrl(rawUrl: string, agentId: AgentId): string {
  const src = parseSourceLink(rawUrl);
  if (!src) return rawUrl;
  const agent = AGENTS[agentId];
  return BUILDERS[agentId](src, agent.referralCode);
}
