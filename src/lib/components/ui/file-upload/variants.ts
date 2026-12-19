import { tv, type VariantProps } from 'tailwind-variants';
import { type ButtonSize, button } from '#lib/components/ui/button/variants.js';
import type { ProgressSize } from '#lib/components/ui/progress/variants.js';

export const fileUpload = tv({
	slots: {
		root: 'flex w-full min-w-0 flex-col gap-3',
		zone: [
			'group/zone relative isolate flex w-full cursor-pointer overflow-hidden border border-border border-dashed bg-transparent outline-none [--drop-x:50%] [--drop-y:50%]',
			'transition-[border-color,background-color,min-height,padding,scale] duration-(--duration-base) ease-(--ease-ui-out) active:scale-[var(--press-scale-lg)] motion-reduce:transition-none',
			'hover:bg-foreground/[0.03] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
			// Dragging, the zone sags a little and a lit spot follows the pointer under the content.
			'data-[dragging=true]:scale-[0.985] motion-reduce:data-[dragging=true]:scale-100 data-[dragging=true]:border-foreground data-[dragging=true]:bg-foreground/[0.03]',
			'before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[radial-gradient(circle_at_var(--drop-x)_var(--drop-y),color-mix(in_oklch,var(--primary)_16%,transparent),transparent_55%)] before:opacity-0 before:transition-opacity before:duration-(--duration-fast) data-[dragging=true]:before:opacity-100',
			'disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
			// A refused drop shakes the zone, the same shake InputOTP uses; an accepted one lands (motion.css).
			'data-[nudge=true]:animate-[otp-shake_240ms_var(--ease-ui-out)] data-[landed=true]:animate-[file-drop-land_460ms_var(--ease-ui-out)] motion-reduce:animate-none'
		],
		// The ring a landed drop sends out from where it hit, sized to reach every corner.
		zoneRing:
			'pointer-events-none absolute top-(--drop-y) left-(--drop-x) -z-10 aspect-square w-[260%] -translate-1/2 rounded-full border-2 border-primary/50 opacity-0 group-data-[landed=true]/zone:animate-[file-drop-ring_640ms_var(--ease-ui-out)] motion-reduce:animate-none',
		zoneIcon: [
			'grid shrink-0 place-items-center rounded-xl bg-muted text-foreground',
			'transition-[translate,width,height] duration-(--duration-fast) ease-(--ease-ui-out) motion-reduce:transition-none',
			'group-data-[dragging=true]/zone:-translate-y-0.5'
		],
		zoneCopy: 'min-w-0',
		zoneTitle: 'block font-medium text-foreground',
		zoneHint: 'block text-muted-foreground text-xs',
		zoneBrowse: 'pointer-events-none shrink-0',
		list: 'flex flex-col gap-2',
		// "3 files" and an optional Clear all, above the rows.
		listHeader: 'flex items-center justify-between gap-3 text-muted-foreground',
		// A row arrives from 8px below as it opens from 0fr, and leaves 6px up as it folds back.
		item: [
			'grid grid-rows-[1fr] transition-[grid-template-rows,opacity,translate] duration-(--duration-base) ease-(--ease-ui-out) starting:translate-y-2 starting:grid-rows-[0fr] starting:opacity-0',
			'data-[leaving=true]:-translate-y-1.5 data-[leaving=true]:grid-rows-[0fr] data-[leaving=true]:opacity-0 data-[leaving=true]:duration-(--duration-fast) motion-reduce:transition-none'
		],
		// Rows separate by a surface step, not an edge; the thumb takes its own step inside it.
		row: 'relative flex min-w-0 items-center overflow-hidden bg-muted/60',
		thumb:
			'grid shrink-0 place-items-center overflow-hidden rounded-xl bg-background text-muted-foreground dark:bg-muted',
		thumbImage: 'size-full object-cover',
		// Name and percent, then the bar, then "2.4 MB of 3.2 MB".
		body: 'flex min-w-0 flex-1 flex-col',
		line: 'flex items-center justify-between gap-3',
		name: 'block min-w-0 truncate font-medium text-foreground',
		percent: 'shrink-0 text-muted-foreground tabular-nums',
		meta: 'block text-muted-foreground',
		// Swap slot for the state: a clock, a check or a warning; uploading shows the percent instead.
		status:
			'grid shrink-0 place-items-center [&_svg]:transition-[opacity,translate] [&_svg]:duration-(--duration-fast) [&_svg]:ease-(--ease-ui-out) motion-reduce:[&_svg]:transition-none',
		progress: 'block',
		actions: 'flex shrink-0 items-center gap-0.5'
	},
	variants: {
		/** `default` frames zone, header and flat rows in one card; `inline` is a slim bar over separate rows. */
		variant: {
			default: {
				root: 'gap-0 rounded-2xl bg-card p-1',
				zone: 'border-0 bg-background',
				list: 'gap-0.5 px-1 pb-1',
				listHeader: 'px-2 pt-2.5 pb-1',
				row: 'bg-transparent'
			},
			inline: {}
		},
		size: {
			// A row matches the slim zone bar: same padding, gap and 32/36/44px round icon per size.
			sm: {
				root: 'rounded-xl',
				zone: 'rounded-xl',
				listHeader: 'text-xs',
				row: 'gap-2.5 rounded-xl p-2',
				thumb: 'size-8 [&_svg]:size-4',
				body: 'gap-1',
				name: 'text-xs',
				percent: 'text-2xs',
				meta: 'text-2xs',
				status: 'size-5 [&_svg]:size-3.5'
			},
			default: {
				root: 'rounded-2xl',
				zone: 'rounded-2xl',
				listHeader: 'text-sm',
				row: 'gap-3 rounded-2xl p-2.5',
				thumb: 'size-10 [&_svg]:size-4.5',
				body: 'gap-1.5',
				name: 'text-sm',
				percent: 'text-xs',
				meta: 'text-xs',
				status: 'size-5 [&_svg]:size-4'
			},
			lg: {
				root: 'rounded-3xl',
				zone: 'rounded-3xl',
				listHeader: 'text-sm',
				row: 'gap-3.5 rounded-3xl p-3',
				thumb: 'size-12 [&_svg]:size-5',
				body: 'gap-2',
				name: 'text-base',
				percent: 'text-sm',
				meta: 'text-sm',
				status: 'size-6 [&_svg]:size-4.5'
			}
		},
		/** The slim bar: `inline`, or a list at `compactAt`. One look however it got there. */
		compact: {
			false: {
				zone: 'flex-col items-center justify-center text-center',
				zoneCopy: 'max-w-xs',
				zoneHint: 'mt-1',
				zoneBrowse: 'underline decoration-foreground/30 underline-offset-4'
			},
			true: {
				zone: 'min-h-0 flex-row items-center text-left',
				zoneCopy: 'flex-1',
				zoneTitle: 'truncate',
				zoneHint: 'mt-0.5 truncate',
				zoneBrowse: 'capitalize'
			}
		},
		/** One file's state; the item reads it for its colours and its bar. */
		status: {
			queued: { status: 'text-muted-foreground', progress: 'hidden' },
			uploading: { status: 'text-foreground' },
			done: { status: 'text-success-strong' },
			error: {
				status: 'text-destructive',
				meta: 'text-destructive-strong',
				progress: 'hidden'
			}
		}
	},
	compoundVariants: [
		// Framed, the zone and rows are wells inside the card's 4px rim: its radius less the rim.
		{
			variant: 'default',
			size: 'sm',
			class: {
				zone: 'rounded-[calc(var(--radius-xl)-0.25rem)]',
				row: 'rounded-[calc(var(--radius-xl)-0.25rem)]'
			}
		},
		{
			variant: 'default',
			size: 'default',
			class: {
				zone: 'rounded-[calc(var(--radius-2xl)-0.25rem)]',
				row: 'rounded-[calc(var(--radius-2xl)-0.25rem)]'
			}
		},
		{
			variant: 'default',
			size: 'lg',
			class: {
				zone: 'rounded-[calc(var(--radius-3xl)-0.25rem)]',
				row: 'rounded-[calc(var(--radius-3xl)-0.25rem)]'
			}
		},
		// The roomy zone names Browse inside its title; the slim bar keeps it as a pill at the end.
		{
			size: 'sm',
			compact: false,
			class: {
				zone: 'min-h-40 gap-2.5 p-5',
				zoneIcon: 'size-10 [&_svg]:size-4.5',
				zoneTitle: 'text-sm'
			}
		},
		{
			size: 'default',
			compact: false,
			class: {
				zone: 'min-h-52 gap-3 p-7',
				zoneIcon: 'size-12 [&_svg]:size-5',
				zoneTitle: 'text-base'
			}
		},
		{
			size: 'lg',
			compact: false,
			class: {
				zone: 'min-h-64 gap-4 p-8',
				zoneIcon: 'size-14 [&_svg]:size-6',
				zoneTitle: 'text-lg',
				zoneHint: 'text-sm'
			}
		},
		{
			size: 'sm',
			compact: true,
			class: {
				zone: 'gap-2.5 p-2',
				zoneIcon: 'size-8 [&_svg]:size-4',
				zoneTitle: 'text-xs',
				zoneHint: 'text-2xs',
				zoneBrowse: button({ variant: 'outline', size: 'xs', roundness: 'full' })
			}
		},
		{
			size: 'default',
			compact: true,
			class: {
				zone: 'gap-3 p-2.5',
				zoneIcon: 'size-9 [&_svg]:size-4',
				zoneTitle: 'text-sm',
				zoneBrowse: button({ variant: 'outline', size: 'sm', roundness: 'full' })
			}
		},
		{
			size: 'lg',
			compact: true,
			class: {
				zone: 'gap-3.5 p-3',
				zoneIcon: 'size-11 [&_svg]:size-5',
				zoneTitle: 'text-sm',
				zoneBrowse: button({ variant: 'outline', size: 'default', roundness: 'full' })
			}
		}
	],
	defaultVariants: {
		variant: 'default',
		size: 'default',
		compact: false,
		status: 'queued'
	}
});

