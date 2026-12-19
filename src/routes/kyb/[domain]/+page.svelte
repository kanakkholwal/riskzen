<script lang="ts">
import VerdictBadge from '#lib/components/screen/verdict-badge.svelte';
import { Badge } from '#lib/components/ui/badge/index.ts';
import { Button } from '#lib/components/ui/button/index.ts';
import { Progress } from '#lib/components/ui/progress/index.ts';
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow
} from '#lib/components/ui/table/index.ts';
import { runner } from '#lib/jobs.svelte.ts';
import { counterpartyDecision } from '#lib/screening/counterparty.ts';
import { resultCounts, whyLine } from '#lib/screening/memo.ts';
import { assessRisk, RATING_LABEL } from '#lib/screening/risk.ts';
import type { UnverifiedOfficer } from '#lib/server/screening/kyb.ts';
import type { Customer, ScreeningResult } from '#lib/types.ts';
import type { PageProps } from './$types';

type Row = { customer: Customer; status: 'queued' | 'running' | 'done' | 'error'; result?: ScreeningResult };
type BaseRow = Omit<Row, 'status'> & { status: Row['status'] };

let { data }: PageProps = $props();

let base = $state<BaseRow[]>([]);
let companyName = $state('');
let phase = $state<'idle' | 'loading' | 'screening' | 'done' | 'error'>('idle');
let message = $state('');
let unverified = $state<UnverifiedOfficer[]>([]);

$effect.pre(() => {
	const done = new Set(data.saved.map((r) => r.customer.id));
	base = [
		...data.saved
			.sort((a, b) => Number(b.customer.type === 'company') - Number(a.customer.type === 'company'))
			.map((result) => ({ customer: result.customer, status: 'done' as const, result })),
		...data.pending
			.filter((c) => !done.has(c.id))
			.map((customer) => ({ customer, status: 'queued' as const }))
	];
	companyName = data.saved.find((r) => r.customer.type === 'company')?.customer.name ?? '';
	const hasCompany = data.saved.some((r) => r.customer.type === 'company');
	phase = data.pending.length ? 'screening' : hasCompany ? 'done' : 'idle';
	unverified = data.unverified;
});

// Live status comes from the app-wide runner, so leaving this page never cancels the check.
const rows = $derived(
	base.map((r) => ({
		...r,
		status: (runner.status[r.customer.id] as Row['status'] | undefined) ?? r.status,
		result: runner.results[r.customer.id] ?? r.result
	}))
);
const results = $derived(rows.flatMap((r) => (r.result ? [r.result] : [])));
$effect(() => {
	if (
		phase === 'screening' &&
		rows.length &&
		rows.every((r) => r.status === 'done' || r.status === 'error')
	) {
		phase = 'done';
		message = '';
	}
});
const decision = $derived(phase === 'done' && results.length ? counterpartyDecision(results) : null);
const remaining = $derived(rows.filter((r) => r.status !== 'done').length);
const decisionStyle = {
	proceed: 'bg-success/12 text-success-strong',
	hold: 'bg-warning/15 text-warning-strong',
	block: 'bg-destructive/10 text-destructive'
};

async function start() {
	phase = 'loading';
	message = 'Finding the company and its executives in Crustdata…';
	try {
		const res = await fetch('/api/kyb/start', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ domain: data.domain })
		});
		if (!res.ok) throw new Error(await res.text());
		const company: { name: string; subject: Customer; people: Customer[]; unverified: UnverifiedOfficer[] } =
			await res.json();
		unverified = company.unverified;
		companyName = company.name;
		const subjects = [company.subject, ...company.people];
		const known = new Map(base.map((r) => [r.customer.id, r]));
		base = subjects.map((customer) => known.get(customer.id) ?? { customer, status: 'queued' as const });
		phase = 'screening';
		message = `Screening the company and ${company.people.length} officers in the background. You can leave this page.`;
		await runner.enqueue(subjects);
	} catch (e) {
		phase = 'error';
		message = e instanceof Error ? e.message : String(e);
	}
}
</script>

<svelte:head><title>{companyName || data.domain} · KYB · RiskZen</title></svelte:head>

