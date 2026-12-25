const SUSPICIOUS_TLDS = new Set([
  'xyz',
  'top',
  'click',
  'link',
  'buzz',
  'tk',
  'ml',
  'ga',
  'cf',
  'gq',
  'zip',
  'mov',
  'rest',
  'icu',
  'shop',
  'info',
  'work',
  'club',
  'support',
  'sbs',
  'cfd',
  'monster',
]);

const SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'cutt.ly',
  'rb.gy',
  'shorturl.at',
  'rebrand.ly',
  'tiny.cc',
]);

const SENSITIVE_BRANDS = [
  'sbi',
  'onlinesbi',
  'hdfcbank',
  'hdfc',
  'icicibank',
  'icici',
  'axisbank',
  'kotak',
  'pnb',
  'canara',
  'paytm',
  'phonepe',
  'gpay',
  'googlepay',
  'bhim',
  'npci',
  'uidai',
  'aadhaar',
  'incometax',
  'epfindia',
  'irctc',
  'indiamart',
  'flipkart',
  'amazon',
  'whatsapp',
  'instagram',
  'facebook',
  'paypal',
  'netflix',
];

const URGENT_KEYWORDS = [
  'kyc',
  'verify',
  'update-account',
  'suspended',
  'blocked',
  'refund',
  'cashback',
  'claim',
  'lottery',
  'prize',
  'otp',
  'pin',
  'login',
  'signin',
  'wallet',
  'unlock',
  'urgent',
  'bonus',
  'reward',
  'pan-link',
  'electricity',
];

const OFFICIAL_SAFE_DOMAINS = new Set([
  'cybercrime.gov.in',
  'uidai.gov.in',
  'incometax.gov.in',
  'onlinesbi.sbi',
  'hdfcbank.com',
  'icicibank.com',
  'axisbank.com',
  'npci.org.in',
  'rbi.org.in',
  'cert-in.org.in',
  'paytm.com',
  'phonepe.com',
  'amazon.in',
  'flipkart.com',
  'irctc.co.in',
  'google.com',
]);

export interface UrlHeuristicResult {
  normalizedUrl: string;
  domain: string;
  protocol: string;
  score: number;
  riskLevel: 'Low' | 'Medium' | 'High';
  indicators: string[];
  safeBrowsingVerdict: string;
}

function isIpLiteral(hostname: string): boolean {
  const ipv4Regex = /^(?:\d{1,3}\.){3}\d{1,3}$/;
  if (ipv4Regex.test(hostname)) return true;
  if (hostname.startsWith('[') && hostname.endsWith(']')) return true;
  return false;
}

export function validateAndNormalizeUrl(rawInput: string): {
  ok: true;
  parsed: URL;
} | {
  ok: false;
  error: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'Please enter a URL to inspect.' };
  }
  if (trimmed.length > 2048) {
    return { ok: false, error: 'URL is too long (maximum 2,048 characters).' };
  }

  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: 'Invalid URL format. Please enter a valid web address (e.g., https://example.com).' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only HTTP and HTTPS web addresses can be analyzed.' };
  }

  if (!parsed.hostname || !parsed.hostname.includes('.') && !isIpLiteral(parsed.hostname)) {
    return { ok: false, error: 'Please provide a complete domain name (for example, example.com).' };
  }

  return { ok: true, parsed };
}

