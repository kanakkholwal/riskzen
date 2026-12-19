// Scene markup from real session data (.local/evals, D1 screenings). Built before the timeline registers.
const nav = (on) =>
	`<div class="sidebar"><div class="brand"><b>RiskZen</b><span>screening</span></div><div class="nav">${[
		'Customers',
		'Companies (KYB)',
		'Evals'
	]
		.map((n) => `<div class="${n === on ? 'on' : ''}">${n}</div>`)
		.join('')}</div></div>`;
const win = (id, left, width, on, inner, padRight) =>
	`<div class="window" id="${id}" style="left:${left}px;width:${width}px">${nav(on)}<div class="content" style="padding-right:${padRight}px">${inner}</div></div>`;
const headline = (id, lines) =>
	`<div class="headline" id="${id}">${lines.map((l, i) => `<div id="${id}-${i}">${l}</div>`).join('')}</div>`;

// --- Scene 1: title ---
document.getElementById('s1').innerHTML = `
	<div class="wordmark" id="s1-word">RiskZen</div>
	<div class="tagline" id="s1-tag">AML screening that knows <b>who your customer is</b><br />before it raises an alert.</div>
	<div class="foot" id="s1-foot">ContextCon Build · Bengaluru · 19 December 2026</div>`;

// --- Scenes 2 and 3: name-only alerts, then identity resolution (Sergey Ivanov, C001) ---
const c001 = [
	['Ivanov Sergey', 'Sanctions', '1959-08-29', '1.00', 1, '~1990 vs 1959: university at 49 or older'],
	[
		'Sergei Borisovich Ivanov',
		'Sanctions',
		'1953-01-31',
		'1.00',
		1,
		'~1990 vs 1953: university at 55 or older'
	],
	['Sergey Ivanov', 'PEP', '1974-06-17', '1.00', 1, '~1990 vs 1974: university at 34 or older'],
	['Sergei Sergeevich Ivanov', 'Sanctions', '1980-10-23', '1.00', 0, '10 years apart, within estimate error'],
	['Sergey Ivanov', 'PEP', '1976-08-02', '1.00', 0, '14 years apart, within estimate error'],
	[
		'Sergey Pavlovich Ivanov',
		'Sanctions',
		'1952-04-19',
		'1.00',
		1,
		'~1990 vs 1952: university at 56 or older'
	],
	['Sergey Sergeevich Ivanov', 'Sanctions', '1980-06-02', '0.98', 0, '10 years apart, within estimate error'],
	['Ivanov Sergei', 'Sanctions', '1974-04-17', '0.98', 1, '~1990 vs 1974: university at 34 or older'],
	['Sergei Ivanov', 'PEP', 'Not listed', '0.97', 1, '13 years in private roles at CQG; no public office']
];
const cols2 = 'grid-template-columns: 290px 96px 140px 104px 170px 1fr';
const rows2 = c001
	.map(
		([n, list, dob, score, ruled, why], i) => `
	<div class="tr" id="r2-${i}" style="${cols2}">
		<div>${n}</div><div class="muted" style="font-size:17px">${list}</div>
		<div class="mono" style="font-size:17px">${dob}</div><div class="mono right">${score}</div>
		<div class="cell-swap"><span class="badge sm b-neutral" id="r2-${i}-a">Potential match</span><span class="badge sm ${ruled ? 'b-green' : 'b-red'}" id="r2-${i}-b" style="opacity:0">${ruled ? 'Discounted' : 'Potential match'}</span></div>
		<div class="why" id="r2-${i}-w" style="opacity:0">${why}</div>
	</div>`
	)
	.join('');
