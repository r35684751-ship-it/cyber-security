-- ============================================================================
-- CyberRakshak — Complete Supabase PostgreSQL Schema, Triggers, Seed & RLS
-- Project ID: cyybxolkhuryhvzsydfv
-- Run this entire script in: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. TABLES (8 tables)
-- ============================================================================

-- 1.1 profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  phone text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  awareness_score integer not null default 45 check (awareness_score >= 0 and awareness_score <= 100),
  quizzes_completed integer not null default 0 check (quizzes_completed >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 1.2 reports
create table if not exists public.reports (
  id bigserial primary key,
  report_code text not null unique,
  user_id uuid references public.profiles(id) on delete set null,
  full_name text not null,
  email text not null,
  phone text not null,
  crime_category text not null,
  incident_description text not null,
  incident_date text not null,
  financial_loss numeric(12,2),
  status text not null default 'Submitted' check (status in ('Submitted', 'Under Review', 'Escalated', 'Resolved')),
  admin_notes text not null default '',
  evidence_filename text,
  evidence_mime_type text,
  evidence_size integer,
  evidence_data text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 1.3 link_checks
create table if not exists public.link_checks (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  url text not null,
  domain text not null,
  risk_level text not null check (risk_level in ('Low', 'Medium', 'High')),
  risk_score integer not null check (risk_score >= 0 and risk_score <= 100),
  indicators jsonb not null default '[]'::jsonb,
  explanation text not null,
  recommendations jsonb not null default '[]'::jsonb,
  threat_intel_note text not null default '',
  created_at timestamptz not null default now()
);

-- 1.4 message_checks
create table if not exists public.message_checks (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  channel text not null default 'SMS' check (channel in ('SMS', 'WhatsApp', 'Email', 'Other')),
  message_preview text not null,
  scam_type text not null,
  risk_level text not null check (risk_level in ('Low', 'Medium', 'High')),
  risk_score integer not null check (risk_score >= 0 and risk_score <= 100),
  suspicious_phrases jsonb not null default '[]'::jsonb,
  reasons jsonb not null default '[]'::jsonb,
  recommendations jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 1.5 user_activities
create table if not exists public.user_activities (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  action text not null,
  category text not null,
  details text not null,
  created_at timestamptz not null default now()
);

-- 1.6 chat_history
create table if not exists public.chat_history (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

-- 1.7 quiz_results (preserves all previous attempts; never deletes or duplicates rows)
create table if not exists public.quiz_results (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  quiz_name text not null default 'UPI Safety Quiz',
  score integer not null check (score >= 0 and score <= 100),
  correct_answers integer not null check (correct_answers >= 0),
  wrong_answers integer not null default 0 check (wrong_answers >= 0),
  total_questions integer not null check (total_questions > 0),
  score_out_of_10 numeric(4,2) check (score_out_of_10 is null or (score_out_of_10 >= 0 and score_out_of_10 <= 10)),
  answers_snapshot jsonb,
  recalculation_note text not null default '',
  submitted_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Non-destructive upgrade for existing quiz_results tables (updates rows in place, zero duplicates)
alter table public.quiz_results
  add column if not exists wrong_answers integer not null default 0;
alter table public.quiz_results
  add column if not exists score_out_of_10 numeric(4,2);
alter table public.quiz_results
  add column if not exists answers_snapshot jsonb;
alter table public.quiz_results
  add column if not exists recalculation_note text not null default '';
alter table public.quiz_results
  add column if not exists submitted_at timestamptz not null default now();

-- Allow NULL on score_out_of_10 so legacy non-10-question attempts without original answers are never guessed
alter table public.quiz_results
  alter column score_out_of_10 drop not null;
alter table public.quiz_results
  alter column score_out_of_10 drop default;

-- 1) Recalculate rows that have original 10-question saved answers in answers_snapshot (+1 correct, 0 wrong)
update public.quiz_results q
set
  correct_answers = s.recalc_correct,
  wrong_answers = greatest(10 - s.recalc_correct, 0),
  score_out_of_10 = s.recalc_correct,
  score = s.recalc_correct,
  recalculation_note = '',
  submitted_at = coalesce(q.submitted_at, q.created_at)
from (
  select
    r.id,
    count(*) filter (
      where coalesce((elem ->> 'isCorrect')::boolean, (elem ->> 'selectedIndex') = (elem ->> 'correctIndex'))
    )::int as recalc_correct
  from public.quiz_results r,
    jsonb_array_elements(r.answers_snapshot) as elem
  where jsonb_typeof(r.answers_snapshot) = 'array'
    and jsonb_array_length(r.answers_snapshot) = 10
  group by r.id
) s
where q.id = s.id;

-- 2) Update existing 10-question attempts (exact +1 correct, 0 wrong, no negative marking)
update public.quiz_results
set
  wrong_answers = greatest(10 - correct_answers, 0),
  score_out_of_10 = least(10, greatest(0, correct_answers)),
  score = least(10, greatest(0, correct_answers)),
  recalculation_note = '',
  submitted_at = coalesce(submitted_at, created_at)
where total_questions = 10
  and (answers_snapshot is null or jsonb_typeof(answers_snapshot) <> 'array' or jsonb_array_length(answers_snapshot) <> 10);

-- 3) Do NOT guess scores for legacy non-10-question attempts where original answers were not stored
update public.quiz_results
set
  wrong_answers = greatest(total_questions - correct_answers, 0),
  score = correct_answers,
  score_out_of_10 = null,
  recalculation_note = 'Cannot recalculate to /10: original per-question answers were not stored for this legacy ' || total_questions || '-question attempt.',
  submitted_at = coalesce(submitted_at, created_at)
where total_questions <> 10
  and (answers_snapshot is null or jsonb_typeof(answers_snapshot) <> 'array' or jsonb_array_length(answers_snapshot) <> 10);

-- 1.8 safety_tips
create table if not exists public.safety_tips (
  id bigserial primary key,
  slug text not null unique,
  category text not null,
  title text not null,
  summary text not null,
  content text not null,
  checklist jsonb not null default '[]'::jsonb,
  severity text not null default 'Essential' check (severity in ('Critical', 'High', 'Essential')),
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Helpful indexes for filtering and dashboards
create index if not exists idx_reports_user_id on public.reports(user_id);
create index if not exists idx_reports_status on public.reports(status);
create index if not exists idx_reports_category on public.reports(crime_category);
create index if not exists idx_link_checks_user_id on public.link_checks(user_id);
create index if not exists idx_message_checks_user_id on public.message_checks(user_id);
create index if not exists idx_user_activities_user_id on public.user_activities(user_id);
create index if not exists idx_chat_history_user_id on public.chat_history(user_id);
create index if not exists idx_quiz_results_user_id on public.quiz_results(user_id);

-- ============================================================================
-- 2. HELPER FUNCTIONS & TRIGGERS
-- ============================================================================

-- Admin role check helper (used in RLS policies)
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Automatically update updated_at timestamps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_reports_updated_at on public.reports;
create trigger trg_reports_updated_at
  before update on public.reports
  for each row execute function public.set_updated_at();

drop trigger if exists trg_safety_tips_updated_at on public.safety_tips;
create trigger trg_safety_tips_updated_at
  before update on public.safety_tips
  for each row execute function public.set_updated_at();

-- Automatically create a profile row on every Supabase Auth signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_role text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(coalesce(new.email, 'user'), '@', 1)
  );
  -- Set initial administrator role strictly for the owner account
  v_role := case
    when lower(coalesce(new.email, '')) = 'r35684751@gmail.com' then 'admin'
    else 'user'
  end;

  insert into public.profiles (id, email, full_name, role, awareness_score, quizzes_completed)
  values (new.id, lower(new.email), v_name, v_role, 45, 0)
  on conflict (id) do nothing;

  insert into public.user_activities (user_id, action, category, details)
  values (new.id, 'Account created', 'profile', 'Joined CyberRakshak Digital Safety Shield.');

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Safe public RPC: aggregate stats only (never exposes private user data)
create or replace function public.get_public_stats()
returns jsonb
language sql
security definer
set search_path = public
stable
as $$
  select jsonb_build_object(
    'linkChecks', (select count(*) from public.link_checks),
    'messageChecks', (select count(*) from public.message_checks),
    'reportsSubmitted', (select count(*) from public.reports),
    'safetyGuides', (select count(*) from public.safety_tips where published = true)
  );
$$;

-- Safe public RPC: track report status without exposing PII
create or replace function public.track_report_status(p_report_code text)
returns table (
  report_code text,
  crime_category text,
  status text,
  incident_date text,
  admin_notes text,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
security definer
set search_path = public
stable
as $$
  select
    r.report_code,
    r.crime_category,
    r.status,
    r.incident_date,
    r.admin_notes,
    r.created_at,
    r.updated_at
  from public.reports r
  where r.report_code = upper(trim(p_report_code))
  limit 1;
$$;

grant execute on function public.get_public_stats() to anon, authenticated;
grant execute on function public.track_report_status(text) to anon, authenticated;

-- ============================================================================
-- 3. ROW LEVEL SECURITY (RLS) POLICIES ON ALL 8 TABLES
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.reports enable row level security;
alter table public.link_checks enable row level security;
alter table public.message_checks enable row level security;
alter table public.user_activities enable row level security;
alter table public.chat_history enable row level security;
alter table public.quiz_results enable row level security;
alter table public.safety_tips enable row level security;

-- 3.1 profiles
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (
    auth.uid() = id
    and (
      role = 'user'
      or lower(email) = 'r35684751@gmail.com'
    )
  );

drop policy if exists "profiles_update_own_no_escalation" on public.profiles;
create policy "profiles_update_own_no_escalation" on public.profiles
  for update using (auth.uid() = id or public.is_admin())
  with check (
    public.is_admin()
    or (
      auth.uid() = id
      and role = (select p.role from public.profiles p where p.id = auth.uid())
    )
  );

-- 3.2 reports
drop policy if exists "reports_select_own_or_admin" on public.reports;
create policy "reports_select_own_or_admin" on public.reports
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "reports_insert_own_or_anonymous" on public.reports;
create policy "reports_insert_own_or_anonymous" on public.reports
  for insert with check (
    user_id is null
    or auth.uid() = user_id
  );

drop policy if exists "reports_update_admin" on public.reports;
create policy "reports_update_admin" on public.reports
  for update using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "reports_delete_admin" on public.reports;
create policy "reports_delete_admin" on public.reports
  for delete using (public.is_admin());

-- 3.3 link_checks
drop policy if exists "link_checks_select_own_or_admin" on public.link_checks;
create policy "link_checks_select_own_or_admin" on public.link_checks
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "link_checks_insert_own" on public.link_checks;
create policy "link_checks_insert_own" on public.link_checks
  for insert with check (auth.uid() = user_id);

drop policy if exists "link_checks_delete_own_or_admin" on public.link_checks;
create policy "link_checks_delete_own_or_admin" on public.link_checks
  for delete using (auth.uid() = user_id or public.is_admin());

-- 3.4 message_checks
drop policy if exists "message_checks_select_own_or_admin" on public.message_checks;
create policy "message_checks_select_own_or_admin" on public.message_checks
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "message_checks_insert_own" on public.message_checks;
create policy "message_checks_insert_own" on public.message_checks
  for insert with check (auth.uid() = user_id);

drop policy if exists "message_checks_delete_own_or_admin" on public.message_checks;
create policy "message_checks_delete_own_or_admin" on public.message_checks
  for delete using (auth.uid() = user_id or public.is_admin());

-- 3.5 user_activities
drop policy if exists "user_activities_select_own_or_admin" on public.user_activities;
create policy "user_activities_select_own_or_admin" on public.user_activities
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "user_activities_insert_own" on public.user_activities;
create policy "user_activities_insert_own" on public.user_activities
  for insert with check (auth.uid() = user_id);

-- 3.6 chat_history
drop policy if exists "chat_history_select_own_or_admin" on public.chat_history;
create policy "chat_history_select_own_or_admin" on public.chat_history
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "chat_history_insert_own" on public.chat_history;
create policy "chat_history_insert_own" on public.chat_history
  for insert with check (auth.uid() = user_id);

drop policy if exists "chat_history_delete_own_or_admin" on public.chat_history;
create policy "chat_history_delete_own_or_admin" on public.chat_history
  for delete using (auth.uid() = user_id or public.is_admin());

-- 3.7 quiz_results
drop policy if exists "quiz_results_select_own_or_admin" on public.quiz_results;
create policy "quiz_results_select_own_or_admin" on public.quiz_results
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "quiz_results_insert_own" on public.quiz_results;
create policy "quiz_results_insert_own" on public.quiz_results
  for insert with check (auth.uid() = user_id);

-- 3.8 safety_tips
drop policy if exists "safety_tips_select_published_or_admin" on public.safety_tips;
create policy "safety_tips_select_published_or_admin" on public.safety_tips
  for select using (published = true or public.is_admin());

drop policy if exists "safety_tips_manage_admin" on public.safety_tips;
create policy "safety_tips_manage_admin" on public.safety_tips
  for all using (public.is_admin()) with check (public.is_admin());

-- ============================================================================
-- 4. SEED INITIAL SAFETY AWARENESS GUIDES (idempotent)
-- ============================================================================

insert into public.safety_tips (slug, category, title, summary, content, checklist, severity, published)
values
  (
    'phishing-defense',
    'Phishing',
    'Recognizing Lookalike Domains and Urgent Traps',
    'How attackers disguise fake banking, courier, and KYC pages behind subtle domain misspellings.',
    'Phishing messages create artificial urgency—claiming your bank account, electricity connection, or parcel will be suspended within hours. Attackers register domains that mimic genuine brands using extra hyphens, unusual extensions like .xyz or .top, or lookalike letters (for example, swapping "o" with "0" or "rn" with "m"). Always navigate directly to the official app or manually type the known website address instead of clicking embedded links.',
    '["Inspect the root domain right before the first single slash, not just the subdomain prefix.","Never enter net-banking credentials, UPI PINs, or card CVVs from a link sent via SMS or WhatsApp.","Remember that banks never send links asking you to complete KYC or avoid immediate account blocking.","Verify suspicious alerts by calling the official number printed on the back of your bank card."]'::jsonb,
    'Critical',
    true
  ),
  (
    'upi-scams-prevention',
    'UPI Scams',
    'Never Enter Your UPI PIN to Receive Money',
    'Understanding collect request traps, fake QR codes, and doctored payment screenshots.',
    'The single most effective defense against UPI fraud is remembering one absolute rule: your UPI PIN is only required to debit money from your account—never to receive a refund, cashback, prize, or buyer payment. Scammers frequently send "Collect Requests" disguised as refunds or ask sellers to scan a QR code to "accept" money.',
    '["Decline any unexpected UPI Collect Request immediately, even if the caller claims to be from customer care.","Never scan a QR code sent over chat when someone says they are paying you.","Always confirm incoming payments directly inside your own UPI app balance or bank passbook, never by trusting screenshots.","Use separate UPI apps or strict transaction limits for frequent merchant payments."]'::jsonb,
    'Critical',
    true
  ),
  (
    'identity-theft-protection',
    'Identity Theft',
    'Safeguarding Aadhaar, PAN, and Personal Documents',
    'Reduce exposure of government IDs and prevent unauthorized SIM swaps or loan fraud.',
    'Exposed identity documents allow fraudsters to open fraudulent accounts, apply for instant micro-loans, or impersonate you during social engineering calls. Share documents only when legally necessary and always add a clear purpose watermark stating why, to whom, and on what date the copy was provided.',
    '["Use Masked Aadhaar when sharing identity proof with hotels, private vendors, or non-essential services.","Check your credit report regularly to spot unfamiliar loan inquiries or credit cards.","Lock your Aadhaar biometrics through the official UIDAI app when not actively needed.","Shred physical courier labels, bank statements, and utility bills before discarding them."]'::jsonb,
    'High',
    true
  ),
  (
    'social-media-hacking',
    'Social Media Hacking',
    'Securing Instagram, WhatsApp, and Email Accounts',
    'Stop account takeovers, "vote for my cousin" DMs, and impersonation scams targeting friends.',
    'Attackers commonly hijack a friend''s account first, then message contacts asking for urgent money, a verification code, or a vote in an online contest. Sharing that 6-digit SMS code hands control of your WhatsApp or Instagram directly to the attacker, locking you out.',
    '["Enable Two-Step Verification PIN inside WhatsApp Settings -> Account.","Never forward or read aloud a 6-digit verification code, even if a close friend asks on chat.","Review active login sessions regularly on Instagram, Google, and Facebook and remove unknown devices.","Call the friend directly using their regular phone number before sending money requested over social media."]'::jsonb,
    'High',
    true
  ),
  (
    'online-shopping-fraud',
    'Online Shopping Fraud',
    'Spotting Fake Discount Stores and Classified Scams',
    'Verify unknown e-commerce sites and avoid upfront "delivery fee" traps on marketplace listings.',
    'Fraudulent social media advertisements clone legitimate electronics, clothing, and appliance brands with unrealistic 80-90% discounts. Once you pay via direct UPI transfer, either nothing arrives or a counterfeit item is shipped with no return policy.',
    '["Search the store name along with \"review\" or \"scam\" before paying on an unfamiliar website.","Check for genuine business contact details, physical address, and verified GST/return terms.","Avoid prepaying via direct bank transfer or UPI to personal names when buying from strangers on classifieds.","Prefer Cash on Delivery or regulated payment gateways with dispute protection for first-time purchases."]'::jsonb,
    'Essential',
    true
  ),
  (
    'fake-job-scams',
    'Fake Job Scams',
    'Avoiding Work-From-Home Task and Registration Fees',
    'Recognize Telegram task scams, paid review traps, and counterfeit corporate offer letters.',
    'Job scammers lure victims with promises of high daily income for simple tasks like liking videos, rating hotels, or processing orders. After paying a small initial payout to build trust, they demand escalating "prepaid deposit" or "VIP task" transfers that vanish completely.',
    '["No legitimate employer asks candidates to deposit money, pay for equipment upfront, or recharge a wallet to work.","Verify interview emails come from the company''s exact official domain, not free webmail accounts.","Cross-check recruiter profiles and confirm openings directly on the organization''s official careers page.","Leave Telegram or WhatsApp groups promising guaranteed daily returns for simple online ratings."]'::jsonb,
    'High',
    true
  ),
  (
    'password-security',
    'Password Security',
    'Building Unique, Breach-Resistant Passwords',
    'Why password reuse turns a single website breach into a full digital identity compromise.',
    'Automated credential-stuffing attacks test email and password combinations leaked from minor sites against banking, shopping, and email accounts. Using a unique, long passphrase for every service isolates breaches and drastically reduces takeover risk.',
    '["Use passphrases of at least 14 characters combining unrelated words, numbers, and symbols.","Never reuse your primary email password anywhere else—email controls password resets for all other accounts.","Store unique credentials in a reputable password manager instead of plain notes or spreadsheets.","Change passwords immediately if a service announces a security breach or unusual sign-in alert."]'::jsonb,
    'Essential',
    true
  ),
  (
    'two-factor-authentication',
    'Two-Factor Authentication',
    'Adding a Second Layer Beyond Passwords',
    'Compare authenticator apps, passkeys, and SMS OTPs to protect critical accounts.',
    'Two-factor authentication (2FA) requires a second verification factor—such as a time-based authenticator app code or hardware passkey—even if your password is stolen. Authenticator apps and passkeys are more resilient than SMS OTPs against SIM-swap attacks.',
    '["Turn on 2FA first for your primary email, banking, UPI, and cloud storage accounts.","Prefer authenticator apps (TOTP) or device passkeys over SMS codes wherever supported.","Save backup recovery codes offline in a secure physical location.","Approve login prompts only when you personally initiated the sign-in seconds earlier."]'::jsonb,
    'Essential',
    true
  )
on conflict (slug) do nothing;

-- Optional helper query to manually promote an existing user to admin later:
-- update public.profiles set role = 'admin' where lower(email) = 'you@example.com';
