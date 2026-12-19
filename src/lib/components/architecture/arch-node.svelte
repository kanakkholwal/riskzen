<script lang="ts">
import { Handle, type NodeProps, Position } from '@xyflow/svelte';

export type ArchKind = 'client' | 'route' | 'module' | 'external' | 'store' | 'agent' | 'lane';
export interface ArchData extends Record<string, unknown> {
	title: string;
	eyebrow?: string;
	items?: string[];
	kind: ArchKind;
}

let { data }: NodeProps & { data: ArchData } = $props();

const dot: Record<Exclude<ArchKind, 'lane'>, string> = {
	client: 'bg-primary',
	route: 'bg-foreground',
	module: 'bg-success',
	external: 'bg-warning',
	store: 'bg-muted-foreground',
	agent: 'bg-destructive'
};
</script>

{#if data.kind === 'lane'}
	<p class="w-56 text-xs font-medium tracking-wide text-muted-foreground uppercase">{data.title}</p>
{:else}
	<div class="w-56 rounded-xl bg-popover p-3 text-popover-foreground shadow-(--overlay-shadow)">
		<Handle type="target" position={Position.Left} />
		<Handle type="target" position={Position.Top} id="top" />
		{#if data.eyebrow}
			<p class="flex items-center gap-1.5 text-[11px] text-muted-foreground">
				<span class="size-1.5 rounded-full {dot[data.kind]}"></span>{data.eyebrow}
			</p>
		{/if}
		<p class="mt-1 text-sm leading-snug font-medium">{data.title}</p>
		{#if data.items?.length}
			<ul class="mt-2 flex flex-col gap-1 text-xs text-muted-foreground">
				{#each data.items as item}<li>{item}</li>{/each}
			</ul>
		{/if}
		<Handle type="source" position={Position.Right} />
		<Handle type="source" position={Position.Bottom} id="bottom" />
	</div>
{/if}

<style>
	div :global(.svelte-flow__handle) {
		opacity: 0;
	}
</style>
