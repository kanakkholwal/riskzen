<script lang="ts">
import '@xyflow/svelte/dist/style.css';
import { Background, Controls, type Edge, MarkerType, type Node, SvelteFlow } from '@xyflow/svelte';
import { mode } from 'mode-watcher';
import ArchNode, { type ArchData } from '#lib/components/architecture/arch-node.svelte';

const nodeTypes = { arch: ArchNode };
const COL = [0, 300, 600, 900];

const n = (id: string, x: number, y: number, data: ArchData): Node<ArchData> => ({
	id,
	type: 'arch',
	position: { x, y },
	data,
	draggable: data.kind !== 'lane',
	selectable: false
});

let nodes = $state.raw<Node<ArchData>[]>([
	n('lane-1', COL[0], -70, { kind: 'lane', title: 'Browser' }),
	n('lane-2', COL[1], -70, { kind: 'lane', title: 'Cloudflare Worker' }),
	n('lane-3', COL[2], -70, { kind: 'lane', title: 'Screening pipeline (rules)' }),
	n('lane-4', COL[3], -70, { kind: 'lane', title: 'Data and models' }),

	n('pages', COL[0], 0, {
		kind: 'client',
		eyebrow: 'SvelteKit UI',
		title: 'Analyst console',
		items: ['Customers, cases, KYB, evals', 'Evidence with sources', 'CRR and memos']
	}),
	n('runner', COL[0], 170, {
		kind: 'client',
		eyebrow: 'App-wide',
		title: 'Screening runner',
		items: ['Survives navigation', 'Resumes after reload', 'Updates every page']
	}),
	n('agent', COL[0], 360, {
		kind: 'agent',
		eyebrow: 'External caller',
		title: 'Payments agent',
		items: ['Screens a payee before paying', 'Gets proceed, hold or block']
	}),

	n('jobs', COL[1], 0, {
		kind: 'route',
		eyebrow: 'API',
		title: 'Job queue',
		items: ['/api/jobs enqueue, resume', '/api/jobs/next claim one']
	}),
	n('routes', COL[1], 170, {
		kind: 'route',
		eyebrow: 'API',
		title: 'Case and KYB',
		items: ['/api/screen', '/api/kyb/start', '/api/str (PO memo)']
	}),
	n('counterparty', COL[1], 360, {
		kind: 'route',
		eyebrow: 'API',
		title: 'Payment screening',
		items: ['/api/counterparty', 'Reasons with sources']
	}),

	n('match', COL[2], 0, {
		kind: 'module',
		eyebrow: 'Step 1',
		title: 'Potential matches',
		items: ['Transliteration, phonetic keys', 'Surname and initials guards']
	}),
	n('resolve', COL[2], 150, {
		kind: 'module',
		eyebrow: 'Step 2',
		title: 'Identity resolution',
		items: ['Exact-mode person search', 'Declared employer cross-check']
	}),
	n('decide', COL[2], 300, {
		kind: 'module',
		eyebrow: 'Step 3',
		title: 'Discount on hard evidence',
		items: ['Birth year, entity type', 'Career vs public office']
	}),
	n('media', COL[2], 450, {
		kind: 'module',
		eyebrow: 'Step 4',
		title: 'Adverse media weight',
		items: ['Stage × role × source', '× corroboration ≥ 0.35']
	}),
	n('risk', COL[2], 600, {
		kind: 'module',
		eyebrow: 'Step 5',
		title: 'CRR and payment decision',
		items: ['RBI risk categorisation', 'Block needs corroboration']
	}),

	n('crustdata', COL[3], 60, {
		kind: 'external',
		eyebrow: 'Crustdata · 5 requests a minute',
		title: 'People, companies, web',
		items: ['Person search and enrich', 'Company identify and enrich', 'Web search and page fetch']
	}),
	n('minimax', COL[3], 300, {
		kind: 'external',
		eyebrow: 'MiniMax via AI SDK',
		title: 'Reads, never decides',
		items: ["Customer's role and legal stage", 'PO memo grounds']
	}),
	n('lists', COL[3], 470, {
		kind: 'external',
		eyebrow: 'Loaded offline',
		title: 'OpenSanctions and FATF',
		items: ['172k sanctions and PEP entities', 'FATF lists, 30 Oct 2026']
	}),

	n('d1', COL[1], 560, {
		kind: 'store',
		eyebrow: 'Cloudflare D1 · Drizzle',
		title: 'State',
		items: ['entities, name_keys', 'jobs, screenings', 'api_cache (every call)']
	})
]);

const e = (
	id: string,
	source: string,
	target: string,
	label = '',
	animated = false,
	extra: Partial<Edge> = {}
): Edge => ({
	id,
	source,
	target,
	label,
	animated,
	type: 'smoothstep',
	markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14 },
	...extra
});
const down = { sourceHandle: 'bottom', targetHandle: 'top' };

