<script lang="ts">
import type { Snippet } from 'svelte';
import type { HTMLButtonAttributes } from 'svelte/elements';
import { cn } from '#lib/cn.js';
import { fileUploadState } from './context';
import { aimAt } from './core';
import { fileUpload, isCompactZone } from './variants';

let {
	class: classProp,
	children,
	...rest
}: Omit<HTMLButtonAttributes, 'children'> & {
	/** Replaces the default icon, title and hint. */
	children?: Snippet;
} = $props();

const ctx = fileUploadState('FileUploadDropzone');
const compact = $derived(isCompactZone(ctx.variant, ctx.files.length, ctx.dragging, ctx.compactAt));
const s = $derived(fileUpload({ variant: ctx.variant, size: ctx.size, compact }));
let el = $state<HTMLButtonElement>();
$effect(() => ctx.setZone(el));
</script>

<button
	bind:this={el}
	type="button"
	data-slot="file-upload-dropzone"
	data-dragging={ctx.dragging}
	data-compact={compact}
	disabled={ctx.disabled}
	aria-describedby={ctx.hint ? ctx.hintId : undefined}
	class={cn(s.zone(), classProp)}
	onclick={(e) => {
		aimAt(e.currentTarget);
		ctx.browse();
	}}
	ondragenter={(e) => {
		e.preventDefault();
		ctx.setDragging(true);
	}}
	ondragover={(e) => {
		e.preventDefault();
		aimAt(e.currentTarget, e.clientX, e.clientY);
	}}
	ondragleave={(e) => {
		if (!e.currentTarget.contains(e.relatedTarget as Node | null)) ctx.setDragging(false);
	}}
	ondrop={(e) => {
		e.preventDefault();
		aimAt(e.currentTarget, e.clientX, e.clientY);
		ctx.setDragging(false);
		ctx.take(e.dataTransfer?.files);
	}}
	onpaste={(e) => {
		if (!e.clipboardData?.files.length) return;
		e.preventDefault();
		aimAt(e.currentTarget);
		ctx.take(e.clipboardData.files);
	}}
	{...rest}
>
	<span aria-hidden="true" class={s.zoneRing()}></span>
	{#if children}
		{@render children()}
	{:else}
		<span aria-hidden="true" class={s.zoneIcon()}>
			<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
				<path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
				<path d="M12 12v9" />
				<path d="m16 16-4-4-4 4" />
			</svg>
		</span>
		<span class={s.zoneCopy()}>
			<span class={s.zoneTitle()}>
				{#if ctx.dragging}
					{ctx.labels.dropping}
				{:else if compact}
					{ctx.labels.title}
				{:else}
					{ctx.labels.title} {ctx.labels.or} <span class={s.zoneBrowse()}>{ctx.labels.browse}</span>
				{/if}
			</span>
			{#if ctx.hint}<span id={ctx.hintId} class={s.zoneHint()}>{ctx.hint}</span>{/if}
		</span>
		{#if compact}<span aria-hidden="true" class={s.zoneBrowse()}>{ctx.labels.browse}</span>{/if}
	{/if}
</button>
