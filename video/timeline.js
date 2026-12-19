// One root timeline, absolute seconds. Arrivals ease out, travel eases in and out (stageshow motion rules).
const ARRIVE = 'power3.out';
const TRAVEL = 'power2.inOut';
const $ = (id) => document.getElementById(id);

function build() {
	const tl = gsap.timeline({ paused: true });

	const sceneIn = (id, at) => tl.fromTo($(id), { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'none' }, at);
	const sceneOut = (id, at) => tl.to($(id), { opacity: 0, duration: 0.4, ease: 'none' }, at);
	const rise = (el, at, y = 18, d = 0.8) =>
		tl.fromTo(el, { opacity: 0, y }, { opacity: 1, y: 0, duration: d, ease: ARRIVE }, at);
	const windowIn = (id, at) =>
		tl.fromTo($(id), { y: 90, opacity: 0.0 }, { y: 0, opacity: 1, duration: 1.0, ease: ARRIVE }, at);
	const fromLeft = (id, at) =>
		tl.fromTo($(id), { x: -36, opacity: 0 }, { x: 0, opacity: 1, duration: 0.9, ease: ARRIVE }, at);
	const count = (id, from, to, at, d, fmt = (v) => String(Math.round(v))) => {
		const o = { v: from };
		tl.set($(id), { textContent: fmt(from) }, 0);
		tl.to(o, { v: to, duration: d, ease: 'power1.inOut', onUpdate: () => ($(id).textContent = fmt(o.v)) }, at);
	};
	const swapLine = (outId, inId, at) => {
		tl.to($(outId), { opacity: 0, y: -14, duration: 0.35, ease: TRAVEL }, at);
		tl.fromTo($(inId), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6, ease: ARRIVE }, at + 0.15);
	};
	const hideAtStart = (...ids) => ids.forEach((id) => tl.set($(id), { opacity: 0 }, 0));

	// --- Scene 1: title (0 to 5) ---
	rise($('s1-word'), 0.3, 28, 1.0);
	rise($('s1-tag'), 0.7, 20, 1.0);
	rise($('s1-foot'), 1.2, 12, 0.8);
	sceneOut('s1', 4.55);

	// --- Scenes 2 and 3: alerts, then identity (5 to 23) ---
	sceneIn('s2', 5.0);
	hideAtStart('h2-1');
	rise($('h2-0'), 5.15, 14, 0.7);
	windowIn('w2', 5.2);
	fromLeft('sat2', 5.7);
	for (let i = 0; i < 9; i++) rise($(`r2-${i}`), 6.3 + i * 0.26, 10, 0.6);
	count('n2a', 0, 16, 6.3, 3.0);
	count('n2c', 0, 16, 6.3, 3.0);
	swapLine('h2-0', 'h2-1', 12.3);
	tl.to($('sat2-a'), { opacity: 0, duration: 0.35, ease: TRAVEL }, 12.8);
	tl.to($('sat2-b'), { opacity: 1, duration: 0.6, ease: ARRIVE }, 13.0);
	tl.to($('why-h'), { opacity: 1, duration: 0.5 }, 14.2);
	for (let i = 0; i < 9; i++) {
		const at = 14.5 + i * 0.4;
		tl.to($(`r2-${i}-a`), { opacity: 0, duration: 0.25 }, at);
		tl.fromTo($(`r2-${i}-b`), { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 0.4, ease: ARRIVE }, at + 0.1);
		tl.fromTo($(`r2-${i}-w`), { opacity: 0, x: -8 }, { opacity: 1, x: 0, duration: 0.5, ease: ARRIVE }, at + 0.15);
	}
	count('n2b', 0, 12, 14.5, 3.4);
	const open = { v: 16 };
	tl.to(open, { v: 4, duration: 3.4, ease: 'power1.inOut', onUpdate: () => ($('n2c').textContent = String(Math.round(open.v))) }, 14.5);
	tl.fromTo($('b2'), { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 0.5, ease: ARRIVE }, 18.4);
	sceneOut('s2', 22.55);

	// --- Scene 4: adverse media weighting (23 to 37) ---
	sceneIn('s4', 23.0);
	rise($('h4-0'), 23.15, 14, 0.7);
	windowIn('w4', 23.2);
	for (let i = 0; i < 4; i++) rise($(`m4-${i}`), 23.9 + i * 0.25, 12, 0.7);
	tl.set($('f4'), { height: 0, opacity: 0 }, 0);
	tl.to($('f4'), { height: 'auto', opacity: 1, duration: 0.7, ease: TRAVEL }, 26.0);
	const parts = ['f4-0', 'f4-x0', 'f4-1', 'f4-x1', 'f4-2', 'f4-x2', 'f4-3', 'f4-x3', 'f4-4'];
	hideAtStart(...parts);
	parts.forEach((id, i) => rise($(id), 26.4 + Math.floor(i / 2) * 0.6 + (i % 2) * 0.25, 8, 0.5));
	const weight = (id, at) => {
		tl.to($(id), { opacity: 0, duration: 0.2 }, at);
		tl.set($(id), { textContent: '0.45', className: 'w hot' }, at + 0.2);
		tl.to($(id), { opacity: 1, duration: 0.35 }, at + 0.2);
	};
	weight('m4-0-w', 29.2);
	weight('m4-1-w', 29.7);
	fromLeft('sat4', 30.4);
	sceneOut('s4', 36.55);

	// --- Scene 5: risk category, then the Principal Officer memo (37 to 49) ---
	sceneIn('s5', 37.0);
	hideAtStart('h5-1');
	rise($('h5-0'), 37.15, 14, 0.7);
	windowIn('w5', 37.2);
	tl.set($('memo5'), { opacity: 0 }, 0);
	tl.to($('btn5'), { scale: 0.97, duration: 0.12, ease: 'power1.out' }, 41.0);
	tl.to($('btn5'), { scale: 1, duration: 0.18, ease: 'power1.out' }, 41.12);
	tl.to($('btn5-a'), { opacity: 0, duration: 0.2 }, 41.2);
	tl.to($('btn5-b'), { opacity: 1, duration: 0.3 }, 41.3);
	swapLine('h5-0', 'h5-1', 41.4);
	rise($('memo5'), 41.7, 24, 0.9);
	sceneOut('s5', 48.55);

	// --- Scene 6: KYB and the agent rail (49 to 64) ---
	sceneIn('s6', 49.0);
	rise($('h6-0'), 49.15, 14, 0.7);
	windowIn('w6', 49.2);
	fromLeft('term6', 49.6);
	for (let i = 0; i < 4; i++) rise($(`o6-${i}`), 49.9 + i * 0.2, 10, 0.6);
	rise($('dec6'), 51.2, -12, 0.8);
	rise($('unv6'), 52.6, 10, 0.7);
	for (let i = 1; i <= 10; i++) {
		const at = i <= 4 ? 54.0 + (i - 1) * 0.35 : 56.2 + (i - 5) * 0.3;
		tl.fromTo($(`t6-${i}`), { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.3, ease: 'none' }, at);
	}
	sceneOut('s6', 63.55);

	// --- Scene 7: portfolio and evals (64 to 80) ---
	sceneIn('s7', 64.0);
	hideAtStart('h7-1');
	rise($('h7-0'), 64.15, 14, 0.7);
	windowIn('w7', 64.2);
	fromLeft('sat7', 64.7);
	count('p7a', 0, 29, 64.9, 1.6);
	count('p7b', 0, 91, 64.9, 1.6);
	count('p7c', 0, 45, 64.9, 1.6);
	count('p7d', 0, 12, 64.9, 1.6);
	for (let i = 0; i < 9; i++) {
		tl.fromTo($(`e7-${i}-c`), { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 0.4, ease: ARRIVE }, 66.8 + i * 0.35);
	}
	count('e7n', 0, 9, 66.8, 3.15, (v) => `${Math.round(v)}/9`);
	swapLine('h7-0', 'h7-1', 72.0);
	tl.set({}, {}, 80);

	window.__timelines = window.__timelines || {};
	window.__timelines.root = tl;
}

document.fonts.ready.then(build);
