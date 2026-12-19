# RiskZen

AML screening that works out who your customer actually is before it raises an alert, and explains every decision
with its source.

Built at ContextCon Build, Bengaluru, 19 December 2026. Track: Underwriting (decide whom to onboard, explain every
decision), with Messy data (transliterated names, namesakes, self-reported profiles) and Payments (screening a payee
before money moves).

## The problem

- **Who does the work:** L1 AML analysts and KYC/KYB teams at banks, fintechs and payment companies. Every customer
  and every business onboarded is screened against sanctions and politically exposed person (PEP) lists, then checked
  for adverse media.
- **Who pays:** the regulated entity. It pays for analyst headcount, screening vendors, and penalties when a real
  match is missed.
- **Why it is broken:** screeners match on names. A common name like "Sergey Ivanov" raises 16 potential matches in
  our list data alone. Commonly cited industry figures put false positives above 90%, and each one is cleared by hand:
  an analyst searches for the person's employer, age and location to show the listed person is someone else.

## What it does now

The job, end to end:

1. **Input:** a customer CSV, or a company domain for KYB.
2. **Potential matches:** fuzzy and phonetic name matching against 172,313 sanctioned entities and PEPs
   (OpenSanctions). Deliberately wide, like the screeners in use today.
3. **Identity (Crustdata):** after a potential match, the customer is resolved to a real person with employer,
   career, education and location. For KYB, the company's directors and key managerial personnel (KMP) come from
   Crustdata company data, verified by a current role at the company and a location in its country.
4. **Discounting:** a potential match is discounted as a false positive only on a hard contradiction (birth dates,
   career age, entity type, or a long private career against a PEP entry with no birth date). Country alone never
   discounts. Every reason links its source.
5. **Adverse media:** Crustdata news and social search, each article fetched through Crustdata, tagged by MiniMax for
   the customer's role and legal stage, and weighted in code by stage, role, source tier and corroboration.
6. **Customer Risk Rating (CRR):** Low, Medium, High or Prohibited under RBI KYC risk categorisation, with the
   enhanced due diligence (EDD) checklist and the re-KYC interval.
7. **Payment screening:** for a company, one decision an agent can act on before paying: `proceed`, `hold` or
   `block`, with reasons and sources (`POST /api/counterparty`).
8. **Output:** an alert disposition note per customer, and an escalation memo for the Principal Officer when a case
   is suspicious.

**Where a person still steps in:**

- Potential matches left **open for L2 review**, and cases marked **insufficient data**.
- Deciding a case is **suspicious** (one click), and the Principal Officer's decision to **file an STR** with FIU-IND.
- Carrying out the **EDD steps** for High-risk customers.
- Reviewing **unverified role claims** in KYB, and every payment on **hold**.

## What it could do next

- **Transaction monitoring:** pattern detection over account histories. Not now: it needs transaction data this
  build does not have, and synthetic data would prove nothing.
- **Server-side job consumer:** today an open tab pumps the D1 job queue. Not now: the SvelteKit Cloudflare adapter
  cannot export a Queue consumer yet.
- **Company registry checks:** confirm directors against MCA filings. Not now: no registry source in this build.
- **Perpetual KYC:** Crustdata watchers re-screen a customer when their role changes. Not now: watches need a public
  webhook, and the app runs locally.
- **Calibrated weights:** fit adverse media weights and thresholds on a labelled set. Not now: the labelled set has 9
  cases, too few to fit anything.
- **Wider PEP coverage:** PEPs are loaded for 6 countries. Not now: the full PEP file is 2 million entities, too large
  for a one-day D1 load.

## How to run it

Needs Node 22.17+, pnpm, a Crustdata API key, a MiniMax API key, and a Cloudflare account for the `cf` CLI.

```bash
pnpm install
cp .env.example .env                  # CRUSTDATA_API_KEY, MINIMAX_API_KEY
pnpm db:migrate:local
# Download OpenSanctions targets.simple.csv for "sanctions" and "peps" into data/raw/ as sanctions.csv and peps.csv
pnpm db:index && pnpm db:seed:local
pnpm dev                              # http://localhost:5173
node scripts/eval.mjs                 # re-screens the labelled eval cases (cached responses are free)
```

Crustdata self-serve limits are 5 requests per minute per endpoint, so a first screening with a potential match takes
about 30 seconds. Every Crustdata and MiniMax response is cached in D1, so repeat runs are instant and free.

## How it's built

```mermaid
flowchart LR
  subgraph Browser
    UI[Analyst UI: customers, case, KYB, evals]
    Runner[Screening runner: app-wide, 3 workers]
  end
  Agent[Payments or procurement agent]
  subgraph Worker[Cloudflare Worker, SvelteKit]
    Jobs["/api/jobs + /api/jobs/next"]
    Routes["/api/screen, /api/kyb/start, /api/str"]
    CP["/api/counterparty: payment screening"]
  end
  subgraph Pipeline[Screening pipeline, rules in code]
    Match[Name matching]
    Resolve[Identity resolution]
    Decide[Discount on hard evidence]
    Media[Adverse media weighting]
    Risk[CRR and KYB roll-up]
  end
  subgraph Crustdata
    PS[person search]
    PE[person enrich]
    CI[company identify]
    CE[company enrich]
    WS[web search]
    WF[web fetch]
  end
  MiniMax[MiniMax minimax-m3: tags articles, drafts memo grounds]
  Lists[OpenSanctions + FATF lists, loaded offline]
  subgraph D1[Cloudflare D1 state]
    Entities[(entities, name_keys)]
    Queue[(jobs)]
    Results[(screenings)]
    Cache[(api_cache)]
  end
  UI --> Runner --> Jobs --> Match
  UI --> Routes
  Agent --> CP --> Risk
  Match --> Resolve --> Decide --> Media --> Risk
  Match --- Entities
  Lists -. seed .-> Entities
  Resolve --> PS
  Resolve --> PE
  Routes --> CI
  Routes --> CE
  Media --> WS
  Media --> WF
  Media --> MiniMax
  Jobs --> Queue
  Risk --> Results
  Crustdata -. cached .-> Cache
```

