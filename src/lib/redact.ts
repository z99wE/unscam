/**
 * PII redaction.
 *
 * The edge engine always sees the raw text — it never leaves the runtime. Only
 * the *redacted* text is allowed to reach the external AI provider, and the
 * browser never uploads anything except the original submission.
 */

export interface RedactionCounts {
  cards: number;
  governmentIds: number;
  emails: number;
  phones: number;
  bankAccounts: number;
  wallets: number;
  urlCredentials: number;
}

export interface RedactionResult {
  text: string;
  counts: RedactionCounts;
  total: number;
}

function luhnValid(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let value = digits.charCodeAt(i) - 48;
    if (value < 0 || value > 9) return false;
    if (double) {
      value *= 2;
      if (value > 9) value -= 9;
    }
    sum += value;
    double = !double;
  }
  return sum % 10 === 0;
}

export function redactSensitive(input: string): RedactionResult {
  const counts: RedactionCounts = {
    cards: 0,
    governmentIds: 0,
    emails: 0,
    phones: 0,
    bankAccounts: 0,
    wallets: 0,
    urlCredentials: 0,
  };

  let text = input;

  // 1. URL userinfo (`https://user:pass@host`) — redact before the email pass.
  text = text.replace(/(\/\/)[^/\s@:]+:[^/\s@]+@/g, (_match, prefix: string) => {
    counts.urlCredentials += 1;
    return `${prefix}[REDACTED_LOGIN]@`;
  });

  // 2. Payment cards — only redact when the digits pass the Luhn checksum, so
  //    order numbers and tracking codes survive.
  text = text.replace(/\b(?:\d[ -]?){13,19}\b/g, (match) => {
    const digits = match.replace(/\D/g, '');
    if (digits.length < 13 || digits.length > 19 || !luhnValid(digits)) return match;
    counts.cards += 1;
    return '[REDACTED_CARD]';
  });

  // 3. US SSN / ITIN and UK NI numbers.
  text = text.replace(/\b\d{3}-\d{2}-\d{4}\b/g, () => {
    counts.governmentIds += 1;
    return '[REDACTED_ID]';
  });
  text = text.replace(/\b[A-CEGHJ-PR-TW-Z]{2}\s?\d{2}\s?\d{2}\s?\d{2}\s?[A-D]\b/gi, () => {
    counts.governmentIds += 1;
    return '[REDACTED_ID]';
  });

  // 4. Email addresses.
  text = text.replace(/\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/g, () => {
    counts.emails += 1;
    return '[REDACTED_EMAIL]';
  });

  // 5. Phone numbers (NANP and E.164).
  text = text.replace(/(?:\+\d{1,3}[ .-]?)?(?:\(\d{3}\)[ .-]?|\b\d{3}[ .-])\d{3}[ .-]\d{4}\b/g, () => {
    counts.phones += 1;
    return '[REDACTED_PHONE]';
  });

  // 6. IBAN-style bank accounts.
  text = text.replace(/\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/g, (match) => {
    if (!/^[A-Z]{2}\d{2}/.test(match)) return match;
    counts.bankAccounts += 1;
    return '[REDACTED_IBAN]';
  });

  // 7. Crypto wallet addresses.
  text = text.replace(/\b(?:bc1[a-z0-9]{25,62}|[13][a-km-zA-HJ-NP-Z1-9]{25,34}|0x[a-fA-F0-9]{40})\b/g, () => {
    counts.wallets += 1;
    return '[REDACTED_WALLET]';
  });

  const total =
    counts.cards +
    counts.governmentIds +
    counts.emails +
    counts.phones +
    counts.bankAccounts +
    counts.wallets +
    counts.urlCredentials;

  return { text, counts, total };
}

/** Short human summary such as `2 cards, 1 email` for the UI. */
export function describeRedactions(counts: RedactionCounts): string {
  const parts: string[] = [];
  if (counts.cards > 0) parts.push(`${counts.cards} card${counts.cards === 1 ? '' : 's'}`);
  if (counts.governmentIds > 0) parts.push(`${counts.governmentIds} government ID${counts.governmentIds === 1 ? '' : 's'}`);
  if (counts.emails > 0) parts.push(`${counts.emails} email${counts.emails === 1 ? '' : 's'}`);
  if (counts.phones > 0) parts.push(`${counts.phones} phone number${counts.phones === 1 ? '' : 's'}`);
  if (counts.bankAccounts > 0) parts.push(`${counts.bankAccounts} account number${counts.bankAccounts === 1 ? '' : 's'}`);
  if (counts.wallets > 0) parts.push(`${counts.wallets} wallet address${counts.wallets === 1 ? '' : 'es'}`);
  if (counts.urlCredentials > 0) parts.push(`${counts.urlCredentials} embedded login`);
  return parts.join(', ');
}