let edges = $state.raw<Edge[]>([
	e('pages-runner', 'pages', 'runner', 'enqueue', false, down),
	e('runner-jobs', 'runner', 'jobs', 'claim', true),
	e('pages-routes', 'pages', 'routes', 'actions'),
	e('agent-cp', 'agent', 'counterparty', 'before paying', true),
	e('jobs-match', 'jobs', 'match', 'screen'),
	e('routes-resolve', 'routes', 'resolve', 'KYB roster'),
	e('cp-risk', 'counterparty', 'risk', 'roll up'),
	e('match-resolve', 'match', 'resolve', 'on a hit', false, down),
	e('resolve-decide', 'resolve', 'decide', '', false, down),
	e('decide-media', 'decide', 'media', '', false, down),
	e('media-risk', 'media', 'risk', '', false, down),
	e('resolve-crust', 'resolve', 'crustdata', 'identity', true),
	e('media-crust', 'media', 'crustdata', 'news, pages', true),
	e('media-minimax', 'media', 'minimax', 'tag'),
	e('match-lists', 'match', 'lists', 'seeded', false, { style: 'stroke-dasharray: 4 4' }),
	e('risk-d1', 'risk', 'd1', 'results')
]);

const legend = [
	{ dot: 'bg-primary', label: 'Browser' },
	{ dot: 'bg-foreground', label: 'Worker routes' },
	{ dot: 'bg-success', label: 'Pipeline, pure rules' },
	{ dot: 'bg-warning', label: 'External data and models' },
	{ dot: 'bg-muted-foreground', label: 'Storage' },
	{ dot: 'bg-destructive', label: 'External agent' }
];
const decisions = [
	'A potential match is discounted only on a hard contradiction; country alone never discounts.',
	'Person lookup runs only after a potential match, to respect 5 requests a minute.',
	'The LLM tags articles; their weight, the risk rating and every decision are computed in code.',
	'Block needs a near-exact sanctions match corroborated by birth year or country.',
	'Jobs are claimed with one UPDATE, so workers never screen a customer twice.',
	'Deployed, a Cloudflare Queue consumer would replace the browser pump.'
];
</script>

<svelte:head><title>Architecture · RiskZen</title></svelte:head>

<div class="flex flex-col gap-6 px-6 py-6">
	<header>
		<h1 class="text-2xl font-semibold tracking-tight">Architecture</h1>
		<p class="max-w-3xl text-sm text-pretty text-muted-foreground">
			One SvelteKit app on Cloudflare Workers. Rules make every screening decision; the LLM only reads articles and drafts
			prose. Every external call is cached in D1, and screening runs on a durable queue.
		</p>
	</header>

	<div class="flow h-[760px] overflow-hidden rounded-xl bg-card">
		<SvelteFlow
			bind:nodes
			bind:edges
			{nodeTypes}
			forceColorMode={mode.current ?? 'light'}
			fitView
			fitViewOptions={{ padding: 0.06 }}
			nodesConnectable={false}
			elementsSelectable={false}
			minZoom={0.4}
			proOptions={{ hideAttribution: true }}
		>
			<Background gap={24} size={1.2} />
			<Controls showLock={false} />
		</SvelteFlow>
	</div>

	<div class="grid gap-4 md:grid-cols-[280px_minmax(0,1fr)]">
		<section class="rounded-xl bg-card p-4 text-sm">
			<h2 class="font-medium">Lanes</h2>
			<ul class="mt-2 flex flex-col gap-1.5">
				{#each legend as l}
					<li class="flex items-center gap-2"><span class="size-2 rounded-full {l.dot}"></span>{l.label}</li>
				{/each}
			</ul>
		</section>
		<section class="rounded-xl bg-card p-4 text-sm">
			<h2 class="font-medium">Design decisions</h2>
			<ul class="mt-2 grid gap-x-6 gap-y-1.5 text-muted-foreground md:grid-cols-2">
				{#each decisions as d}<li>{d}</li>{/each}
			</ul>
			<p class="mt-3 text-xs text-muted-foreground">
				Every threshold is explained on <a class="text-primary hover:underline" href="/methodology">Methodology</a>.
			</p>
		</section>
	</div>
</div>

<style>
	/* Svelte Flow reads these variables; mapping them to our tokens makes it follow light and dark mode. */
	.flow :global(.svelte-flow) {
		--xy-background-color: transparent;
		--xy-background-pattern-color: color-mix(in oklab, var(--foreground) 14%, transparent);
		--xy-edge-stroke: color-mix(in oklab, var(--muted-foreground) 70%, transparent);
		--xy-edge-stroke-width: 1.25;
		--xy-edge-label-background-color: var(--card);
		--xy-edge-label-color: var(--muted-foreground);
		--xy-node-background-color: transparent;
		--xy-node-border: none;
		--xy-node-boxshadow-hover: none;
		--xy-controls-button-background-color: var(--popover);
		--xy-controls-button-background-color-hover: var(--accent);
		--xy-controls-button-color: var(--foreground);
		--xy-controls-button-border-color: transparent;
		--xy-controls-box-shadow: var(--overlay-shadow);
		font-family: var(--font-body);
	}
	.flow :global(.svelte-flow__edge-text) {
		font-size: 10px;
	}
	.flow :global(.svelte-flow__edge.animated path) {
		stroke: var(--primary);
	}
	.flow :global(.svelte-flow__controls) {
		border-radius: 10px;
		overflow: hidden;
	}
</style>