document.getElementById('s2').innerHTML = `
	${headline('h2', ['A name-only screener raises 16 potential matches for one customer.', 'Crustdata resolves who he is. 12 of 16 are discounted as false positives, with evidence.'])}
	${win(
		'w2',
		336,
		1700,
		'Customers',
		`<div class="crumb">← All customers</div>
		<div class="title-row"><div class="t">Sergey Ivanov</div><span class="badge dot b-red" id="b2" style="opacity:0">Escalate</span></div>
		<div class="meta"><span class="mono">C001</span> · Person · US · CQG</div>
		<div class="tiles" style="grid-template-columns: repeat(3, 1fr)">
			<div class="tile"><div class="l">Potential matches</div><div class="v" id="n2a">0</div></div>
			<div class="tile"><div class="l">Discounted as false positives</div><div class="v" id="n2b">0</div></div>
			<div class="tile"><div class="l">Potential matches open</div><div class="v" id="n2c">0</div></div>
		</div>
		<div class="table">
			<div class="tr th" style="${cols2}"><div>List entry</div><div>List</div><div>DOB</div><div class="right">Name score</div><div>Result</div><div id="why-h" style="opacity:0">Why</div></div>
			${rows2}
		</div>`,
		212
	)}
	<div class="sat" id="sat2" style="top:318px">
		<div style="position:relative;height:340px">
			<div id="sat2-a" style="position:absolute;inset:0">
				<div class="k">Customer record</div>
				<div class="name">Sergey Ivanov</div>
				<dl class="kv"><dt>Country</dt><dd>United States</dd><dt>Employer</dt><dd>CQG</dd><dt>Birth date</dt><dd class="muted">Not on file</dd><dt>Matched on</dt><dd>Name only</dd></dl>
			</div>
			<div id="sat2-b" style="position:absolute;inset:0;opacity:0">
				<div class="k">Identity (Crustdata)</div>
				<div class="name">Sergey Ivanov</div>
				<dl class="kv"><dt>Role</dt><dd>Software developer, CQG, Inc.</dd><dt>Location</dt><dd>Denver, Colorado, US</dd><dt>Education</dt><dd>From 2008</dd><dt>Born</dt><dd><b>About 1990</b></dd><dt>Career</dt><dd>13 years private, no public office</dd></dl>
			</div>
		</div>
	</div>`;

// --- Scene 4: adverse media weighting (Harshil Mathur, Razorpay) ---
const chip = (t, cls = 'b-outline') => `<span class="badge sm ${cls}">${t}</span>`;
const media = [
	[
		'Karnataka High Court Refuses To Quash SFIO Case Against Razorpay Directors',
		'livelawbiz.com',
		'0.45',
		true
	],
	[
		"Karnataka HC rejects Razorpay directors' plea to quash SFIO case linked to Chinese loan app network",
		'economictimes.com',
		'0.45',
		true
	],
	['Harshil Mathur', 'forbes.com', '0.00', false],
	[
		"Vulcan understands the language of money: Harshil Mathur on Razorpay's AI push",
		'hindustantimes.com',
		'0.00',
		false
	]
];
const mrows = media
	.map(
		([t, d, w, hot], i) => `
	<div class="mrow" id="m4-${i}">
		<div class="w" id="m4-${i}-w">${hot ? '&nbsp;' : w}</div>
		<div><div class="ttl">${t}</div>
			<div class="chips">${hot ? chip('money laundering') + chip('subject: accused') + chip('stage: investigation') + chip(`Major outlet · ${d}`, 'b-neutral') + chip('2 sources', 'b-neutral') : chip('none') + chip('subject: mentioned') + chip(`Major outlet · ${d}`, 'b-neutral')}</div>
			${
				i === 0
					? `<div class="formula" id="f4">
				<div class="factor" id="f4-0"><div class="fk">Legal stage</div><div class="fv">0.70</div><div class="fd">investigation</div></div><div class="op" id="f4-x0">×</div>
				<div class="factor" id="f4-1"><div class="fk">Subject role</div><div class="fv">0.90</div><div class="fd">accused</div></div><div class="op" id="f4-x1">×</div>
				<div class="factor" id="f4-2"><div class="fk">Source tier</div><div class="fv">0.90</div><div class="fd">major outlet</div></div><div class="op" id="f4-x2">×</div>
				<div class="factor" id="f4-3"><div class="fk">Corroboration</div><div class="fv">0.80</div><div class="fd">2 sources</div></div><div class="op" id="f4-x3">=</div>
				<div class="factor" id="f4-4" style="min-width:120px"><div class="fk">Weight</div><div class="fv" style="color:var(--destructive)">0.45</div><div class="fd">adverse</div></div>
			</div>`
					: ''
			}
		</div>
	</div>`
	)
	.join('');