<div class="flex flex-col gap-6 px-6 py-6">
	<a href="/kyb" class="text-sm text-muted-foreground hover:text-foreground">← Companies</a>

	<header class="flex flex-wrap items-end justify-between gap-4">
		<div>
			<h1 class="text-2xl font-semibold tracking-tight">{companyName || data.domain}</h1>
			<p class="font-mono text-sm text-muted-foreground">{data.domain}</p>
		</div>
		<Button onclick={start} disabled={phase === 'loading' || phase === 'screening'}>
			{phase === 'idle' ? (rows.length ? 'Re-check' : 'Screen company') : phase === 'done' ? 'Re-check' : 'Screening…'}
		</Button>
	</header>

	{#if results.length}
		{@const people = results.filter((x) => x.customer.type === 'person')}
		<dl class="grid grid-cols-2 gap-4 xl:grid-cols-4">
			{#each [{ label: 'Directors and KMP', value: people.length, note: 'verified: current role here, in-country' }, { label: 'Unverified claims', value: unverified.length, note: 'excluded from the decision' }, { label: 'Escalated', value: people.filter((x) => x.overall === 'escalate').length, note: 'officers needing a look' }, { label: 'Adverse media', value: results.filter((x) => x.media.some((m) => m.adverse)).length, note: 'company or officers' }] as t}
				<div class="rounded-xl bg-card p-4">
					<dt class="text-sm text-muted-foreground">{t.label}</dt>
					<dd class="font-mono text-3xl font-semibold tabular-nums">{t.value}</dd>
					<dd class="text-xs text-muted-foreground">{t.note}</dd>
				</div>
			{/each}
		</dl>
	{/if}

	{#if decision}
		<section class="flex flex-col gap-2 rounded-xl p-5 {decisionStyle[decision.decision]}">
			<p class="text-sm font-medium tracking-wide uppercase">Counterparty decision</p>
			<p class="text-3xl font-semibold capitalize">{decision.decision}</p>
			<ul class="flex flex-col gap-1 text-sm text-foreground">
				{#each decision.reasons as reason}
					<li>
						{#if reason.caseId}<a class="underline-offset-4 hover:underline" href="/case/{encodeURIComponent(reason.caseId)}"
								>{reason.text}</a
							>{:else}{reason.text}{/if}
						{#if reason.source}
							<a class="ml-1 text-primary hover:underline" href={reason.source.url} target="_blank" rel="noreferrer"
								>↗ {reason.source.label}</a
							>
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if phase === 'loading' || phase === 'screening'}
		<div class="flex items-center gap-3">
			<Progress value={rows.length ? ((rows.length - remaining) / rows.length) * 100 : 5} class="flex-1" />
			<span class="text-xs text-muted-foreground">{message}</span>
		</div>
	{:else if phase === 'error'}
		<p class="text-sm text-destructive">{message}</p>
	{:else if phase === 'idle'}
		<p class="max-w-2xl text-sm text-muted-foreground">
			{#if rows.length}
				Incomplete: the company's own screening is missing, so there is no decision yet. Re-check finishes it in the
				background; officers already screened come from cache.
			{:else}
				Not screened yet. This uses about 2 Crustdata credits for the company plus 1 per executive, and takes a minute
				or two at the current rate limit.
			{/if}
		</p>
	{/if}

	{#if rows.length}
		<Table>
			<TableHeader>
				<TableRow>
					<TableHead>Subject</TableHead>
					<TableHead>Role</TableHead>
					<TableHead>Identity (Crustdata)</TableHead>
					<TableHead class="text-right">Alerts</TableHead>
					<TableHead class="w-[28%]">Why</TableHead>
					<TableHead>CRR</TableHead>
					<TableHead class="w-40">Screening result</TableHead>
				</TableRow>
			</TableHeader>
			<TableBody>
				{#each rows as row, i (`${row.customer.id}-${i}`)}
					{@const r = row.result}
					{@const n = r ? resultCounts(r) : null}
					<TableRow>
						<TableCell>
							{#if r}
								<a class="font-medium hover:underline" href="/case/{encodeURIComponent(row.customer.id)}"
									>{row.customer.name}</a
								>
							{:else}
								<span class="font-medium">{row.customer.name}</span>
							{/if}
						</TableCell>
						<TableCell class="text-sm text-muted-foreground">
							{#if row.customer.type === 'company'}<Badge size="sm" variant="outline">Company</Badge>{:else}{row.customer
									.title ?? 'Officer'}{/if}
						</TableCell>
						<TableCell class="text-sm whitespace-normal text-muted-foreground"
							>{r?.profile?.location.raw ?? (row.customer.type === 'company' ? 'Company record' : '')}</TableCell
						>
						<TableCell class="text-right font-mono tabular-nums whitespace-nowrap">
							{#if n}{n.alerts}{#if n.alerts}<span class="text-xs text-muted-foreground"> · {n.ruledOut} out</span>{/if}{:else}·{/if}
						</TableCell>
						<TableCell class="text-sm whitespace-normal text-muted-foreground">{r ? whyLine(r) : ''}</TableCell>
						<TableCell>
							{#if r}
								{@const risk = assessRisk(r)}
								<span
									class="text-sm font-medium"
									class:text-destructive={risk.rating === 'high' || risk.rating === 'prohibited'}
									class:text-warning-strong={risk.rating === 'medium'}>{RATING_LABEL[risk.rating]}</span
								>
							{/if}
						</TableCell>
						<TableCell>
							{#if r}<VerdictBadge verdict={r.overall} />{:else if row.status === 'running'}<span
									class="text-sm text-muted-foreground">Screening…</span
								>{:else if row.status === 'error'}<span class="text-sm text-destructive">Failed</span>{:else}<span
									class="text-sm text-muted-foreground">Queued</span
								>{/if}
						</TableCell>
					</TableRow>
				{/each}
			</TableBody>
		</Table>
	{/if}
	{#if unverified.length}
		<section class="flex flex-col gap-2">
			<h2 class="text-lg font-semibold">Unverified role claims</h2>
			<p class="max-w-3xl text-sm text-pretty text-muted-foreground">
				These profiles claim a role at this company but fail officer verification (no current role there, or based outside
				the company's country). They are listed for review and excluded from the decision.
			</p>
			<ul class="flex flex-col gap-1.5 text-sm">
				{#each unverified as u}
					<li>
						{#if u.profileUrl}<a class="font-medium hover:underline" href={u.profileUrl} target="_blank" rel="noreferrer"
								>{u.name} ↗</a
							>{:else}<span class="font-medium">{u.name}</span>{/if}
						<span class="text-muted-foreground">· {u.title ?? 'no title'} · {u.reason}</span>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</div>
