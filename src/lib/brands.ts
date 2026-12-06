import {
  editDistance,
  hostMatches,
  mainLabel,
  normalizeHost,
  registrableDomain,
  skeletonize,
} from './domain';
import type { ImpersonationKind } from '../types/scam';

export interface ProtectedBrand {
  /** Display name used in the UI and explanations. */
  name: string;
  /** Domains the brand actually owns (including common regional variants). */
  domains: string[];
  /** Extra strings the brand is known by, used for lookalike matching. */
  aliases?: string[];
}

/**
 * A deliberately small, high-value registry. Every entry is a brand that
 * phishing kits imitate constantly; adding long-tail brands mostly adds
 * false positives without catching more real attacks.
 */
export const PROTECTED_BRANDS: ProtectedBrand[] = [
  { name: 'PayPal', domains: ['paypal.com', 'paypal.me', 'paypalobjects.com'] },
  { name: 'Apple', domains: ['apple.com', 'icloud.com', 'apple-cloudkit.com'], aliases: ['icloud', 'appleid'] },
  { name: 'Microsoft', domains: ['microsoft.com', 'live.com', 'outlook.com', 'office.com', 'microsoftonline.com', 'windows.net', 'azure.com'], aliases: ['office365', 'onedrive', 'outlook'] },
  { name: 'Google', domains: ['google.com', 'gmail.com', 'googleapis.com', 'googleusercontent.com', 'gstatic.com', 'youtube.com'], aliases: ['gmail', 'youtube'] },
  { name: 'Amazon', domains: ['amazon.com', 'amazon.co.uk', 'amazon.de', 'amazonaws.com', 'media-amazon.com'], aliases: ['aws'] },
  { name: 'Chase', domains: ['chase.com', 'jpmorgan.com', 'chasecdn.com'] },
  { name: 'Bank of America', domains: ['bankofamerica.com', 'bofa.com'], aliases: ['bofa'] },
  { name: 'Wells Fargo', domains: ['wellsfargo.com', 'wf.com'], aliases: ['wellsfargo'] },
  { name: 'Citibank', domains: ['citibank.com', 'citi.com'], aliases: ['citi'] },
  { name: 'Coinbase', domains: ['coinbase.com', 'coinbase.pro', 'cbhq.net'] },
  { name: 'Binance', domains: ['binance.com', 'binance.us', 'bnbstatic.com'] },
  { name: 'MetaMask', domains: ['metamask.io'], aliases: ['metamask'] },
  { name: 'Netflix', domains: ['netflix.com', 'nflxext.com', 'nflximg.net'] },
  { name: 'USPS', domains: ['usps.com', 'usps.gov'], aliases: ['usps'] },
  { name: 'UPS', domains: ['ups.com'], aliases: ['ups'] },
  { name: 'FedEx', domains: ['fedex.com'], aliases: ['fedex'] },
  { name: 'DHL', domains: ['dhl.com', 'dhl.de'], aliases: ['dhl'] },
  { name: 'IRS', domains: ['irs.gov'], aliases: ['irs'] },
  { name: 'Social Security Administration', domains: ['ssa.gov'], aliases: ['ssa'] },
  { name: 'Medicare', domains: ['medicare.gov', 'cms.gov'], aliases: ['medicare'] },
  { name: 'Stripe', domains: ['stripe.com', 'stripe.network'] },
  { name: 'Venmo', domains: ['venmo.com'] },
  { name: 'Zelle', domains: ['zellepay.com'], aliases: ['zelle'] },
  { name: 'Cash App', domains: ['cash.app', 'squareup.com'], aliases: ['cashapp'] },
  { name: 'WhatsApp', domains: ['whatsapp.com', 'wa.me'], aliases: ['whatsapp'] },
  { name: 'Telegram', domains: ['telegram.org', 't.me'], aliases: ['telegram'] },
  { name: 'LinkedIn', domains: ['linkedin.com', 'licdn.com'] },
  { name: 'DocuSign', domains: ['docusign.com', 'docusign.net'], aliases: ['docusign'] },
];

/**
 * Registrable domains that are legitimate infrastructure even though their
 * label is one edit away from a protected brand (`amazonaws.com` vs `amazon`).
 */
