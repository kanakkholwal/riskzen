<script lang="ts">
import { Markdown } from '@docvia/markdown/svelte';
import MediaCard from '#lib/components/screen/media-card.svelte';
import VerdictBadge from '#lib/components/screen/verdict-badge.svelte';
import { Badge } from '#lib/components/ui/badge/index.ts';
import { Button } from '#lib/components/ui/button/index.ts';
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow
} from '#lib/components/ui/table/index.ts';
import { zeroReason } from '#lib/screening/labels.ts';
import { ADVERSE_THRESHOLD } from '#lib/screening/media-score.ts';
import { dispositionMemo, HIT_LABEL, resultCounts } from '#lib/screening/memo.ts';
import { assessRisk, RATING_LABEL } from '#lib/screening/risk.ts';
import { RULES } from '#lib/screening/rules.ts';
import { listEntryUrl } from '#lib/screening/sources.ts';
import { memoEligible, strMarkdown } from '#lib/screening/str-doc.ts';
import type { ScreeningResult } from '#lib/types.ts';
import type { PageProps } from './$types';

let { data }: PageProps = $props();
const r = $derived(data.result);
const c = $derived(r.customer);

const order = { escalate: 0, insufficient_evidence: 1, likely_false_positive: 2 };
const decisions = $derived(
	[...r.decisions].sort((a, b) => order[a.verdict] - order[b.verdict] || b.hit.nameScore - a.hit.nameScore)
);
const counts = $derived(resultCounts(r));
const ruledOut = $derived(counts.ruledOut);
const media = $derived([...r.media].sort((a, b) => b.weight - a.weight));
const adverse = $derived(media.filter((m) => m.adverse));
const noted = $derived(media.filter((m) => !m.adverse && m.weight > 0));
const reviewed = $derived(media.filter((m) => m.weight === 0));
const memo = $derived(dispositionMemo(r));

const summary = $derived.by(() => {
	if (r.overall === 'clear')
		return 'No list entry resembles this name and no adverse media crossed the threshold.';
	const parts: string[] = [];
	if (r.livePep) parts.push(`holds a politically exposed role (${r.livePep.title})`);
	const open = r.decisions.length - ruledOut;
	if (open) parts.push(`${open} list ${open === 1 ? 'match' : 'matches'} could not be discounted`);
	if (adverse.length)
		parts.push(`${adverse.length} corroborated adverse media ${adverse.length === 1 ? 'item' : 'items'}`);
	if (!parts.length)
		return `All ${r.decisions.length} potential matches were discounted as false positives, with evidence.`;
	return `Escalated because the customer ${parts.join(', ')}.`;
});

const hitVariant = {
	escalate: 'destructive',
	insufficient_evidence: 'secondary',
	likely_false_positive: 'success'
} as const;

const corr = $derived(r.corroboration);
const risk = $derived(assessRisk(r));
const riskStyle = {
	low: 'bg-success/12 text-success-strong',
	medium: 'bg-warning/15 text-warning-strong',
	high: 'bg-destructive/10 text-destructive',
	prohibited: 'bg-destructive text-destructive-foreground'
};
let strDraft = $state<ScreeningResult['str']>(undefined);
let suspicion = $state<ScreeningResult['suspicion']>(undefined);
let drafting = $state(false);
let strError = $state('');
$effect.pre(() => {
	strDraft = data.result.str;
	suspicion = data.result.suspicion;
});
const memoReady = $derived(memoEligible({ ...r, suspicion }));
const canMark = $derived(!memoReady && (r.overall === 'escalate' || risk.rating !== 'low'));
const strDoc = $derived(strMarkdown({ ...r, str: strDraft, suspicion }));

async function draftStr(redraft = false, markSuspicious = false) {
	drafting = true;
	strError = '';
	try {
		const res = await fetch('/api/str', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ id: c.id, redraft, markSuspicious })
		});
		if (!res.ok) throw new Error(await res.text());
		const body: { str: ScreeningResult['str']; suspicion: ScreeningResult['suspicion'] | null } =
			await res.json();
		strDraft = body.str;
		suspicion = body.suspicion ?? undefined;
	} catch (e) {
		strError = e instanceof Error ? e.message : String(e);
	} finally {
		drafting = false;
	}
}

function downloadStr() {
	const url = URL.createObjectURL(new Blob([strDoc], { type: 'text/markdown' }));
	Object.assign(document.createElement('a'), { href: url, download: `po-memo-${c.id}.md` }).click();
	URL.revokeObjectURL(url);
}