document.getElementById('s4').innerHTML = `
	${headline('h4', ['Adverse media is weighed, not keyword matched.'])}
	${win(
		'w4',
		336,
		1700,
		'Companies (KYB)',
		`<div class="crumb">← Razorpay</div>
		<div class="title-row"><div class="t">Harshil Mathur</div><span class="badge dot b-red">Escalate</span></div>
		<div class="meta">CEO and Co-Founder · Razorpay</div>
		<div style="font-size:24px;font-weight:600;margin-top:6px">Adverse media</div>
		<div class="media">${mrows}</div>`,
		212
	)}
	<div class="sat" id="sat4" style="top:600px">
		<div class="k">Same check, a namesake</div>
		<div style="font-size:20px;font-weight:500;line-height:1.3;margin-top:10px">Alleged Russian Cybercrime Money Launderer Indicted in US</div>
		<div class="chips">${chip('Likely namesake', 'b-amber')}${chip('money laundering')}</div>
		<div class="muted" style="font-size:17px;margin-top:12px;line-height:1.35">Screened for Sergey Ivanov of Denver. No CQG or Denver in the article.</div>
		<div style="display:flex;align-items:baseline;gap:10px;margin-top:14px"><span class="muted" style="font-size:16px">Weight</span><span class="mono" style="font-size:28px;font-weight:600">0.00</span></div>
	</div>`;

// --- Scene 5: RBI KYC risk category, then the Principal Officer memo ---
document.getElementById('s5').innerHTML = `
	${headline('h5', ['Every customer gets a Customer Risk Rating, with a source for each factor.', 'Suspicious? The Principal Officer gets a cited memo, not an auto-filed STR.'])}
	${win(
		'w5',
		96,
		1950,
		'Companies (KYB)',
		`<div class="title-row"><div class="t">Harshil Mathur</div><span class="badge dot b-red">Escalate</span></div>
		<div class="risk" id="risk5">
			<div><div class="muted" style="font-size:17px">Customer Risk Rating (CRR)</div><div class="pill p-red">High</div>
				<div style="font-size:18px;margin-top:14px;line-height:1.4">Enhanced due diligence and senior management approval before onboarding.</div>
				<div class="muted" style="font-size:15px;margin-top:10px">Re-KYC every 2 years</div></div>
			<div><div style="font-size:18px;font-weight:500">Risk factors</div>
				<div style="font-size:18px;margin-top:12px;line-height:1.5"><span class="badge sm b-red">Adverse media</span> 2 corroborated reports: money laundering <span class="link">↗ livelawbiz.com</span></div>
				<div class="muted" style="font-size:16px;margin-top:14px;line-height:1.5">Sources link to OpenSanctions entries, the FATF statement of 30 Oct 2026, Crustdata profiles and articles.</div></div>
			<div><div style="font-size:18px;font-weight:500">Enhanced due diligence</div>
				<ul class="list" style="margin-top:12px"><li>Establish source of funds and wealth</li><li>Senior management approval</li><li>Verify beneficial owners</li><li>Obtain the customer's explanation of the reports</li></ul></div>
		</div>
		<div style="display:flex;align-items:center;justify-content:space-between;gap:24px;background:var(--card);border-radius:14px;padding:18px 24px">
			<div class="muted" style="font-size:18px">Is this suspicious? A high rating alone calls for enhanced due diligence, not a report.</div>
			<div class="btn" id="btn5"><span id="btn5-a">Mark as suspicious</span><span id="btn5-b" style="position:absolute;left:18px;opacity:0">Marked suspicious</span></div>
		</div>
		<div class="memo" id="memo5">
			<h3>Escalation memo for the Principal Officer</h3>
			<div class="muted" style="font-size:16px;margin-top:6px">Not an STR: the Principal Officer decides whether to file one with FIU-IND.</div>
			<p>Two independent media reports state that the Karnataka High Court has refused to quash criminal proceedings initiated by the SFIO against Razorpay directors <span class="cite">[1]</span> <span class="cite">[2]</span>. No final outcome, charge sheet or conviction is reported in the material reviewed.</p>
			<div style="font-size:20px;font-weight:600;margin-top:18px">Red flags</div>
			<ul class="list" style="margin-top:8px"><li>SFIO investigation reportedly proceeds against Razorpay directors, whose CEO is the subject <span class="cite">[1]</span></li><li>Karnataka High Court declined to quash the proceedings <span class="cite">[1]</span> <span class="cite">[2]</span></li></ul>
			<div class="chips" style="margin-top:16px">${chip('File STR')}${chip('Do not file, reason recorded')}${chip('Request more information')}</div>
		</div>`,
		222
	)}`;