const TRUSTED_INFRASTRUCTURE = new Set([
  'amazonaws.com', 'cloudfront.net', 'elasticbeanstalk.com',
  'googleapis.com', 'googleusercontent.com', 'gstatic.com', 'googlevideo.com',
  'microsoftonline.com', 'windows.net', 'azure.com', 'azurewebsites.net',
  'office.net', 'sharepoint.com', 'live.com',
  'icloud-content.com', 'mzstatic.com',
  'paypalobjects.com', 'stripe.network', 'fbcdn.net', 'akamaihd.net',
]);

/** Words that turn "brand name in a domain" into "brand name in a lure". */
const LURE_WORDS = [
  'login', 'log-in', 'signin', 'sign-in', 'secure', 'security', 'verify',
  'verification', 'account', 'update', 'confirm', 'billing', 'payment',
  'invoice', 'support', 'helpdesk', 'service', 'alert', 'recovery', 'unlock',
  'suspended', 'wallet', 'claim', 'reward', 'gift', 'refund', 'auth',
  'portal', 'customer', 'center', 'online', 'official', 'access',
  'delivery', 'redelivery', 'track', 'tracking', 'parcel', 'shipment',
  'courier', 'dispatch', 'order',
];

export interface ImpersonationMatch {
  brand: string;
  kind: ImpersonationKind;
  /** Human-readable evidence, e.g. `paypa1-login.com`. */
  detail: string;
}

function brandSlugs(brand: ProtectedBrand): string[] {
  const base = brand.name.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const aliases = (brand.aliases ?? []).map((a) => a.toLowerCase().replace(/[^a-z0-9]+/g, ''));
  return Array.from(new Set([base, ...aliases])).filter((slug) => slug.length >= 3);
}

function maxDistanceFor(slug: string): number {
  if (slug.length >= 12) return 2;
  if (slug.length >= 7) return 1;
  return 0;
}

function containsLureWord(label: string): boolean {
  return LURE_WORDS.some((word) => label.includes(word));
}

function isOwnedDomain(host: string, brand: ProtectedBrand): boolean {
  return brand.domains.some((domain) => hostMatches(host, domain));
}

/**
 * Decide whether a hostname is impersonating a protected brand.
 * Order matters: owned domains always win, and the checks run from the most
 * certain signal (exact confusable match) to the least (brand name + lure word).
 */
export function detectImpersonation(rawHost: string): ImpersonationMatch | undefined {
  const host = normalizeHost(rawHost);
  if (!host) return undefined;

  const registrable = registrableDomain(host);
  if (TRUSTED_INFRASTRUCTURE.has(registrable)) return undefined;

  const label = mainLabel(host);
  const labelSkeleton = skeletonize(label);

  for (const brand of PROTECTED_BRANDS) {
    if (isOwnedDomain(host, brand)) continue;

    for (const slug of brandSlugs(brand)) {
      // 1. Exact confusable match: `pаypal.com`, `paypa1.com`, `xn--pple-43d.com`.
      if (labelSkeleton === slug) {
        return { brand: brand.name, kind: 'homoglyph', detail: registrable };
      }

      // 2. Classic typo: one or two characters away from the brand.
      const ceiling = maxDistanceFor(slug);
      if (ceiling > 0) {
        const distance = editDistance(labelSkeleton, slug, ceiling);
        if (distance > 0 && distance <= ceiling) {
          return { brand: brand.name, kind: 'typosquat', detail: registrable };
        }
      }

      // 3. The brand sits in a subdomain of a domain it does not own:
      //    `paypal.com.account-verify.xyz`.
      if (host !== registrable) {
        const subdomainLabels = host.slice(0, host.length - registrable.length).split('.');
        for (const sub of subdomainLabels) {
          if (sub && skeletonize(sub) === slug) {
            return { brand: brand.name, kind: 'brand-in-subdomain', detail: host };
          }
        }
      }

      // 4. Brand name plus a lure token: `paypal-secure-verify.xyz`.
      if (label.includes(slug) && containsLureWord(label)) {
        return { brand: brand.name, kind: 'brand-with-lure', detail: registrable };
      }
    }
  }

  return undefined;
}

export function brandCount(): number {
  return PROTECTED_BRANDS.length;
}
