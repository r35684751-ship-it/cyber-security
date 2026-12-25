export interface SeedSafetyTip {
  slug: string;
  category: string;
  title: string;
  summary: string;
  content: string;
  checklist: string[];
  severity: string;
  published: boolean;
}

export const DEFAULT_SAFETY_TIPS: SeedSafetyTip[] = [
  {
    slug: 'phishing-defense',
    category: 'Phishing',
    title: 'Recognizing Lookalike Domains and Urgent Traps',
    summary: 'How attackers disguise fake banking, courier, and KYC pages behind subtle domain misspellings.',
    content:
      'Phishing messages create artificial urgency—claiming your bank account, electricity connection, or parcel will be suspended within hours. Attackers register domains that mimic genuine brands using extra hyphens, unusual extensions like .xyz or .top, or lookalike letters (for example, swapping "o" with "0" or "rn" with "m"). Always navigate directly to the official app or manually type the known website address instead of clicking embedded links.',
    checklist: [
      'Inspect the root domain right before the first single slash, not just the subdomain prefix.',
      'Never enter net-banking credentials, UPI PINs, or card CVVs from a link sent via SMS or WhatsApp.',
      'Remember that banks never send links asking you to complete KYC or avoid immediate account blocking.',
      'Verify suspicious alerts by calling the official number printed on the back of your bank card.',
    ],
    severity: 'Critical',
    published: true,
  },
  {
    slug: 'upi-scams-prevention',
    category: 'UPI Scams',
    title: 'Never Enter Your UPI PIN to Receive Money',
    summary: 'Understanding collect request traps, fake QR codes, and doctored payment screenshots.',
    content:
      'The single most effective defense against UPI fraud is remembering one absolute rule: your UPI PIN is only required to debit money from your account—never to receive a refund, cashback, prize, or buyer payment. Scammers frequently send "Collect Requests" disguised as refunds or ask sellers to scan a QR code to "accept" money.',
    checklist: [
      'Decline any unexpected UPI Collect Request immediately, even if the caller claims to be from customer care.',
      'Never scan a QR code sent over chat when someone says they are paying you.',
      'Always confirm incoming payments directly inside your own UPI app balance or bank passbook, never by trusting screenshots.',
      'Use separate UPI apps or strict transaction limits for frequent merchant payments.',
    ],
    severity: 'Critical',
    published: true,
  },
  {
    slug: 'identity-theft-protection',
    category: 'Identity Theft',
    title: 'Safeguarding Aadhaar, PAN, and Personal Documents',
    summary: 'Reduce exposure of government IDs and prevent unauthorized SIM swaps or loan fraud.',
    content:
      'Exposed identity documents allow fraudsters to open fraudulent accounts, apply for instant micro-loans, or impersonate you during social engineering calls. Share documents only when legally necessary and always add a clear purpose watermark stating why, to whom, and on what date the copy was provided.',
    checklist: [
      'Use Masked Aadhaar when sharing identity proof with hotels, private vendors, or non-essential services.',
      'Check your credit report regularly to spot unfamiliar loan inquiries or credit cards.',
      'Lock your Aadhaar biometrics through the official UIDAI app when not actively needed.',
      'Shred physical courier labels, bank statements, and utility bills before discarding them.',
    ],
    severity: 'High',
    published: true,
  },
  {
    slug: 'social-media-hacking',
    category: 'Social Media Hacking',
    title: 'Securing Instagram, WhatsApp, and Email Accounts',
    summary: 'Stop account takeovers, "vote for my cousin" DMs, and impersonation scams targeting friends.',
    content:
      'Attackers commonly hijack a friend’s account first, then message contacts asking for urgent money, a verification code, or a vote in an online contest. Sharing that 6-digit SMS code hands control of your WhatsApp or Instagram directly to the attacker, locking you out.',
    checklist: [
      'Enable Two-Step Verification PIN inside WhatsApp Settings -> Account.',
      'Never forward or read aloud a 6-digit verification code, even if a close friend asks on chat.',
      'Review active login sessions regularly on Instagram, Google, and Facebook and remove unknown devices.',
      'Call the friend directly using their regular phone number before sending money requested over social media.',
    ],
    severity: 'High',
    published: true,
  },
  {
    slug: 'online-shopping-fraud',
    category: 'Online Shopping Fraud',
    title: 'Spotting Fake Discount Stores and Classified Scams',
    summary: 'Verify unknown e-commerce sites and avoid upfront "delivery fee" traps on marketplace listings.',
    content:
      'Fraudulent social media advertisements clone legitimate electronics, clothing, and appliance brands with unrealistic 80–90% discounts. Once you pay via direct UPI transfer, either nothing arrives or a counterfeit item is shipped with no return policy.',
    checklist: [
      'Search the store name along with "review" or "scam" before paying on an unfamiliar website.',
      'Check for genuine business contact details, physical address, and verified GST/return terms.',
      'Avoid prepaying via direct bank transfer or UPI to personal names when buying from strangers on classifieds.',
      'Prefer Cash on Delivery or regulated payment gateways with dispute protection for first-time purchases.',
    ],
    severity: 'Essential',
    published: true,
  },
  {
    slug: 'fake-job-scams',
    category: 'Fake Job Scams',
    title: 'Avoiding Work-From-Home Task and Registration Fees',
    summary: 'Recognize Telegram task scams, paid review traps, and counterfeit corporate offer letters.',
    content:
      'Job scammers lure victims with promises of high daily income for simple tasks like liking videos, rating hotels, or processing orders. After paying a small initial payout to build trust, they demand escalating "prepaid deposit" or "VIP task" transfers that vanish completely.',
    checklist: [
      'No legitimate employer asks candidates to deposit money, pay for equipment upfront, or recharge a wallet to work.',
      'Verify interview emails come from the company’s exact official domain, not free webmail accounts.',
      'Cross-check recruiter profiles and confirm openings directly on the organization’s official careers page.',
      'Leave Telegram or WhatsApp groups promising guaranteed daily returns for simple online ratings.',
    ],
    severity: 'High',
    published: true,
  },
  {
    slug: 'password-security',
    category: 'Password Security',
    title: 'Building Unique, Breach-Resistant Passwords',
    summary: 'Why password reuse turns a single website breach into a full digital identity compromise.',
    content:
      'Automated credential-stuffing attacks test email and password combinations leaked from minor sites against banking, shopping, and email accounts. Using a unique, long passphrase for every service isolates breaches and drastically reduces takeover risk.',
    checklist: [
      'Use passphrases of at least 14 characters combining unrelated words, numbers, and symbols.',
      'Never reuse your primary email password anywhere else—email controls password resets for all other accounts.',
      'Store unique credentials in a reputable password manager instead of plain notes or spreadsheets.',
      'Change passwords immediately if a service announces a security breach or unusual sign-in alert.',
    ],
    severity: 'Essential',
    published: true,
  },
  {
    slug: 'two-factor-authentication',
    category: 'Two-Factor Authentication',
    title: 'Adding a Second Layer Beyond Passwords',
    summary: 'Compare authenticator apps, passkeys, and SMS OTPs to protect critical accounts.',
    content:
      'Two-factor authentication (2FA) requires a second verification factor—such as a time-based authenticator app code or hardware passkey—even if your password is stolen. Authenticator apps and passkeys are more resilient than SMS OTPs against SIM-swap attacks.',
    checklist: [
      'Turn on 2FA first for your primary email, banking, UPI, and cloud storage accounts.',
      'Prefer authenticator apps (TOTP) or device passkeys over SMS codes wherever supported.',
      'Save backup recovery codes offline in a secure physical location.',
      'Approve login prompts only when you personally initiated the sign-in seconds earlier.',
    ],
    severity: 'Essential',
    published: true,
  },
];