- **Model:** MiniMax `minimax-m3` through the Vercel AI SDK (`@ai-sdk/minimax`), with structured output checked by
  zod. It tags each article's category, the customer's role and the legal stage with a verbatim quote, and drafts the
  grounds section of the Principal Officer memo. It never scores, discounts, escalates or decides.
- **Crustdata calls:** person search (exact mode) and person enrich for identity; company identify and company enrich
  for KYB; web search for news and social posts; web fetch for each article's real publisher and text.
- **State:** Cloudflare D1 through Drizzle. `entities` and `name_keys` hold the lists, `jobs` is the screening queue,
  `screenings` holds results, and `api_cache` holds every Crustdata and MiniMax response.
- **Rate limits and queue:** calls are paced with `p-queue` at the account's limits. Screening runs on a D1 job queue
  that workers claim with one UPDATE, so changing pages or reloading never cancels work.
- **In the app:** `/architecture` draws this design with Svelte Flow, and `/methodology` lists every label, score and
  threshold, rendered from the same constants the code uses (`src/lib/screening/rules.ts`).

## Approaches we tried

- **Name matcher alone vs resolution first.** A plain list matcher worked as a recall stage but flooded the queue
  (16 potential matches for one Sergey Ivanov). We kept it wide and added Crustdata identity resolution to discount
  on evidence.
- **LLM decides vs rules decide.** Letting the model judge matches made decisions unexplainable and unrepeatable. Rules
  decide; the model only tags articles and writes prose.
- **Birth year from the first listed job.** It wrongly discounted Narendra Modi's PEP entry (his profile starts at
  Chief Minister in 2001). We now estimate age only from education start and use roles as an upper bound.
- **Unwrapping Google redirect links vs Crustdata web fetch.** Crustdata returns news as Google redirect links, which
  hid the publisher. Unwrapping them ourselves meant calling Google, so we switched to Crustdata web fetch, which also
  gives the article text.
- **Media tagging with model thinking off vs on.** With thinking off, directors named in an SFIO case were tagged
  "mentioned". With thinking on and the full article text, they are tagged "accused, under investigation".
- **Block on name score alone.** It blocked Razorpay over its CIO Arif Khan, who shares a name with a sanctioned
  person in Pakistan. Block now needs a near-exact name plus a matching birth year or a shared country.
- **Crustdata company people taken as officers.** Myntra's list included self-declared "founders" in Nantes, Hanoi and
  Lahore. Officers now need a current role at the company and a location in its country.
- **"Work history check" and Crustdata person verification.** Checking a Crustdata profile with Crustdata data cannot
  prove it is genuine, and the verification add-on was not enabled. We dropped both and kept independent
  cross-checks: the customer's declared employer and publishers naming the person.
- **Screening loop inside the page.** Leaving the page cancelled it, and Paytm was left half-screened. It now runs on
  a D1 job queue with one app-wide runner.
- **Evals with labels changed after seeing results.** That graded our own homework. Each case now names the real list
  entry that must stay open and known namesakes that must be discounted, and revised labels are flagged.

## Evals

`/evals` scores labelled cases (`data/evals/cases.json`) against the latest saved screenings and runs a name-matching
set (`data/evals/matcher.json`) live.

- **True matches kept open: 3 of 3** (Narendra Modi, Vijay Mallya, Dawood Ibrahim). This must stay at 100%.
- **Labelled namesakes discounted: 4 of 4**, including Vijay Shekhar Sharma vs the PEP entry "Vijay Sharma".
- **All namesake hits discounted: 14 of 21.** The rest stay open because nothing on file rules them out.
- **Name matcher: 12 of 12** pairs, including bugs found during the build (Sophia Rey vs Sophia Li, Govindraj M K vs
  Govindaraja I).
- **Cases: 9 of 9.** Three labels were revised after seeing a result; each is flagged with the reason.

The set is small and mostly public figures, and live news and model outputs are cached, so a fresh run can differ.

## Stack and reused work

- SvelteKit 3, Svelte 5, TypeScript, Tailwind CSS 4, Cloudflare Workers and D1 via the `cf` CLI, Drizzle ORM
- Vercel AI SDK with `@ai-sdk/minimax`, zod, ky, p-queue, papaparse
- Matching: `cmpstr` (Jaro-Winkler, metaphone) and `any-ascii` (transliteration)
- UI: Baby UI components and theme, `@docvia/markdown`, `@xyflow/svelte` (Svelte Flow), Inter and JetBrains Mono
- Demo video: HyperFrames; tests: Vitest; lint and format: Biome

## Data and licences

- Sanctions and PEP data: [OpenSanctions](https://www.opensanctions.org), CC BY-NC 4.0, used non-commercially
- FATF lists: [fatf-gafi.org](https://www.fatf-gafi.org/en/countries/black-and-grey-lists.html), 30 October 2026
- Identity, careers, company people, news and article pages: [Crustdata](https://crustdata.com)
- Article tagging and memo grounds: MiniMax

## Limits

- Weights and thresholds are policy choices, not calibrated on a large labelled set.
- PEP data covers India, the UK, the US, the UAE, Singapore and Russia.
- Birth years from education are estimates; only gaps far outside estimate error discount a match.
- Transaction screening only, not transaction monitoring.
- Memos and risk ratings support a compliance officer; they are not regulatory filings or legal advice.