// --- Scene 6: KYB companies, the career rule, and the agent rail ---
const companies = [
	['Paytm', 'paytm.com', 10, 'Proceed', 'b-green'],
	['Myntra', 'myntra.com', 10, 'Proceed', 'b-green'],
	['Cashfree', 'cashfree.com', 4, 'Proceed', 'b-green'],
	['Razorpay', 'razorpay.com', 9, 'Hold', 'b-amber']
];
const cols6 = 'grid-template-columns: 1fr 200px 220px';
document.getElementById('s6').innerHTML = `
	${headline('h6', ['KYB: every verified director and KMP screened, one decision before money moves.'])}
	${win(
		'w6',
		336,
		1700,
		'Companies (KYB)',
		`<div class="title-row"><div class="t">Companies (KYB)</div></div>
		<div class="table">
			<div class="tr th" style="${cols6}"><div>Company</div><div class="right">Directors and KMP</div><div>Decision</div></div>
			${companies.map(([n, d, o, dec, cls], i) => `<div class="tr" id="o6-${i}" style="${cols6}"><div>${n}<div class="sub mono">${d}</div></div><div class="mono right">${o}</div><div><span class="badge sm ${cls}">${dec}</span></div></div>`).join('')}
		</div>
		<div class="decision d-green" id="dec6" style="background:var(--card)">
			<div class="muted" style="font-size:17px">Paytm · Vijay Shekhar Sharma, Founder and CEO</div>
			<div style="display:flex;align-items:center;gap:14px;margin-top:10px;font-size:21px">PEP list entry "Vijay Sharma", no birth date listed <span class="badge sm b-green">Discounted</span></div>
			<div class="dr muted">28 years in private roles, Founder and CEO at Paytm since 2010; no public office anywhere in the career.</div>
		</div>
		<div id="unv6" style="background:color-mix(in oklab, var(--warning) 14%, white);border-radius:14px;padding:16px 20px;font-size:19px">
			<b>Unverified role claim, excluded:</b> a self-declared Myntra CEO based in Lahore, Pakistan
		</div>`,
		212
	)}
	<div class="term sat" id="term6" style="top:380px;padding:24px 26px;background:oklch(19% 0.004 265)">
		<div class="line c" id="t6-0"># Payment screening API</div>
		<div class="line" id="t6-1"><span class="g">POST</span> /api/counterparty</div>
		<div class="line" id="t6-2">{ <span class="s">"domain"</span>: "myntra.com",</div>
		<div class="line" id="t6-3">  <span class="s">"amount"</span>: 500000,</div>
		<div class="line" id="t6-4">  <span class="s">"currency"</span>: "INR" }</div>
		<div class="line c" id="t6-5" style="margin-top:14px">200 OK</div>
		<div class="line" id="t6-6">{ <span class="s">"decision"</span>: <span class="g">"proceed"</span>,</div>
		<div class="line" id="t6-7">  <span class="s">"peopleScreened"</span>: 10,</div>
		<div class="line" id="t6-8">  <span class="s">"unverifiedOfficers"</span>: [</div>
		<div class="line" id="t6-9">    "Sidra Sultana" ],</div>
		<div class="line" id="t6-10">  <span class="s">"evidence"</span>: [ source, case ] }</div>
	</div>`;