let copied = $state(false);
async function copyMemo() {
	await navigator.clipboard.writeText(memo);
	copied = true;
	setTimeout(() => (copied = false), 1500);
}
function downloadMemo() {
	const url = URL.createObjectURL(new Blob([memo], { type: 'text/markdown' }));
	Object.assign(document.createElement('a'), { href: url, download: `memo-${c.id}.md` }).click();
	URL.revokeObjectURL(url);
}
</script>

<svelte:head><title>{c.name} · RiskZen case</title></svelte:head>

<main class="flex flex-col gap-8 px-6 py-6">
	<a href="/" class="text-sm text-muted-foreground hover:text-foreground">← All customers</a>

	<header class="flex flex-col gap-3">
		<div class="flex flex-wrap items-center gap-3">
			<h1 class="text-3xl font-semibold tracking-tight">{c.name}</h1>
			<VerdictBadge verdict={r.overall} />
		</div>
		<p class="text-sm text-muted-foreground">
			<span class="font-mono">{c.id}</span>
			· {c.type === 'company' ? 'Company' : 'Person'}{c.country ? ` · ${c.country}` : ''}{c.employer
				? ` · ${c.employer}`
				: ''}{c.dob ? ` · DOB ${c.dob}` : ''} · screened {new Date(r.screenedAt).toLocaleString()}
		</p>
		<p class="max-w-3xl text-lg text-pretty">{summary}</p>
		<p class="text-xs text-muted-foreground">
			Screening result: whether an analyst needs to look at a potential match or report now. Customer Risk Rating (CRR): how risky the
			relationship is if onboarded, which sets due diligence and re-KYC frequency.
		</p>
	</header>

	<dl class="grid grid-cols-2 gap-4 sm:grid-cols-4">
		{#each [{ label: 'Potential matches', value: counts.alerts }, { label: 'Discounted (false positive)', value: counts.ruledOut }, { label: 'Open for L2 review', value: counts.open }, { label: 'Adverse media', value: counts.adverseMedia }] as stat}
			<div class="rounded-xl bg-card p-4">
				<dt class="text-sm text-muted-foreground">{stat.label}</dt>
				<dd class="font-mono text-3xl font-semibold tabular-nums">{stat.value}</dd>
			</div>
		{/each}
	</dl>

	<section aria-label="Customer Risk Rating" class="grid gap-4 rounded-xl bg-card p-5 lg:grid-cols-[220px_minmax(0,1fr)_minmax(0,1fr)]">
		<div class="flex flex-col gap-2">
			<p class="text-sm text-muted-foreground">Customer Risk Rating (CRR)</p>
			<p class="w-fit rounded-lg px-3 py-1 text-2xl font-semibold {riskStyle[risk.rating]}">{RATING_LABEL[risk.rating]}</p>
			<p class="text-sm text-pretty">{risk.action}</p>
			{#if risk.reviewEvery}
				<p class="text-xs text-muted-foreground">Re-KYC every {risk.reviewEvery} (RBI KYC Master Direction)</p>
			{/if}
		</div>
		<div class="flex flex-col gap-2 text-sm">
			<p class="font-medium">Risk factors</p>
			{#each risk.factors as f}
				<p>
					<Badge size="sm" variant={f.level === 'medium' ? 'warning' : 'destructive'}>{f.factor}</Badge>
					{f.detail}
					{#if f.source}
						<a class="text-primary hover:underline" href={f.source.url} target="_blank" rel="noreferrer">↗ {f.source.label}</a>
					{/if}
				</p>
			{:else}
				<p class="text-muted-foreground">No risk factors: no open list match, PEP role, adverse media or FATF-listed geography.</p>
			{/each}
		</div>
		<div class="flex flex-col gap-2 text-sm">
			{#if risk.edd.length}
				<p class="font-medium">Enhanced due diligence</p>
				<ul class="flex list-disc flex-col gap-1 pl-4">
					{#each risk.edd as step}<li>{step}</li>{/each}
				</ul>
			{/if}
		</div>
	</section>

	<div class="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
		<div class="flex flex-col gap-10">
			{#if canMark}
				<section class="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-card p-4 text-sm">
					<p class="max-w-2xl text-pretty text-muted-foreground">
						Is this suspicious? Marking it records your call and drafts a cited memo for the Principal Officer, who decides
						whether to file an STR with FIU-IND. A high risk category alone calls for enhanced due diligence, not a report.
					</p>
					<Button size="sm" variant="outline" onclick={() => draftStr(false, true)} disabled={drafting}>
						{drafting ? 'Drafting…' : 'Mark as suspicious'}
					</Button>
					{#if strError}<p class="text-sm text-destructive">{strError}</p>{/if}
				</section>
			{/if}
			{#if memoReady}
				<section class="flex flex-col gap-3">
					<div class="flex flex-wrap items-baseline justify-between gap-3">
						<h2 class="text-lg font-semibold">Escalation memo for the Principal Officer</h2>
						<div class="flex gap-2">
							{#if strDraft}
								<Button size="sm" variant="outline" onclick={() => draftStr(true)} disabled={drafting}>Redraft</Button>
								<Button size="sm" variant="secondary" onclick={downloadStr}>Download</Button>
							{:else}
								<Button size="sm" onclick={() => draftStr()} disabled={drafting}
									>{drafting ? 'Drafting…' : 'Draft memo'}</Button
								>
							{/if}
						</div>
					</div>
					<p class="text-sm text-muted-foreground">
						Not an STR: the Principal Officer uses it to decide whether to file one on FINnet. Sections come from the evidence on this page; MiniMax drafts only the possible grounds, citing evidence by number.
					</p>
					{#if strError}<p class="text-sm text-destructive">{strError}</p>{/if}
					{#if strDraft}
						<div class="memo rounded-xl bg-card p-5 text-sm"><Markdown source={strDoc} /></div>
					{/if}
				</section>
			{/if}
			<section class="flex flex-col gap-3">
				<h2 class="text-lg font-semibold">List matches</h2>
				{#if decisions.length}
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>List entry</TableHead>
								<TableHead>List</TableHead>
								<TableHead>DOB</TableHead>
								<TableHead class="text-right">Name score</TableHead>
								<TableHead>Outcome</TableHead>
								<TableHead class="w-[40%]">Why</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{#each decisions as d, i (`${d.hit.entity.id}-${i}`)}
								{@const e = d.hit.entity}
								<TableRow class="align-top">
									<TableCell>
										<a class="font-medium hover:underline" href={listEntryUrl(e)} target="_blank" rel="noreferrer" title="OpenSanctions entry"
											>{e.name} ↗</a
										>
										<p class="text-xs text-muted-foreground">
											{e.schema} · {e.countries.join(', ').toUpperCase() || 'no country'}
										</p>
									</TableCell>
									<TableCell class="text-sm">{e.kind === 'pep' ? 'PEP' : 'Sanctions'}</TableCell>
									<TableCell class="font-mono text-xs tabular-nums">{e.birthDates.join(', ') || 'Not listed'}</TableCell>
									<TableCell class="text-right font-mono text-sm tabular-nums">{d.hit.nameScore.toFixed(2)}</TableCell>
									<TableCell><Badge size="sm" variant={hitVariant[d.verdict]}>{HIT_LABEL[d.verdict]}</Badge></TableCell>
									<TableCell class="text-sm text-pretty whitespace-normal">{d.reasons.join(' ')}</TableCell>
								</TableRow>
							{/each}
						</TableBody>
					</Table>
				{:else}
					<p class="text-sm text-muted-foreground">No list entry scored above the potential-match threshold.</p>
				{/if}
			</section>

			<section class="flex flex-col gap-3">
				<div class="flex items-baseline justify-between gap-4">
					<h2 class="text-lg font-semibold">Adverse media</h2>
					<p class="text-sm text-muted-foreground">
						{media.length} reviewed · <a class="text-primary hover:underline" href="/methodology#adverse-media">how weights work</a>
					</p>
				</div>
				{#if adverse.length}
					<p class="text-sm font-medium">Counts toward escalation</p>
					{#each adverse as m, i (`${m.url}-${i}`)}<MediaCard {m} />{/each}
				{/if}
				{#if noted.length}
					<p class="text-sm font-medium">Noted, below the {ADVERSE_THRESHOLD} threshold</p>
					{#each noted as m, i (`${m.url}-${i}`)}<MediaCard {m} />{/each}
				{/if}
				{#if reviewed.length}
					<details class="rounded-xl bg-card p-4 text-sm">
						<summary class="cursor-pointer font-medium">Reviewed, not adverse ({reviewed.length})</summary>
						<ul class="mt-3 flex flex-col gap-2">
							{#each reviewed as m, i (`${m.url}-${i}`)}
								<li>
									<a class="hover:underline" href={m.url} target="_blank" rel="noreferrer">{m.title}</a>
									<span class="block text-xs text-muted-foreground">{m.domain} · {zeroReason(m)}</span>
								</li>
							{/each}
						</ul>
					</details>
				{/if}
				{#if !media.length}
					<p class="text-sm text-muted-foreground">No news or social posts matched negative terms.</p>
				{/if}
			</section>
		</div>

		<aside class="flex flex-col gap-6 lg:sticky lg:top-6">
			{#if r.livePep}
				<section class="rounded-xl bg-destructive/8 p-4 text-sm">
					<h2 class="font-semibold">Live PEP</h2>
					<p>{r.livePep.title}, {r.livePep.employer}{r.livePep.current ? ' (current)' : ''}</p>
					<p class="text-muted-foreground">From live career data, not a vendor list.</p>
				</section>
			{/if}

			<section class="flex flex-col gap-3 rounded-xl bg-card p-4 text-sm">
				<h2 class="font-semibold">Identity (Crustdata)</h2>
				{#if r.profile}
					{@const p = r.profile}
					<div>
						<p class="text-base font-medium">{p.name}</p>
						<p class="text-muted-foreground">{p.location.raw ?? 'Location unknown'}</p>
					</div>
					<dl class="grid grid-cols-2 gap-2">
						<dt class="text-muted-foreground">Match confidence</dt>
						<dd class="font-mono tabular-nums">{p.confidence}</dd>
						<dt class="text-muted-foreground">Birth year</dt>
						<dd class="font-mono tabular-nums">
							{p.inferredBirthYear ? `~${p.inferredBirthYear}` : 'No estimate'}{p.latestBirthYear ? `, ≤ ${p.latestBirthYear}` : ''}
						</dd>
						<dt class="text-muted-foreground">Profiles matching the search</dt>
						<dd class="font-mono tabular-nums">{p.namesakes ?? 'n/a'}</dd>
						<dt class="text-muted-foreground">Declared employer</dt>
						<dd>
							{#if corr?.declaredEmployer === 'agrees'}<span class="text-success-strong">Matches</span> {c.employer}
							{:else if corr?.declaredEmployer === 'disagrees'}<span class="text-destructive">Differs</span> from {c.employer}: not used
								as evidence
							{:else}Not declared{/if}
						</dd>
						<dt class="text-muted-foreground">Named by press</dt>
						<dd>
							{#if corr?.press.length}
								{#each corr.press.slice(0, 3) as pr, i}<a class="text-primary hover:underline" href={pr.url} target="_blank" rel="noreferrer"
										>{pr.domain}</a
									>{i < Math.min(corr.press.length, 3) - 1 ? ', ' : ''}{/each}{corr.press.length > 3 ? ` +${corr.press.length - 3}` : ''}
							{:else}None in the articles reviewed{/if}
						</dd>
					</dl>
					<ol class="flex flex-col gap-1.5">
						{#each p.roles.slice(0, 6) as role}
							<li class="flex justify-between gap-3">
								<span class="min-w-0 truncate">{role.title ?? 'Role'} · {role.company}</span>
								<span class="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
									{role.start?.slice(0, 4) ?? '?'}–{role.current ? 'now' : (role.end?.slice(0, 4) ?? '?')}
								</span>
							</li>
						{/each}
					</ol>
					{#if p.profileUrl}
						<a class="text-primary hover:underline" href={p.profileUrl} target="_blank" rel="noreferrer">Source profile</a>
					{/if}
				{:else}
					<p class="text-muted-foreground">
						Not resolved. Person lookup runs only on a name hit, and low-confidence matches are never used as evidence.
					</p>
				{/if}
			</section>

			<section class="flex flex-col gap-3 rounded-xl bg-card p-4">
				<div class="flex items-center justify-between gap-2">
					<h2 class="text-sm font-semibold">Alert disposition note</h2>
					<div class="flex gap-2">
						<Button size="xs" variant="secondary" onclick={copyMemo}>{copied ? 'Copied' : 'Copy'}</Button>
						<Button size="xs" variant="outline" onclick={downloadMemo}>Download</Button>
					</div>
				</div>
				<div class="memo max-h-[60vh] overflow-y-auto text-sm">
					<Markdown source={memo} />
				</div>
			</section>
		</aside>
	</div>
</main>

<style>
	.memo :global(h1) {
		font-size: 1rem;
		font-weight: 600;
		margin-block-end: 0.5rem;
	}
	.memo :global(h2) {
		font-size: 0.875rem;
		font-weight: 600;
		margin-block: 1rem 0.375rem;
	}
	.memo :global(ul) {
		list-style: disc;
		padding-inline-start: 1.1rem;
		display: grid;
		gap: 0.25rem;
	}
	.memo :global(a) {
		color: var(--primary);
		overflow-wrap: anywhere;
	}
	.memo :global(hr) {
		margin-block: 1rem;
		border-color: var(--border);
	}
	.memo :global(p) {
		color: var(--muted-foreground);
	}
</style>