export type FileUploadVariant = NonNullable<VariantProps<typeof fileUpload>['variant']>;
export type FileUploadSize = NonNullable<VariantProps<typeof fileUpload>['size']>;
export type FileUploadStatus = NonNullable<VariantProps<typeof fileUpload>['status']>;

/** The registry parts a row composes, one step per size: remove/retry buttons and the bar. */
export const FILE_UPLOAD_ACTION_SIZE: Record<FileUploadSize, ButtonSize> = {
	sm: 'icon-xs',
	default: 'icon-sm',
	lg: 'icon'
};
export const FILE_UPLOAD_PROGRESS_SIZE: Record<FileUploadSize, ProgressSize> = {
	sm: 'sm',
	default: 'sm',
	lg: 'default'
};

/** Whether the zone shows as the slim bar; a drag always opens it back up. */
export function isCompactZone(
	variant: FileUploadVariant,
	files: number,
	dragging: boolean,
	compactAt?: number
): boolean {
	if (variant === 'inline') return true;
	return compactAt !== undefined && files >= compactAt && !dragging;
}

/** The kinds of file that get their own glyph on a row. */
export type FileKind = 'image' | 'video' | 'audio' | 'archive' | 'sheet' | 'text' | 'code' | 'file';

/** The glyph for a file, from its type and extension. */
export function fileKind(name: string, type: string): FileKind {
	const ext = name.includes('.') ? (name.split('.').pop() ?? '').toLowerCase() : '';
	if (type.startsWith('image/')) return 'image';
	if (type.startsWith('video/')) return 'video';
	if (type.startsWith('audio/')) return 'audio';
	if (type.includes('zip') || type.includes('compressed') || ['zip', 'rar', '7z', 'tar', 'gz'].includes(ext))
		return 'archive';
	if (type.includes('spreadsheet') || type.includes('excel') || ['csv', 'xls', 'xlsx'].includes(ext))
		return 'sheet';
	if (type.includes('pdf') || type.startsWith('text/') || ['pdf', 'doc', 'docx', 'md', 'txt'].includes(ext))
		return 'text';
	if (['css', 'html', 'js', 'jsx', 'json', 'mdx', 'ts', 'tsx', 'xml', 'yaml', 'yml'].includes(ext))
		return 'code';
	return 'file';
}

/** The upper-case extension that labels a row, falling back to the MIME subtype. */
export function fileLabel(name: string, type: string): string {
	const ext = name.includes('.') ? name.split('.').pop() : undefined;
	if (ext) return ext.toUpperCase();
	return type ? (type.split('/').pop() ?? 'FILE').toUpperCase() : 'FILE';
}

/** Inner strokes drawn over the shared sheet outline, on a 24px grid. */
export const FILE_GLYPHS: Record<FileKind, string> = {
	image: 'm8 18 3-3 2 2 3-3 2 2',
	video: 'm10 12 5 3-5 3z',
	audio:
		'M10 18v-6l5-1v6M10 18a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM15 17a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z',
	archive: 'M10 12h2M10 15h2M10 18h2',
	sheet: 'M8 13h8M8 17h8M12 11v8',
	text: 'M8 13h8M8 17h5',
	code: 'm10 13-2 2 2 2M14 13l2 2-2 2',
	file: ''
};

export const FILE_SHEET = 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6';
