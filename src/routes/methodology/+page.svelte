<script lang="ts">
import { LEGACY_THRESHOLD } from '#lib/matching/normalise.ts';
import { ADVERSE_THRESHOLD, corroborationFactor, ROLE, STAGE, TIER } from '#lib/screening/media-score.ts';
import { RULES } from '#lib/screening/rules.ts';

type Scenario = {
	label: string;
	stage: keyof typeof STAGE;
	role: keyof typeof ROLE;
	tier: keyof typeof TIER;
	sources: number;
};

// Worked cases that anchor the threshold: one credible probe report is a lead; a charge, an official source or a
// second outlet makes it a finding.
const scenarios: Scenario[] = [
	{
		label: 'One social post alleging fraud',
		stage: 'allegation',
		role: 'accused',
		tier: 'social',
		sources: 1
	},
	{
		label: 'One unknown site alleging fraud',
		stage: 'allegation',
		role: 'accused',
		tier: 'other',
		sources: 1
	},
	{
		label: 'One major outlet reporting a probe',
		stage: 'investigation',
		role: 'accused',
		tier: 'major',
		sources: 1
	},
	{
		label: 'Two major outlets reporting the probe',
		stage: 'investigation',
		role: 'accused',
		tier: 'major',
		sources: 2
	},
	{
		label: 'One official source (court, regulator)',
		stage: 'investigation',
		role: 'accused',
		tier: 'official',
		sources: 1
	},
	{
		label: 'One major outlet reporting a charge',
		stage: 'charged',
		role: 'accused',
		tier: 'major',
		sources: 1
	},
	{
		label: 'Customer named as the victim',
		stage: 'investigation',
		role: 'victim',
		tier: 'major',
		sources: 3
	},
	{ label: 'Customer acquitted', stage: 'acquitted_or_dropped', role: 'accused', tier: 'major', sources: 3 }
];
const weight = (s: Scenario) => STAGE[s.stage] * ROLE[s.role] * TIER[s.tier] * corroborationFactor(s.sources);
const pretty = (v: string) => v.replaceAll('_', ' ');
</script>

<svelte:head><title>Methodology · RiskZen</title></svelte:head>