export function inspectUrlPatterns(parsed: URL): Omit<UrlHeuristicResult, 'safeBrowsingVerdict'> {
  const hostname = parsed.hostname.toLowerCase();
  const fullLower = parsed.toString().toLowerCase();
  const indicators: string[] = [];
  let score = 10;

  if (parsed.protocol === 'http:') {
    score += 20;
    indicators.push('Uses unencrypted HTTP instead of HTTPS.');
  }

  if (parsed.username || parsed.password || parsed.toString().includes('@')) {
    score += 32;
    indicators.push('Contains "@" or embedded credentials often used to disguise the true destination host.');
  }

  if (isIpLiteral(hostname)) {
    score += 35;
    indicators.push('Uses a raw IP address instead of a registered domain name.');
  }

  if (hostname.includes('xn--')) {
    score += 30;
    indicators.push('Contains punycode encoding (possible homograph lookalike characters).');
  }

  if (SHORTENERS.has(hostname)) {
    score += 25;
    indicators.push('Uses a URL shortening service that conceals the final destination website.');
  }

  const parts = hostname.split('.');
  const tld = parts[parts.length - 1] || '';
  if (SUSPICIOUS_TLDS.has(tld)) {
    score += 22;
    indicators.push(`Uses top-level domain ".${tld}", frequently abused in disposable scam campaigns.`);
  }

  if (parts.length >= 4 && !isIpLiteral(hostname)) {
    score += 18;
    indicators.push(`Uses ${parts.length - 2} nested subdomains, a common technique to push the real domain out of view.`);
  }

  const hyphenCount = (hostname.match(/-/g) || []).length;
  if (hyphenCount >= 2) {
    score += 16;
    indicators.push('Hostname contains multiple hyphens, commonly seen in spoofed phishing domains.');
  }

  if (parsed.toString().length > 100) {
    score += 10;
    indicators.push('Unusually long URL string that may obscure malicious parameters or redirects.');
  }

  const isExactOfficial = Array.from(OFFICIAL_SAFE_DOMAINS).some(
    (d) => hostname === d || hostname.endsWith(`.${d}`),
  );

  if (!isExactOfficial) {
    const matchedBrand = SENSITIVE_BRANDS.find((brand) => hostname.includes(brand));
    if (matchedBrand) {
      score += 34;
      indicators.push(
        `References sensitive brand "${matchedBrand}" on an unofficial domain ("${hostname}").`,
      );
    }
  }

  const pathAndQuery = `${parsed.pathname}${parsed.search}`.toLowerCase();
  const matchedKeywords = URGENT_KEYWORDS.filter(
    (kw) => hostname.includes(kw) || pathAndQuery.includes(kw),
  );
  if (matchedKeywords.length > 0 && !isExactOfficial) {
    const add = Math.min(28, matchedKeywords.length * 10);
    score += add;
    indicators.push(
      `Contains high-pressure or account keywords: ${matchedKeywords.slice(0, 4).join(', ')}.`,
    );
  }

  if (/\.(apk|exe|scr|bat|msi|zip)(\?|$)/i.test(pathAndQuery)) {
    score += 36;
    indicators.push('Appears to link directly to an executable or archive download.');
  }

  if (parsed.search.includes('redirect=') || parsed.search.includes('next=http') || fullLower.includes('url=http')) {
    score += 18;
    indicators.push('Contains open-redirect style parameters forwarding to another address.');
  }

  const clamped = Math.min(100, Math.max(0, score));
  const riskLevel: 'Low' | 'Medium' | 'High' =
    clamped >= 60 ? 'High' : clamped >= 30 ? 'Medium' : 'Low';

  return {
    normalizedUrl: parsed.toString(),
    domain: hostname,
    protocol: parsed.protocol,
    score: clamped,
    riskLevel,
    indicators,
  };
}

export async function checkGoogleSafeBrowsing(url: string): Promise<{
  flagged: boolean;
  note: string;
}> {
  const apiKey = process.env['SAFE_BROWSING_API_KEY']?.trim();
  if (!apiKey) {
    return {
      flagged: false,
      note: 'Pattern and AI heuristic review only (live Safe Browsing threat feed key is not configured).',
    };
  }

  try {
    const endpoint = `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(apiKey)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        client: { clientId: 'cyberrakshak', clientVersion: '1.0.0' },
        threatInfo: {
          threatTypes: [
            'MALWARE',
            'SOCIAL_ENGINEERING',
            'UNWANTED_SOFTWARE',
            'POTENTIALLY_HARMFUL_APPLICATION',
          ],
          platformTypes: ['ANY_PLATFORM'],
          threatEntryTypes: ['URL'],
          threatEntries: [{ url }],
        },
      }),
    });
    clearTimeout(timer);

    if (!response.ok) {
      return {
        flagged: false,
        note: 'Threat intelligence feed lookup was temporarily unavailable; completed passive pattern and AI review.',
      };
    }

    const data = (await response.json()) as { matches?: Array<{ threatType?: string }> };
    if (Array.isArray(data.matches) && data.matches.length > 0) {
      const types = Array.from(new Set(data.matches.map((m) => m.threatType || 'THREAT'))).join(', ');
      return {
        flagged: true,
        note: `Flagged by Google Safe Browsing threat intelligence (${types}).`,
      };
    }

    return {
      flagged: false,
      note: 'No active matches in Google Safe Browsing at this time. Newly created scam sites can still evade blacklists.',
    };
  } catch {
    return {
      flagged: false,
      note: 'Threat intelligence lookup timed out; completed passive pattern and AI review.',
    };
  }
}
