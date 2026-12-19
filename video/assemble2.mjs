// The 3-minute cut: problem and solution slides, how it works, real product footage, close.
// Slide build states crossfade inside a segment; segments crossfade into out/riskzen-demo.mp4.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync } from 'node:fs';

mkdirSync('seg2', { recursive: true });
const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
// Explicit BT.709 limited range at every stage; untagged inputs drift green through xfade.
const tags = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
const enc = ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-r', '30', '-crf', '17', '-preset', 'medium', ...tags];
const to709 = 'scale=1920:1080:out_color_matrix=bt709:out_range=tv,format=yuv420p';

/** Crossfades a list of [file, seconds] (images or mp4) into one mp4; returns its duration. */
function chain(items, fade, out) {
	const inputs = items.flatMap(([f, d]) => (f.endsWith('.png') ? ['-loop', '1', '-t', String(d), '-i', f] : ['-i', f]));
	if (items.length === 1) {
		ff([...inputs, '-vf', to709, ...enc, out]);
		return items[0][1];
	}
	let filter = items.map((_, i) => `[${i}:v]${to709},settb=AVTB,fps=30[s${i}];`).join('');
	let last = '[s0]';
	let length = items[0][1];
	for (let i = 1; i < items.length; i++) {
		const o = i === items.length - 1 ? '[out]' : `[x${i}]`;
		filter += `${last}[s${i}]xfade=transition=fade:duration=${fade}:offset=${(length - fade).toFixed(3)}${o};`;
		length += items[i][1] - fade;
		last = o;
	}
	ff([...inputs, '-filter_complex', filter.replace(/;$/, ''), '-map', '[out]', ...enc, out]);
	return length;
}

const S = (name, ...secs) => secs.map((d, k) => [`frames/slides/${name}-${k}.png`, d]);
const slideSegs = {
	p1: S('p1', 2.2, 2.0, 2.0, 4.6),
	p2: S('p2', 4.0, 5.0),
	p3: S('p3', 1.8, 1.7, 1.7, 1.8, 3.6),
	s1: S('s1', 3.0, 1.6, 1.6, 1.6, 1.6, 1.6, 5.2),
	h1: S('h1', 2.2, 2.0, 2.0, 2.0, 2.0, 3.6),
	h2: S('h2', 2.4, 2.6, 4.2),
	h3: S('h3', 1.8, 1.6, 1.6, 1.6, 3.4),
	c1: S('c1', 7.0)
};
const durations = {};
for (const [name, items] of Object.entries(slideSegs)) durations[name] = chain(items, 0.3, `seg2/${name}.mp4`);
for (const shot of readdirSync('frames/product')) {
	ff(['-framerate', '30', '-i', `frames/product/${shot}/%05d.jpg`, '-vf', to709, ...enc, `seg2/${shot}.mp4`]);
	durations[shot] = readdirSync(`frames/product/${shot}`).length / 30;
}

const order = ['p1', 'p2', 'p3', 's1', 'h1', 'h2', 'h3', 'g-architecture', 'a-dashboard', 'b-c001', 'c-harshil', 'd-kyb', 'e-razorpay', 'f-myntra', 'c1'];
const FADE = 0.45;
const total = chain(
	order.map((n) => [`seg2/${n}.mp4`, durations[n]]),
	FADE,
	'seg2/all.mp4'
);
ff(['-i', 'seg2/all.mp4', '-vf', `fade=t=in:st=0:d=0.5:color=white,fade=t=out:st=${(total - 0.7).toFixed(2)}:d=0.7:color=white,${to709}`, ...enc, '-movflags', '+faststart', 'out/riskzen-demo.mp4']);
let t = 0;
console.log(order.map((n) => { const s = `${n} ${t.toFixed(1)}`; t += durations[n] - FADE; return s; }).join(' | '), `| total ${total.toFixed(1)}s`);