<div class="flex max-w-5xl flex-col gap-8 px-6 py-6 text-sm">
	<header class="flex flex-col gap-2">
		<h1 class="text-2xl font-semibold tracking-tight">Methodology</h1>
		<p class="max-w-3xl text-pretty text-muted-foreground">
			Every label and score in RiskZen, what question it answers, how it is computed and where each number comes from.
			The numbers below are read from the code. They are policy choices made by reasoning about what is plausible, not
			fitted to labelled data; <a class="text-primary hover:underline" href="/evals">the eval set</a> checks them.
		</p>
	</header>

	<section id="potential-match" class="flex flex-col gap-2">
		<h2 class="text-lg font-semibold">1. Potential match</h2>
		<p><b>Question:</b> would a name-only screener raise an alert on this list entry?</p>
		<p>
			<b>How:</b> names are transliterated to ASCII, honorifics dropped, then scored as the best of Jaro-Winkler on sorted
			tokens and a symmetric token-set score. Every token of the shorter name needs a counterpart, and the customer's initials
			must fit the list name. Candidates come from phonetic (metaphone) keys over 172,000 sanctions and PEP entities.
		</p>
		<p>
			<b>Number:</b> potential match at <span class="font-mono">{LEGACY_THRESHOLD}</span>. Deliberately wide: this stage is
			meant to over-alert, like the screeners banks run; precision comes from the next stages.
		</p>
	</section>

	<section id="identity" class="flex flex-col gap-2">
		<h2 class="text-lg font-semibold">2. Identity resolution (Crustdata)</h2>
		<p><b>Question:</b> who is this customer, as a real person with a career?</p>
		<p>
			<b>How:</b> exact-mode person search on name, country and employer (or enrich by profile URL), re-ranked by name
			score. Only runs after a potential match, to respect 5 requests a minute.
		</p>
		<p>
			<b>Confidence:</b> the name score of the best profile, multiplied by
			<span class="font-mono">{RULES.ambiguityFactor}</span> when several same-named profiles exist and no employer picks
			one. A profile's facts can discount a match only at <span class="font-mono">{RULES.evidenceConfidence}</span> or above.
		</p>
		<p>
			<b>Birth year:</b> education start minus <span class="font-mono">{RULES.universityEntryAge}</span> (an estimate);
			earliest education or role minus <span class="font-mono">{RULES.minimumStartAge}</span> (a hard upper bound). A first
			listed job is not used as an estimate: senior profiles often start at their top role.
		</p>
	</section>

	<section id="discounting" class="flex flex-col gap-2">
		<h2 class="text-lg font-semibold">3. Discounting a potential match</h2>
		<p><b>Question:</b> can the evidence prove this list entry is someone else?</p>
		<p>A match is discounted only on a hard contradiction. Everything else stays open for review.</p>
		<ul class="flex list-disc flex-col gap-1 pl-5">
			<li>
				Customer date of birth (from KYC) more than <span class="font-mono">{RULES.dobToleranceYears}</span> years from the
				list date; lists often carry year-only or approximate dates.
			</li>
			<li>The list person would have been under {RULES.minimumStartAge} when the customer's career or studies began.</li>
			<li>
				The list person would have started university at {RULES.universityEntryAge + RULES.educationGapYears} or older
				(education estimate {RULES.educationGapYears}+ years younger than the list person).
			</li>
			<li>A list organisation matched against a person, or the reverse.</li>
			<li>
				PEP entries with no birth date only: a profile at confidence {RULES.careerRuleConfidence}+ showing
				{RULES.careerRuleYears}+ years of private roles and no public office anywhere. Never used for sanctions entries.
			</li>
		</ul>
		<p>
			<b>Never discounts:</b> country or residence (sanctioned people live abroad), a soft birth-year gap, a missing middle
			name. These are shown as context only.
		</p>
	</section>

	<section id="adverse-media" class="flex flex-col gap-2">
		<h2 class="text-lg font-semibold">4. Adverse media weight</h2>
		<p><b>Question:</b> is there credible, corroborated reporting that this customer did something wrong?</p>
		<p>
			<b>How:</b> Crustdata news and social search, each article fetched through Crustdata for its real publisher and text.
			MiniMax tags only the facts it can read: subject role and legal stage, quoting the sentence. The weight is computed in
			code: <span class="font-mono">stage × subject role × source tier × corroboration</span>, and 0 when the article is
			about a likely namesake. Escalates at <span class="font-mono">{ADVERSE_THRESHOLD}</span>.
		</p>
		<div class="grid gap-4 md:grid-cols-3">
			<div class="rounded-xl bg-card p-3">
				<p class="font-medium">Legal stage</p>
				{#each Object.entries(STAGE) as [k, v]}<p class="flex justify-between"><span>{pretty(k)}</span><span class="font-mono">{v}</span></p>{/each}
			</div>
			<div class="rounded-xl bg-card p-3">
				<p class="font-medium">Subject role</p>
				{#each Object.entries(ROLE) as [k, v]}<p class="flex justify-between"><span>{pretty(k)}</span><span class="font-mono">{v}</span></p>{/each}
			</div>
			<div class="rounded-xl bg-card p-3">
				<p class="font-medium">Source tier and corroboration</p>
				{#each Object.entries(TIER) as [k, v]}<p class="flex justify-between"><span>{k}</span><span class="font-mono">{v}</span></p>{/each}
				{#each [1, 2, 3] as n}<p class="flex justify-between"><span>{n} independent {n === 1 ? 'site' : 'sites'}</span><span class="font-mono">{corroborationFactor(n).toFixed(1)}</span></p>{/each}
			</div>
		</div>
		<p>
			<b>Why these numbers:</b> the threshold encodes a policy, shown by the cases below. One credible outlet reporting a probe
			is a lead to note, not a finding; a second independent outlet, an official source or a formal charge makes it a finding.
			A single post or unknown site can never escalate alone, which blunts smear campaigns. A customer who is only mentioned,
			a victim, a witness or someone acquitted weighs nothing however loud the headline.
		</p>
		<table class="w-full max-w-3xl">
			<thead class="text-left text-muted-foreground">
				<tr><th class="py-1 font-normal">Scenario</th><th class="font-normal">Weight</th><th class="font-normal">Escalates</th></tr>
			</thead>
			<tbody>
				{#each scenarios as s}
					{@const w = weight(s)}
					<tr class="border-t border-border">
						<td class="py-1.5">{s.label}</td>
						<td class="font-mono tabular-nums">{w.toFixed(2)}</td>
						<td class:text-destructive={w >= ADVERSE_THRESHOLD}>{w >= ADVERSE_THRESHOLD ? 'Yes' : 'No'}</td>
					</tr>
				{/each}
			</tbody>
		</table>
		<p class="text-muted-foreground">
			Corroboration counts distinct non-social publishers reporting the same category about this subject. Weights between
			0.15 and {ADVERSE_THRESHOLD} do not escalate but raise the Customer Risk Rating to Medium.
		</p>
	</section>

	<section id="identity-checks" class="flex flex-col gap-2">
		<h2 class="text-lg font-semibold">5. Identity cross-checks</h2>
		<p>
			Crustdata profiles are self-reported, so a profile is never trusted on its own word. Two checks use sources outside
			Crustdata:
		</p>
		<ul class="flex list-disc flex-col gap-1 pl-5">
			<li>
				<b>Declared employer:</b> the employer the customer declared at onboarding. A profile whose current role differs is
				probably someone else: it is shown, but its confidence is capped at
				<span class="font-mono">{RULES.unverifiedProfileConfidence}</span>, below the {RULES.evidenceConfidence} needed, so it
				cannot discount any match.
			</li>
			<li><b>Named by press:</b> publishers that name the person together with the profile's employer. Shown, not required.</li>
		</ul>
		<p class="text-muted-foreground">
			KYB officer rosters come from Crustdata, so they have no independent declaration; in production they would be checked
			against company registry filings.
		</p>
	</section>

	<section id="crr" class="flex flex-col gap-2">
		<h2 class="text-lg font-semibold">6. Customer Risk Rating (CRR)</h2>
		<p><b>Question:</b> if onboarded, how much due diligence does this relationship need, and how often is KYC refreshed?</p>
		<p>
			<b>How:</b> the highest factor sets the rating; every factor is listed with its source. Prohibited: a near-exact open
			sanctions match corroborated by a birth year or a shared country. High: PEP, corroborated adverse media, FATF
			call-for-action country, or a fabricated-profile verdict. Medium: FATF increased-monitoring country, weak or settled
			media, a match that could not be discounted, or a profile authenticity flag. Low: none of these.
		</p>
		<p>
			<b>Sources:</b> FATF public statements of 30 October 2026; re-KYC at least every 2, 8 and 10 years for high, medium and
			low risk under the RBI KYC Master Direction. Enhanced due diligence steps follow FATF and RBI guidance for high-risk and
			PEP relationships.
		</p>
	</section>

	<section id="payment-screening" class="flex flex-col gap-2">
		<h2 class="text-lg font-semibold">7. Payment screening (KYB)</h2>
		<p>
			<b>Question:</b> may an agent pay or contract this company right now? Directors and KMP count only with a current role at
			the company and a location in its country. <b>Block</b> needs the Prohibited sanctions condition above; a name alone is a
			potential match and only <b>holds</b>. PEPs, corroborated adverse media and undiscounted matches hold. Otherwise
			<b>proceed</b>. Every reason links its source and case.
		</p>
	</section>

	<section id="llm" class="flex flex-col gap-2">
		<h2 class="text-lg font-semibold">8. What the LLM does and does not do</h2>
		<ul class="flex list-disc flex-col gap-1 pl-5">
			<li>Does: tag each article's category, the customer's role and the legal stage, with a verbatim quote.</li>
			<li>Does: draft the grounds section of the Principal Officer memo, citing numbered evidence.</li>
			<li>Does not: score, discount, escalate, rate risk or decide a payment. All of those are rules in code.</li>
		</ul>
	</section>

	<section id="limits" class="flex flex-col gap-2">
		<h2 class="text-lg font-semibold">9. Known limits</h2>
		<ul class="flex list-disc flex-col gap-1 pl-5 text-muted-foreground">
			<li>Weights and thresholds are policy choices, not calibrated on a large labelled set.</li>
			<li>PEP data covers India, the UK, the US, the UAE, Singapore and Russia in this build.</li>
			<li>Birth years from education are estimates; only gaps far outside estimate error discount.</li>
			<li>Transaction screening only; transaction monitoring needs account data this build does not have.</li>
		</ul>
	</section>
</div>
