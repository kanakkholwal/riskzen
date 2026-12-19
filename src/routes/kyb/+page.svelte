<script lang="ts">
import { Button } from '#lib/components/ui/button/index.ts';
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow
} from '#lib/components/ui/table/index.ts';
import { goto } from '$app/navigation';
import type { PageProps } from './$types';

let { data }: PageProps = $props();
let domain = $state('');
const examples = ['razorpay.com', 'cashfree.com', 'myntra.com', 'zerodha.com'];
const tally = $derived({
	proceed: data.companies.filter((c) => !c.incomplete && c.decision === 'proceed').length,
	hold: data.companies.filter((c) => !c.incomplete && c.decision === 'hold').length,
	block: data.companies.filter((c) => !c.incomplete && c.decision === 'block').length,
	officers: data.companies.reduce((n, c) => n + c.officers, 0)
});
const decisionStyle = {
	proceed: 'bg-success/12 text-success-strong',
	hold: 'bg-warning/15 text-warning-strong',
	block: 'bg-destructive/10 text-destructive'
};

function submit(event: SubmitEvent) {
	event.preventDefault();
	const d = domain.trim();
	if (d) goto(`/kyb/${encodeURIComponent(d)}`);
}
</script>

<svelte:head><title>Companies · RiskZen</title></svelte:head>

<div class="flex flex-col gap-6 px-6 py-6">
	<header class="flex flex-wrap items-end justify-between gap-4">
		<div>
			<h1 class="text-2xl font-semibold tracking-tight">Companies (KYB)</h1>
			<p class="max-w-2xl text-sm text-pretty text-muted-foreground">
				A company and every verified officer, screened and rolled up to one decision an agent can act on.
			</p>
		</div>
		<form class="flex w-full max-w-md gap-2" onsubmit={submit}>
			<label class="sr-only" for="domain">Company domain</label>
			<input
				id="domain"
				bind:value={domain}
				placeholder="company.com"
				autocomplete="off"
				spellcheck="false"
				class="h-9 flex-1 rounded-lg bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
			/>
			<Button type="submit" disabled={!domain.trim()}>Screen company</Button>
		</form>
	</header>

	<section aria-label="Summary" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
		<div class="rounded-xl bg-card p-4">
			<p class="text-sm text-muted-foreground">Companies screened</p>
			<p class="font-mono text-3xl font-semibold tabular-nums">{data.companies.length}</p>
			<p class="text-xs text-muted-foreground">{tally.officers} directors and KMP verified</p>
		</div>
		<div class="rounded-xl bg-card p-4">
			<p class="text-sm text-muted-foreground">Proceed</p>
			<p class="font-mono text-3xl font-semibold text-success-strong tabular-nums">{tally.proceed}</p>
			<p class="text-xs text-muted-foreground">safe to pay or contract</p>
		</div>
		<div class="rounded-xl bg-card p-4">
			<p class="text-sm text-muted-foreground">Hold</p>
			<p class="font-mono text-3xl font-semibold text-warning-strong tabular-nums">{tally.hold}</p>
			<p class="text-xs text-muted-foreground">PEP, adverse media or open match</p>
		</div>
		<div class="rounded-xl bg-card p-4">
			<p class="text-sm text-muted-foreground">Block</p>
			<p class="font-mono text-3xl font-semibold text-destructive tabular-nums">{tally.block}</p>
			<p class="text-xs text-muted-foreground">near-exact open sanctions match</p>
		</div>
	</section>

	<div class="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
		<section aria-label="Screened companies" class="flex flex-col gap-3">
			{#if data.companies.length}
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Company</TableHead>
							<TableHead class="text-right">Directors and KMP</TableHead>
							<TableHead class="text-right">Escalated</TableHead>
							<TableHead class="text-right">Live PEPs</TableHead>
							<TableHead class="text-right">Adverse media</TableHead>
							<TableHead>Decision</TableHead>
							<TableHead class="w-[34%]">Main reason</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{#each data.companies as c (c.domain)}
							<TableRow class="cursor-pointer align-top" onclick={() => goto(`/kyb/${encodeURIComponent(c.domain)}`)}>
								<TableCell>
									<a class="font-medium hover:underline" href="/kyb/{encodeURIComponent(c.domain)}">{c.name}</a>
									<p class="font-mono text-xs text-muted-foreground">{c.domain}</p>
								</TableCell>
								<TableCell class="text-right font-mono tabular-nums">{c.officers}</TableCell>
								<TableCell class="text-right font-mono tabular-nums">{c.escalated}</TableCell>
								<TableCell class="text-right font-mono tabular-nums">{c.livePeps}</TableCell>
								<TableCell class="text-right font-mono tabular-nums">{c.adverseMedia}</TableCell>
								<TableCell>
									{#if c.inProgress}
										<span class="flex items-center gap-1.5 text-sm text-muted-foreground"
											><span class="size-2 animate-pulse rounded-full bg-primary"></span>Screening…</span
										>
									{:else if c.incomplete}
										<span class="rounded-md bg-muted px-2 py-0.5 text-sm font-medium text-muted-foreground">Incomplete</span>
									{:else}
										<span class="rounded-md px-2 py-0.5 text-sm font-medium capitalize {decisionStyle[c.decision]}"
											>{c.decision}</span
										>
									{/if}
								</TableCell>
								<TableCell class="text-sm whitespace-normal text-muted-foreground">{c.topReason}</TableCell>
							</TableRow>
						{/each}
					</TableBody>
				</Table>
			{:else}
				<p class="text-sm text-muted-foreground">No companies screened yet. Enter a domain above.</p>
			{/if}
			<div class="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
				Try:
				{#each examples as example}
					<a class="font-mono text-foreground hover:underline" href="/kyb/{example}">{example}</a>
				{/each}
			</div>
		</section>

		<aside class="flex flex-col gap-4">
			<section class="rounded-xl bg-card p-4 text-sm">
				<h2 class="font-semibold">Payment screening API</h2>
				<p class="text-muted-foreground">A payments or procurement agent calls this before it pays:</p>
				<pre class="mt-2 overflow-x-auto rounded-lg bg-background p-3 font-mono text-xs leading-relaxed">POST /api/counterparty
{`{ "domain": "acme.com",
  "amount": 250000,
  "currency": "INR" }`}

→ {`{ "decision": "hold",
    "reasons": ["…"],
    "evidence": [{ "source", "case" }] }`}</pre>
			</section>
			<section class="rounded-xl bg-card p-4 text-sm">
				<h2 class="font-semibold">How officers are verified</h2>
				<ul class="mt-1 flex list-disc flex-col gap-1 pl-4 text-muted-foreground">
					<li>Founders, CXOs and decision makers from Crustdata company data</li>
					<li>Counted only with a current role at the company and a location in its country</li>
					<li>Self-declared roles elsewhere are listed as unverified and kept out of the decision</li>
					<li>Block needs a near-exact open sanctions match; anything weaker holds for a human</li>
				</ul>
			</section>
		</aside>
	</div>
</div>
