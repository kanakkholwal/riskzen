# RiskZen demo: voiceover

Video: `out/riskzen-demo.mp4`, 2:57, 1920x1080. Problem, solution, how it works, then the real product. Read at about 140 words a minute (2.3 words a second); each block fits its window with a breath to spare. Earlier cuts: `out/riskzen-demo-v1.mp4` (animated) and `out/riskzen-demo-v2.mp4` (66 seconds).

## 0:00 to 0:09 · The problem: the obligation
> Every bank and fintech in India must screen customers against sanctions and PEP lists. RBI KYC rules and PMLA require it.

## 0:09 to 0:17 · The problem: the flood
> Name matching floods analysts. One Sergey Ivanov raises sixteen potential matches. Most are false positives.

## 0:17 to 0:26 · The problem: by hand
> Each is cleared by hand. Search the employer, check the age, check the location. Slow, costly, inconsistent.

## 0:26 to 0:40 · The solution
> RiskZen works out who the customer is before it alerts. It discounts namesakes only on hard evidence, weighs adverse media by credibility, rates risk, and screens payees before money moves.

## 0:40 to 0:52 · How it works: five steps
> Five steps. Matching finds potential matches. Crustdata resolves the identity. Rules discount on hard evidence. News is weighed. Then a risk rating and a decision.

## 0:52 to 1:00 · Rules decide
> Rules make every decision. The model only reads articles, and never clears anyone.

## 1:00 to 1:09 · Where Crustdata comes in
> Crustdata powers the evidence. Person search and enrich, company identify and enrich, web search, and web fetch.

## 1:09 to 1:13 · Architecture
> One SvelteKit app on Cloudflare Workers.

## 1:13 to 1:28 · Customers dashboard
> Here is the product. A name-only screener sent eighty nine potential matches. RiskZen escalated thirteen customers, and discounted forty seven matches as false positives, each with evidence. Every row shows its Customer Risk Rating.

## 1:28 to 1:51 · Case: Sergey Ivanov
> Sergey Ivanov shares his name with sanctioned people. Crustdata resolves him: a software developer at CQG in Denver, born around 1990, with no public office. Each discounted match shows its reason, like a list entry who would have started university at forty nine. Four matches stay open, because the evidence cannot clear them.

## 1:51 to 2:11 · Case: Harshil Mathur
> Harshil Mathur gets a Customer Risk Rating of high, with sources and an enhanced due diligence checklist. His adverse media counts toward escalation: two major outlets report an SFIO case against the company's directors, and he is named as accused. Profile pieces count for nothing.

## 2:11 to 2:19 · Companies
> For a company, RiskZen screens every verified director and KMP, and rolls them up to one decision.

## 2:19 to 2:34 · Razorpay
> Razorpay is on hold. Each reason has a source: reported proceedings against its directors, and a name-only match on one officer to review. Payment agents get this same answer before money moves.

## 2:34 to 2:50 · Myntra
> Myntra can proceed. Its directors and KMP are clear. A profile claiming to be its CEO, based in Lahore, fails verification, so it is kept out of the decision.

## 2:50 to 2:57 · Close
On screen: RiskZen. Built with Crustdata, OpenSanctions, MiniMax. github.com/kanakkholwal/riskzen.

> RiskZen. One decision, before money moves. Built with Crustdata, OpenSanctions and MiniMax.
