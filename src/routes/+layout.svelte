<script lang="ts">
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import './layout.css';
import { ModeWatcher, mode, toggleMode } from 'mode-watcher';
import { onMount } from 'svelte';
import favicon from '#lib/assets/favicon.svg';
import { runner } from '#lib/jobs.svelte.ts';
import { page } from '$app/state';
import type { LayoutProps } from './$types';

let { children }: LayoutProps = $props();

onMount(() => {
	void runner.resume();
});

const nav = [
	{ href: '/', label: 'Customers', match: (p: string) => p === '/' || p.startsWith('/case') },
	{ href: '/kyb', label: 'Companies (KYB)', match: (p: string) => p.startsWith('/kyb') },
	{ href: '/evals', label: 'Evals', match: (p: string) => p.startsWith('/evals') },
	{ href: '/methodology', label: 'Methodology', match: (p: string) => p.startsWith('/methodology') },
	{ href: '/architecture', label: 'Architecture', match: (p: string) => p.startsWith('/architecture') }
];
</script>

<ModeWatcher />

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<div class="grid min-h-dvh lg:grid-cols-[232px_minmax(0,1fr)]">
	<aside class="hidden flex-col gap-6 bg-card px-4 py-5 lg:flex">
		<a href="/" class="flex items-baseline gap-2 px-2">
			<span class="text-lg font-semibold tracking-tight">RiskZen</span>
			<span class="text-xs text-muted-foreground">screening</span>
		</a>
		<nav aria-label="Main" class="flex flex-col gap-0.5">
			{#each nav as item}
				{@const active = item.match(page.url.pathname)}
				<a
					href={item.href}
					aria-current={active ? 'page' : undefined}
					class="rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-accent {active
						? 'bg-accent font-medium text-foreground'
						: 'text-muted-foreground'}">{item.label}</a
				>
			{/each}
		</nav>
		{#if runner.remaining}
			<div class="mt-auto flex items-center gap-2 rounded-lg bg-background px-2 py-1.5 text-xs" role="status">
				<span class="size-2 animate-pulse rounded-full bg-primary"></span>
				Screening · <span class="font-mono tabular-nums">{runner.remaining}</span> left
			</div>
		{/if}
		<button
			type="button"
			onclick={toggleMode}
			class="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-muted-foreground transition-colors hover:bg-accent"
			class:mt-auto={!runner.remaining}
			aria-label="Switch to {mode.current === 'dark' ? 'light' : 'dark'} theme"
		>
			<span class="size-3 rounded-full border border-current {mode.current === 'dark' ? 'bg-current' : ''}"></span>
			{mode.current === 'dark' ? 'Dark' : 'Light'} theme
		</button>
		<p class="px-2 text-xs text-pretty text-muted-foreground">
			Lists: OpenSanctions (CC BY-NC 4.0). Identity, careers and news: Crustdata. Media tagging: MiniMax.
		</p>
	</aside>

	<div class="flex min-w-0 flex-col">
		<header class="flex h-14 items-center gap-3 border-b border-border px-6 lg:hidden">
			<a href="/" class="font-semibold tracking-tight">RiskZen</a>
			{#if runner.remaining}<span class="text-xs text-muted-foreground" role="status">Screening · {runner.remaining} left</span>{/if}
			<nav aria-label="Main" class="flex gap-3 text-sm">
				{#each nav as item}<a href={item.href} class="text-muted-foreground hover:text-foreground">{item.label}</a>{/each}
			</nav>
		</header>
		{@render children()}
	</div>
</div>
