// Encodes each captured shot, then joins them with 0.4s crossfades into out/riskzen-demo.mp4.
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

const FADE = 0.4;
const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
// Explicit BT.709 limited range at every stage; untagged JPEG input drifted green through xfade.
const tags = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
const enc = ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-r', '30', '-crf', '16', '-preset', 'medium', ...tags];
const to709 = 'scale=1920:1080:out_color_matrix=bt709:out_range=tv,format=yuv420p';
const shots = [
	['01-title', 6],
	['02-dashboard'],
	['03-c001'],
	['04-harshil'],
	['05-kyb'],
	['06-razorpay'],
	['07-myntra'],
	['08-architecture'],
	['09-close', 6]
];
const durations = [];
for (const [name, still] of shots) {
	if (still) {
		ff(['-loop', '1', '-t', String(still), '-i', `frames/${name}.png`, '-vf', to709, ...enc, `seg/${name}.mp4`]);
		durations.push(still);
	} else {
		ff(['-framerate', '30', '-i', `frames/${name}/%05d.jpg`, '-vf', to709, ...enc, `seg/${name}.mp4`]);
		durations.push(readdirSync(`frames/${name}`).length / 30);
	}
}
const inputs = shots.flatMap(([name]) => ['-i', `seg/${name}.mp4`]);
let filter = '';
let last = '[0:v]';
let length = durations[0];
for (let i = 1; i < shots.length; i++) {
	const out = i === shots.length - 1 ? '[x]' : `[v${i}]`;
	filter += `${last}[${i}:v]xfade=transition=fade:duration=${FADE}:offset=${(length - FADE).toFixed(3)}${out};`;
	length += durations[i] - FADE;
	last = out;
}
filter += `[x]fade=t=in:st=0:d=0.5:color=white,fade=t=out:st=${(length - 0.6).toFixed(3)}:d=0.6:color=white[final]`;
ff([...inputs, '-filter_complex', filter, '-map', '[final]', ...enc, '-movflags', '+faststart', 'out/riskzen-demo.mp4']);
let t = 0;
console.log(shots.map(([n], i) => { const s = `${n} ${t.toFixed(1)}`; t += durations[i] - FADE; return s; }).join(' | '), `| total ${length.toFixed(1)}s`);