// --- Scene 7: portfolio and evals ---
const evals = [
	['Narendra Modi', 'PEP list hit and live PEP: Prime Minister', 'Escalate', 'b-red'],
	['Rana Kapoor', 'On no list; corroborated Yes Bank fraud reporting', 'Escalate', 'b-red'],
	['Vijay Mallya', 'PEP list hit and money laundering coverage', 'Escalate', 'b-red'],
	['Dawood Ibrahim', 'UN and OFAC sanctions match', 'Escalate', 'b-red'],
	['Nirav Modi', 'On no list; PNB fraud reporting', 'Escalate', 'b-red'],
	['Cashfree Payments', 'Clean fintech, must not be flagged', 'No match', 'b-outline'],
	['Myntra', 'ED FEMA probe settled by RBI', 'No match', 'b-outline'],
	['Sergey Ivanov', 'Namesake: 12 of 16 potential matches discounted', 'Escalate', 'b-red'],
	['Vijay Shekhar Sharma', 'PEP "Vijay Sharma" discounted on his private career', 'False positive', 'b-green']
];
const cols7 = 'grid-template-columns: 280px 1fr 190px 90px';
document.getElementById('s7').innerHTML = `
	${headline('h7', ['Every true match stays a potential match. 9 of 9 labelled cases pass.', 'Rules decide. The LLM reads the news.'])}
	${win(
		'w7',
		336,
		1700,
		'Evals',
		`<div class="title-row"><div class="t">Evals</div></div>
		<div class="tiles t5" style="grid-template-columns: repeat(5, 1fr)">
			<div class="tile"><div class="l">True matches kept open</div><div class="v" style="color:var(--success-strong)">3/3</div></div>
			<div class="tile"><div class="l">Labelled namesakes discounted</div><div class="v">4/4</div></div>
			<div class="tile"><div class="l">All namesake hits discounted</div><div class="v">14/21</div></div>
			<div class="tile"><div class="l">Name matcher</div><div class="v">12/12</div></div>
			<div class="tile"><div class="l">Cases passing</div><div class="v" id="e7n">0/9</div></div>
		</div>
		<div class="table">
			<div class="tr th" style="${cols7}"><div>Case</div><div>Why it is in the set</div><div>Screening result</div><div>Check</div></div>
			${evals.map(([n, why, res, cls], i) => `<div class="tr" id="e7-${i}" style="${cols7}"><div>${n}</div><div class="muted" style="font-size:17px">${why}</div><div><span class="badge sm dot ${cls}">${res}</span></div><div><span class="badge sm b-green" id="e7-${i}-c" style="opacity:0">Pass</span></div></div>`).join('')}
		</div>`,
		212
	)}
	<div class="sat" id="sat7" style="top:430px">
		<div class="k">Demo portfolio</div>
		<dl class="kv" style="grid-template-columns: 1fr auto;font-size:20px">
			<dt>Customers</dt><dd class="mono" id="p7a">29</dd>
			<dt>Potential matches</dt><dd class="mono" id="p7b">91</dd>
			<dt>Discounted, with evidence</dt><dd class="mono" id="p7c">45</dd>
			<dt>Escalated customers</dt><dd class="mono" style="color:var(--destructive)" id="p7d">12</dd>
		</dl>
		<div class="muted" style="font-size:15px;margin-top:18px;line-height:1.4">Lists: OpenSanctions. Identity, careers and news: Crustdata. Media tagging: MiniMax.</div>
	</div>`;
