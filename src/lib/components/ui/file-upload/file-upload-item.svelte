<script lang="ts">
import type { HTMLLiAttributes } from 'svelte/elements';
import { cn } from '#lib/cn.js';
import Button from '#lib/components/ui/button/button.svelte';
import Progress from '#lib/components/ui/progress/progress.svelte';
import { transitionMs } from '#lib/motion.js';
import { fileUploadState } from './context';
import { fileMeta, statusLabel, type UploadFile } from './core';
import {
	FILE_GLYPHS,
	FILE_SHEET,
	FILE_UPLOAD_ACTION_SIZE,
	FILE_UPLOAD_PROGRESS_SIZE,
	fileKind,
	fileLabel,
	fileUpload
} from './variants';

let {
	file: item,
	onRemove,
	onRetry,
	class: classProp,
	...rest
}: Omit<HTMLLiAttributes, 'children'> & {
	file: UploadFile;
	/** Shows a remove action; the row folds shut before this runs. */
	onRemove?: () => void;
	/** Shows a retry action on a failed upload. */
	onRetry?: () => void;
} = $props();

const ctx = fileUploadState('FileUploadItem');
const s = $derived(fileUpload({ variant: ctx.variant, size: ctx.size, status: item.status }));
const name = $derived(item.file.name);
const preview = $derived(ctx.previews[item.id]);
const clamped = $derived(Math.min(100, Math.max(0, item.progress)));
const done = $derived(item.status === 'done');
const glyph = $derived(FILE_GLYPHS[fileKind(name, item.file.type)]);
const meta = $derived(fileMeta(item, fileLabel(name, item.file.type), ctx.labels));
let root = $state<HTMLLIElement>();
let leaving = $state(false);

// Removal waits for the fold, then hands back; under reduced motion it runs at once.
$effect(() => {
	if (!leaving) return;
	const ms = root ? transitionMs(root) : 0;
	const timer = setTimeout(() => onRemove?.(), ms);
	return () => clearTimeout(timer);
});
</script>

<li
	bind:this={root}
	{...rest}
	data-slot="file-upload-item"
	data-status={item.status}
	data-leaving={leaving}
	class={cn(s.item(), classProp)}
>
	<!-- The clip folds to 0; the row's own padding could not. -->
	<div class="min-h-0 overflow-hidden">
		<div class={s.row()}>
			<span aria-hidden="true" class={s.thumb()}>
				{#if preview}
					<img src={preview} alt="" class={s.thumbImage()} />
				{:else}
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
						<path d={FILE_SHEET} />
						{#if glyph}<path d={glyph} />{/if}
					</svg>
				{/if}
			</span>
			<div class={s.body()}>
				<div class={s.line()}>
					<span class={s.name()} title={name}>{name}</span>
					{#if item.status === "uploading"}
						<span class={s.percent()}>{Math.round(clamped)}%</span>
					{:else}
						<span class={s.status()}>
							{#key item.status}
								<span class="file-status-in grid place-items-center">
									<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
										{#if item.status === "done"}
											<circle cx="12" cy="12" r="10" />
											<path d="m9 12 2 2 4-4" />
										{:else if item.status === "error"}
											<circle cx="12" cy="12" r="10" />
											<path d="M12 8v4M12 16h.01" />
										{:else}
											<circle cx="12" cy="12" r="10" />
											<path d="M12 7v5l3 2" />
										{/if}
									</svg>
								</span>
							{/key}
							<span class="sr-only">{ctx.labels[statusLabel(item.status)]}</span>
						</span>
					{/if}
				</div>
				<div class={s.progress()}>
					<Progress
						value={done ? 100 : clamped}
						size={FILE_UPLOAD_PROGRESS_SIZE[ctx.size]}
						tone={done ? "success" : "default"}
						label="{name}, {ctx.labels[statusLabel(item.status)]}"
					/>
				</div>
				<span class={s.meta()}>{meta}</span>
			</div>
			{#if onRetry || onRemove}
				<span class={s.actions()}>
					{#if item.status === "error" && onRetry}
						<Button variant="ghost" size={FILE_UPLOAD_ACTION_SIZE[ctx.size]} roundness="full" aria-label="{ctx.labels.retry} {name}" onclick={() => onRetry?.()}>
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
								<path d="M20 11A8.1 8.1 0 0 0 4.5 9M4 5v4h4" />
								<path d="M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4" />
							</svg>
						</Button>
					{/if}
					{#if onRemove}
						<Button variant="ghost" size={FILE_UPLOAD_ACTION_SIZE[ctx.size]} roundness="full" aria-label="{ctx.labels.remove} {name}" disabled={leaving} onclick={() => (leaving = true)}>
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
								<path d="M18 6 6 18M6 6l12 12" />
							</svg>
						</Button>
					{/if}
				</span>
			{/if}
		</div>
	</div>
</li>
