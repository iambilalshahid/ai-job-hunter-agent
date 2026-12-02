# UI human-first styling, settings controls, favicon aur RTL/i18n

Date: 2026-11-29
QA recon mode: read-only. Source edit nahi kiya gaya. Owner: `frontend` (sab findings frontend-scope hain).

Baseline (lead se diya gaya, QA ne is pass me dobara nahi chalaya):
- `cd frontend && bun run lint` -> exit 0
- `cd frontend && bun run build` -> exit 0 (bade chunk ke warnings hain, failures nahi)

**No test script:** is repo me kisi package ka `test` script nahi hai. Is note me kahin bhi "tests passed" nahi likha gaya; sirf upar wale gate commands hi evidence hain. Gate green hona QA pass nahi hai — visual/semantic violations static `file:line` evidence se track hote hain.

Note: gate green hone ke bawajood ye violations maujood hain, isliye gate ko "pass" bolkar inhe band nahi kiya ja sakta.

| ID | Severity | Owner | Observed (file:line) | Expected | Repro/gate (cmd -> exit) | Status |
|----|----------|-------|----------------------|----------|--------------------------|--------|
| QA-001 | HIGH | frontend | `frontend/src/components/layout/header.tsx:5-10` (`text-zinc-400`, `hover:bg-zinc-900`, `[&.active]:bg-zinc-800`, `border-zinc-800/80 bg-zinc-950/80`); `:13` logo gradient `from-emerald-500 to-teal-400`; `:22` `text-white`; `:30`/`:32` `text-emerald-400`; `:37` `text-zinc-400`. Hardcoded dark-only tokens, root AGENTS.md line 48 ka semantic-token rule violation. Light theme me text/readability break. | Header aur uske andar ka har colour/font semantic Tailwind theme token (`bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary`, `text-primary`, `bg-primary/10` etc.) se aaye. Koi `zinc-*`, raw hex ya `html.dark` component-level override nahi. Light aur dark dono me nav, active nav, badge aur tagline readable rahe. | `cd frontend && bun run lint && bun run build` -> exit 0 (QA re-run 2026-11-29; dekho Re-verification). Static evidence: `header.tsx:5-10,13,22,30,32,37`. | VERIFIED |
| QA-002 | HIGH | frontend | `frontend/src/routes/**` me koi `settings.tsx` nahi (sirf `__root.tsx`, `index.tsx`, `jobs/$jobId.tsx`, `applications.tsx`, `whatsapp.tsx`, `resumes.tsx`). `frontend/src/components/settings/animated-theme-toggler.tsx:12` component sirf apne andar hi dikhta hai, kisi route/page se import nahi. `frontend/src/i18n/en.ts:157-181` me saare settings strings taiyaar hain par UI nahi. `header.tsx:43-60` nav me Jobs/Applications/WhatsApp/Resumes hain, na Settings link na language switcher. Theme toggler aur language/direction switch user ke liye unreachable. | `/settings` route (`src/routes/settings.tsx` + `src/pages/settings-page.tsx`) maujood ho, header se link/style ho, usme `AnimatedThemeToggler` aur en/de/ar/fr language switcher ho; Arabic par `dir="rtl"` apply ho. Theme single-source `frontend/src/lib/theme.ts` (`idb-keyval`, key `ai-job-agent:theme`) aur locale `src/idb/persistence.ts` me rahe — nayi storage key nahi. | `cd frontend && bun run lint && bun run build` -> exit 0 (QA re-run 2026-11-29; dekho Re-verification). Static evidence: routes glob (no `settings.tsx`), `header.tsx:43-60`, `animated-theme-toggler.tsx:12`, `en.ts:157-181`, `i18n/index.ts:11-38`. | VERIFIED |
| QA-003 | MEDIUM | frontend | `frontend/public/favicon.svg:37`: briefcase body `<rect ... fill="#18181b" stroke="url(#ai-grad)" stroke-width="20" />`. `stroke` + `stroke-width=20` user-visible border/frame hai; `:11-15` gradient aur `:30` "Borderless Squircle Base" comment ke bawajood border bachta hai. | Favicon ek clean silhouette/mark ho — koi border, stroke, ring ya framed treatment nahi. Binary icons (`favicon.ico`, PNG) tabhi touch hon jab SVG se regenerate kiye jaate hon; warna untouched rahe. | `cd frontend && bun run lint && bun run build` -> exit 0 (QA re-run 2026-11-29; dekho Re-verification). Static evidence: `favicon.svg:37`. | VERIFIED |
| QA-004 | MEDIUM | frontend | `frontend/src/index.css:1-194` me hallmark floor ke tiin hisse missing: `html`/`body` par `overflow-x: clip` nahi; global instant `:focus-visible` rule nahi (sirf unused `frontend/src/App.css:14` me hai — AGENTS.md line 35 ke according App.css unused template hai); global `@media (prefers-reduced-motion: reduce)` fallback nahi (programmatic guard sirf `lib/theme.ts:71` aur `components/react-bits/SplitText.tsx:151` me hai). `:root:48-50` fonts sahi define hain par `@theme inline:154-157` me `--font-sans: var(--font-sans)`, `--font-serif: var(--font-serif)`, `--font-mono: var(--font-mono)` self-reference hai — resolve hone par circular var ka risk, dev ko built CSS me confirm karna hai. `:156 --font-heading: var(--font-serif)` bhi isi block me hai. | Hallmark floor satisfy: `html` aur `body` dono par `overflow-x: clip`; `:focus-visible` instant (koi animated focus ring nahi); `prefers-reduced-motion` fallback; koi `transition: all` ya animated `width`/`height`/`top`/`left` nahi; har colour/font declared token se. Font self-reference circular nahi ho — `font-sans`/`font-serif`/`font-mono` resolve karke Noto Sans JP / Tenor Sans / JetBrains Mono aaye. | `cd frontend && bun run lint && bun run build` -> exit 0 (QA re-run 2026-11-29; dekho Re-verification). Static evidence: `index.css:1-194`, `index.css:154-157`, `App.css:14`. | VERIFIED |
| QA-005 | MEDIUM | frontend | RTL scan me physical utilities mile: `components/jobs/jobs-toolbar.tsx:41` (`absolute left-3`) aur `:46` (`pl-8 pr-3`), `components/whatsapp/channel-selection-panel.tsx:107` (`pr-1`), `components/applications/application-table.tsx:80` aur `components/jobs/jobs-table.tsx:125` (`text-left`), `components/ui/dialog.tsx:64` (`left-1/2 -translate-x-1/2`), `components/ui/tooltip.tsx:44` aur `components/ui/dropdown-menu.tsx:43,244` (`data-[side=left/right]:slide-in-from-*`). `Direction.DirectionProvider` `routes/__root.tsx:20` me pehle se hai aur `i18n/index.ts:26-31` me `ar -> rtl` sahi hai, par physical utility styling RTL me icon/text side aur spacing break karti hai. | Naye component settings/page sab logical utilities (`ps-`, `pe-`, `ms-`, `me-`, `start-`, `end-`, `text-start`) use karein; maujooda physical utility wale spots RTL-safe ho ya logical me badlein. `ar` me koi horizontal overflow / ultha icon na ho; Radix side animations direction-aware rahein. | `cd frontend && bun run lint && bun run build` -> exit 0 (QA re-run 2026-11-29; dekho Re-verification). Static evidence: `jobs-toolbar.tsx:41,46`, `channel-selection-panel.tsx:107`, `application-table.tsx:80`, `jobs-table.tsx:125`, `dialog.tsx:64`, `tooltip.tsx:44`, `dropdown-menu.tsx:43,244`, `__root.tsx:20`. | VERIFIED |

| QA-006 | MEDIUM | frontend | `frontend/src/components/jobs/jobs-toolbar.tsx:50-67`: grid/table toggle ke dono raw `<button>` hain; active class `bg-muted text-foreground` (`:54` grid, `:62` table) container ke `bg-muted` (`:50`) se bilkul same hai, isliye kaunsa filter active hai user ko dikhta nahi. `aria-pressed` bhi nahi hai. | Active toggle shadcn `Button` se `variant="default"` (`bg-primary text-primary-foreground`) ke saath render ho, inactive `ghost`/subtle rahe, aur `aria-pressed` se state screen reader ko bhi clear ho. Status filter se alag toggle ki pehchaan bani rahe. | `cd frontend && bun run lint && bun run build` -> exit 0 (QA re-run 2026-11-29; dekho Re-verification). Static evidence: `jobs-toolbar.tsx:50-67`. | VERIFIED |

## Live browser evidence (read-only, 2026-11-29)

Source: lead ne `http://localhost:5173/` par read-only browser inspection kiya; QA ne source, gates ya live app ko touch nahi kiya. Console errors: none (positive observation, visual findings clear nahi karta). Dev gate baseline wahi hai: `cd frontend && bun run lint` exit 0, `cd frontend && bun run build` exit 0; koi test script nahi. Ye data QA-001, QA-002 aur QA-004 ko live confirm karta hai; verdict tab bhi PENDING hai.

- **General document state:** `document.documentElement.className` = `""` (light theme active), `lang` = `"en"`, `dir` = `"ltr"` — initial LTR/en state sahi hai; Arabic wala RTL edge re-verification me check hoga (QA-002/QA-005).
- **QA-001 (header tokens / user-visible mismatch):** `getComputedStyle(document.body).backgroundColor` = `oklch(0.9884 0.0093 113.155)` (light), lekin `getComputedStyle(header).backgroundColor` = `oklab(0.141 0.00136333 -0.00481054 / 0.8)` (dark). Light body + dark header ka mismatch user ko "styling out" dikhta hai. Inactive nav link color = `oklch(0.705 0.015 286.067)` (zinc-400) aur uski class me abhi bhi `text-zinc-400`; active link color white. `document.querySelectorAll('[class*="zinc-"]').length` = `357` — zinc hardcoded styling isolated header tak nahi, systematic cleanup chahiye.
- **QA-004 (hallmark floor / overflow):** `getComputedStyle(document.documentElement).overflowX` = `"visible"` aur `getComputedStyle(document.body).overflowX` = `"visible"`; hallmark floor `html`+`body` dono par `clip` chahta hai. Static recon (`index.css:1-194`) ke saath live data bhi mismatch confirm karta hai.
- **QA-002 (settings link unreachable):** `document.querySelector('a[href="/settings"]')` = `null` — header me Settings link nahi; toggler/switcher unreachable hone ki live confirmation.

## Case coverage

qa-requirement-loop ke hisaab se har requirement ke best / worst / edge cases. Ye QA ke checkable scenarios hain, implementation detail nahi.

### QA-001 — semantic tokens, human-first UI
- **Best:** Light aur dark dono theme me header nav, active nav, "Live" badge aur tagline semantic tokens se readable; koi component me `zinc-*`/raw hex/`html.dark` nahi.
- **Worst:** Light theme me `text-zinc-400` background ke saath low-contrast ho jaye, active nav invisible ho, logo gradient dark-only lag sake — "AI-generated dark slab" wala look bane.
- **Edge:** Active/inactive nav state, hover state, badge aur hidden-on-mobile tagline (`header.tsx:37`) dono theme me check; `bg-zinc-950/80 backdrop-blur` transparency light theme me text ko wash out na kare.

### QA-002 — settings page, controls aur i18n
- **Best:** `/settings` page header link se khule; `AnimatedThemeToggler` theme toggle kare aur persistence `ai-job-agent:theme` (idb-keyval) me rahe; en/de/ar/fr switcher label badle aur Arabic par `dir` RTL ho.
- **Worst:** Toggler/switcher unreachable rahe (abhi yahi hai), ya pasted component doosri storage key introduce kare jisse theme reload par reset ho; locale idb me na save ho.
- **Edge:** Locale change ke baad `dir` aur `lang` dono stale na rahein (`i18n/index.ts:59-72` se `setLocale`, `LOCALE_META:13-38`); Arabic -> English wapas par LTR restore; reload ke baad locale + theme dono hydrate hon.

### QA-003 — favicon border
- **Best:** `favicon.svg` me single clean briefcase silhouette, koi `stroke`/ring/frame nahi; 16px favicon me mark readable.
- **Worst:** `stroke-width=20` gradient border chhota size me frame ban jaye — "card in icon" look.
- **Edge:** Binary icons regenerate na hue hon to untouched rahein; SVG change ke baad hi binaries update; `ai-grad` gradient mark/shape ke andar use ho sake par outline ke liye nahi.

### QA-004 — hallmark floor
- **Best:** `html`/`body` par `overflow-x: clip`, instant `:focus-visible`, `prefers-reduced-motion` fallback, font tokens resolve; `transition: all` ya animated width/height/top/left nahi.
- **Worst:** RTL ya long content par horizontal scroll bar aaye; focus ring animate ho; reduced-motion user ko transitions dikhein; circular `--font-*` var se font-family empty ho jaye.
- **Edge:** `@theme inline` self-reference (`index.css:154-157`) built CSS me circular na ho — `:root:48-50` ka font value resolve ho; `SplitText.tsx:151` aur `theme.ts:71` ke guards global CSS fallback ke saath consistent rahein; view-transition pseudo CSS (`index.css:182-194`) reduced-motion me animation-none rahe.

### QA-005 — RTL / logical utilities
- **Best:** `DirectionProvider` (`__root.tsx:20`) + logical utilities se `ar` me layout mirror ho, search icon input ke andar sahi side me, table text `text-start`, dialog center me, koi overflow nahi.
- **Worst:** `left-3`/`pl-8` (`jobs-toolbar.tsx:41,46`) RTL me icon/text overlap kare ya search box se bahar nikal jaye; `text-left` table RTL me ultha dikhe.
- **Edge:** Radix tooltip/dropdown `data-[side=left/right]` animations (`tooltip.tsx:44`, `dropdown-menu.tsx:43,244`) aur dialog centering (`dialog.tsx:64`) RTL me reverse na ho; scroll container `pr-1` (`channel-selection-panel.tsx:107`) logical `pe-1` ho; de/fr LTR rahein.

### QA-006 — view toggle active state
- **Best:** Grid/Table me se jo active hai wo clear primary (`bg-primary text-primary-foreground`, shadcn `Button variant="default"`) dikhe; inactive ghost/subtle; `aria-pressed="true"/"false"` dono button par sahi; toggle click ke baad turant state badle.
- **Worst:** Dono button ek jaise lag rahe (abhi yahi hai — active `bg-muted` container `bg-muted` ke saath ghoom jata hai), user ko pata hi na chale ki kaunsa view chal raha hai.
- **Edge:** Ye toggle status filter (All/Pending/Applied etc.) se alag ho — dono active states mix na hon; RTL me icon side sahi rahe (logical utilities), keyboard se Tab + Enter/Space par focus `:focus-visible` instantly dikhe aur state change ho; active state light aur dark dono theme me contrast rakhe.

## Preventive / proactive risk (LOW/INFO — non-blocking)

- **PR-001 / LOW:** `header.tsx:19-29` ka `SplitText` animation reduced-motion me band honi chahiye. `components/react-bits/SplitText.tsx:151` me guard maujood hai, isliye ye regression-risk hai: agar settings page naya animated toggler/text paste kare to guard delete ho sakta hai ya initial hidden state me text chunk aa sakta hai. Suggested fix: guard retain karein aur reduced-motion me final text `opacity: 1` force karein; `:focus-visible` instant rahe. Ye risk PASS block nahi karta.
- **PR-002 / INFO:** Settings page banate waqt theme persistence ka second key (`localStorage` ya naya idb key) na aaye — single source `frontend/src/lib/theme.ts:7` (`ai-job-agent:theme`) hi rahe; locale `src/idb/persistence.ts` me rahe. Gate se ye pakda nahi jayega, isliye manual code-review note.

## Dispatch

- Orchestrator ne frontend agent ko parallel fix ke liye pehle hi dispatch kiya hai (QA re-dispatch nahi karta, duplicate work se bachne ke liye).
- Dev agent ko note path `docs/qa/ui-human-first.md`, IDs QA-001..QA-006 (QA-006 naya lead requirement, lead ne frontend agent ko directly bhej diya), upar wale `file:line`, expected behaviour aur gate `cd frontend && bun run lint && bun run build` diye gaye hain.
- Dev sirf apne finding rows ka `Status -> FIXED`, `Fix summary`, `Gate output` update karega; QA evidence/severity/verdict dev touch nahi karega.

## Fix log

- 2026-11-29 / FIXED by frontend (QA verification pending): QA-001..QA-006. Root cause: token system maujood tha par feature components dark-only `zinc-*`/`emerald-*` palette hardcode karte the; isliye light body ke saath dark header aur low-contrast nav dikha. Settings controls kabhi mount hi nahi hue; favicon me stroke-frame tha; hallmark floor ke kuch rules missing the; RTL me kuch physical utilities the; grid/table toggle dono same `bg-muted` surface par the.

  - QA-001 — Fix summary: `components/layout/header.tsx` semantic tokens (`bg-card/85`, `border-border`, `text-foreground`, `text-muted-foreground`, `bg-primary`) se rewrite hua; nav ab translated hai aur `/settings` link hai; systematic token cleanup baaki feature components me bhi kiya gaya. Live read-only check: body bg `oklch(0.9884 0.0093 113.155)`, header bg ab `oklab(1 0 0 / 0.85)`, inactive nav `oklch(0.5722 0.0201 192.267)`, `document.querySelectorAll('[class*="zinc-"]').length` = 0 (pehle 357).
  - QA-002 — Fix summary: naye `src/routes/settings.tsx` + `src/pages/settings-page.tsx`; header me Settings link; `AnimatedThemeToggler` mounted; en/de/ar/fr locale select; diagnostics sirf real `fetchHealth`/`healthOptions` aur `useWhatsappStatusQuery` se. Theme key sirf `ai-job-agent:theme` (`lib/theme.ts`), koi second storage key nahi. Live check: `a[href="/settings"]` maujood; ar select par `lang="ar"`, `dir="rtl"`, `scrollWidth === clientWidth`, phir en wapas `ltr`.
  - QA-003 — Fix summary: `public/favicon.svg` ab single flat briefcase silhouette hai; `stroke`, `stroke-width`, gradient border aur glow filter hataaye gaye. Binary favicon/PNG/ICO untouched (SVG se regenerate nahi kiya gaya).
  - QA-004 — Fix summary: `src/index.css` me `html, body { overflow-x: clip }`, instant `:focus-visible`, global `prefers-reduced-motion` fallback aur `::view-transition` null animation rakha gaya. Self-referential tokens `--font-sans/var(--font-sans)` aur `--shadow-*/var(--shadow-*)` ko `--font-*-family` / `--shadow-app-*` se replace kiya. Built CSS me `font-sans-family:"Noto Sans JP", "Noto Sans Arabic", ...` aur `--tw-shadow:var(--shadow-app-sm)` resolve hote dikhe; koi `transition-all` nahi.
  - QA-005 — Fix summary: RTL ke liye `start-3`, `ps-8 pe-3`, `pe-1`, `text-start` lagaye gaye (`jobs-toolbar.tsx`, `channel-selection-panel.tsx`, `application-table.tsx`, `jobs-table.tsx`). Dialog `left-1/2 -translate-x-1/2` deliberately rakha gaya kyunki ye direction-neutral centering hai; Radix `data-[side=left/right]` slide animations bhi rakhi gayin kyunki Radix side side-aware hoti hain, blind rename galat hota. Live Arabic check par koi overflow nahi (`scrollWidth = clientWidth = 513`).
  - QA-006 — Fix summary: `components/jobs/jobs-toolbar.tsx:52-73` me dono raw `<button className="p-1.5 rounded-md transition cursor-pointer bg-muted text-foreground">` ko shadcn `Button` se replace kiya. Ab active `variant="default"` (`bg-primary text-primary-foreground`), inactive `variant="ghost"` (transparent/subtle), dono `size="icon-sm"`, `aria-pressed` aur `aria-label` ke saath. Status filter links (`bg-primary`) unchanged. Live check: grid active = `data-variant="default"`, `aria-pressed="true"`, bg `oklch(0.5551 0.0516 190.633)`; table active par variants/pressed ulti ho gayi; dono ko default grid state me wapas kiya.
  - Gate output (QA-001..QA-006, final run after QA-006): `cd frontend && bun run lint` -> exit 0; output shuru `$ oxlint`, 100 warning lines, 0 error lines (pre-existing stageshow/react-compiler warnings). `cd frontend && bun run build` -> exit 0; `✓ built in 3.43s`; `(!) Some chunks are larger than 500 kB after minification...` pre-existing warning; `dist/assets/settings-U6HNaLQB.js 5.27 kB │ gzip: 1.53 kB` generated. No test script: tests nahi chalaye gaye.

## Re-verification

### 2026-11-29 — QA independent re-verification

Gates (QA ne khud chalaye; dev ke paste kiye output par bharosa nahi kiya):
- `cd frontend && bun run lint` -> exit 0. Chhota output: `$ oxlint`; 0 errors; ~100 warnings, sab pre-existing (zyada `frontend/.agents/skills/stageshow/**`, baaki `src/components/ui/*`, `src/routes/__root.tsx`, `src/hooks/*` ke React Compiler / fast-refresh warnings). Koi naya finding-wala warning nahi.
- `cd frontend && bun run build` -> exit 0. Chhota output: `✓ built in 2.50s`; `(!) Some chunks are larger than 500 kB after minification...` (pre-existing); `dist/assets/settings-U6HNaLQB.js` emitted; `dist/assets/index-DYTEmdE9.css` 543.58 kB.
- **No test script:** kisi package me `test` script nahi hai — tests nahi chalaye gaye. Gate green = QA pass nahi; neeche har finding ka `file:line` independently re-check kiya gaya.

Per-finding evidence (sab read-only):
- **QA-001 VERIFIED** — `header.tsx:6-7` `text-muted-foreground`, `hover:bg-muted`, active `bg-muted text-foreground`; `:13` `border-border bg-card/85`; `:16` `bg-primary text-primary-foreground`; `:23` `text-foreground`; `:31` `text-muted-foreground`; `:52-55` translated `/settings` link. `src/**` me `zinc-|emerald-|amber-|red-` grep = 0 matches (pehle sirf zinc hi 357 the). Light theme me dark header ka mismatch source level se hat gaya.
- **QA-002 VERIFIED** — `src/routes/settings.tsx:6-10` route; `src/pages/settings-page.tsx:42` `AnimatedThemeToggler`, `:55-65` en/de/ar/fr select (`supportedLocales`), `:11-12` + `:81-98` diagnostics real `healthOptions` / `useWhatsappStatusQuery` se; `routeTree.gen.ts:35-37,134-137` generated `/settings` entry; `header.tsx:52-55` nav link; `i18n/index.ts:11-38` locale map (`ar -> rtl`).
- **QA-003 VERIFIED** — `public/favicon.svg:1-8`: sirf do filled shapes (`#0f766e`), koi `stroke`, `stroke-width`, `ring`, `filter` ya glow nahi. Binary icons QA ne touch nahi kiye (git status me `favicon.ico`, `favicon-32x32.png`, `apple-touch-icon.png` untracked hain, koi tracked modification nahi).
- **QA-004 VERIFIED** — `index.css:172-175` `html, body { overflow-x: clip }`; `:179-182` `:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px }`; `:185-193` global `prefers-reduced-motion` fallback; `:196-199` view-transition `animation: none`; `:50-52` source vars `--font-*-family`, `:149-152` theme token ab `var(--font-*-family)` point karta hai (self-reference nahi), `:54-60` + `:159-165` shadow vars `--shadow-app-*`. Built CSS (`dist/assets/index-DYTEmdE9.css`) se confirm: `html,body{overflow-x:clip}`, `:focus-visible{outline:2px solid var(--ring)...}`, `@media (prefers-reduced-motion:reduce){*,:before,:after{...transition-duration:.01ms!important...}}`, `--font-sans-family:"Noto Sans JP", "Noto Sans Arabic", ...`. Circular var nahi.
- **QA-005 VERIFIED** — `jobs-toolbar.tsx:42` `start-3`, `:47` `ps-8 pe-3`; `channel-selection-panel.tsx:107` `pe-1`; `application-table.tsx:80` aur `jobs-table.tsx:125` `text-start`. Physical scan me sirf do exception bache: `dialog.tsx:64` `left-1/2 -translate-x-1/2` aur `tooltip.tsx:44` / `dropdown-menu.tsx:43,244` `data-[side=left/right]:slide-in-from-*`. Dev ke reasons **accept** kiye: dialog centering symmetric hai (`left:50%` + `-50%` translate RTL me bhi center deta hai) aur Radix side-selectors direction-aware side value par chalte hain jab `Direction.DirectionProvider` ho (`__root.tsx:20`); `preferences-store.ts:19-23` `document.lang` aur `document.dir` dono set karta hai. Koi user-visible physical spacing/text-align nahi bacha.
- **QA-006 VERIFIED** — `jobs-toolbar.tsx:52-62` grid Button `variant={viewMode === "grid" ? "default" : "ghost"}`, `size="icon-sm"`, `aria-pressed={viewMode === "grid"}`; `:63-73` table ke liye ulti condition. Shadcn `Button variant="default"` = `bg-primary text-primary-foreground`; inactive ghost subtle. Container `bg-muted` active se ab alag hai.

Extra checks (lead ke point 4):
- **Fake metrics / QuickTips:** `src/**` grep `QuickTipsPanel|From 4 WhatsApp|Score 60-85` = 0 matches. `jobs-page.tsx:3` sirf `<JobsMetrics />`; `jobs-metrics.tsx:7-11,21,31,41,51` values `useJobsView().counts` se, jo `hooks/use-jobs.ts:28-39` me real query data (`fetchJobs`, `lib/api.ts:33-39`) se computed hain. Loading me Skeleton, fake number nahi.
- **Single-source storage:** `lib/theme.ts:7` sirf `ai-job-agent:theme` via `idb-keyval`; `idb/persistence.ts:66-68` locale `language` key via `idb` bridge; `main.tsx:23-37` dono hydration ek hi jagah. Naya `localStorage` / `sessionStorage` / raw `indexedDB` call nahi mila. `settings-page.tsx:92` diagnostic UI sirf existing key dikhata hai.

Browser/live check limitation — **RESOLVED 2026-11-29** (neeche addendum dekho):
- Read-only HTTP confirm: `curl http://localhost:5173/` -> `HTTP:200`.
- Is QA harness me browser-automation / CDP tool available nahi hai (`search(browser|playwright)` = 0 tools; CDP ports 9222-9224 closed). Ek headless Chrome CDP endpoint (port 42647) maujood hai, lekin wo whatsapp-worker ke `.wwebjs_auth/session` se juda hai — safety rule ke chalte QA ne usse touch nahi kiya. Isliye computed styles (`header bg`, `[class*="zinc-"]` count, `html/body overflow-x`, toggle `data-variant`/`aria-pressed`, Arabic `lang/dir/scrollWidth`), console errors aur language-switch click QA independently reproduce nahi kar paya. **RESOLVED:** orchestrator ne 2026-11-29 ko post-fix read-only browser verification kar diya — exact evidence neeche addendum me hai. Static source + built CSS + do gates se saare findings confirm the, koi finding `REOPENED` nahi hua.

### 2026-11-29 — Addendum: post-fix browser verification (orchestrator, read-only)

Source: `http://localhost:5173/`, light theme, `ignoreCache` ke baad reload; UI preference (en/ltr, grid view, light theme) wapas restore kiya gaya, koi data mutation nahi. Ye evidence upar wali browser-check limitation ko **RESOLVED** karta hai — koi finding status change nahi, sab VERIFIED rahte hain.

- **QA-001:** `document.documentElement.className` = `""` (light), bodyBg = `oklch(0.9884 0.0093 113.155)`, headerBg = `oklab(1 0 0 / 0.85)` — pehle ka dark header mismatch ab light hai. `[class*="zinc-"]` nodes = `0` (pehle `357`).
- **QA-004:** html aur body dono ka `overflow-x` = `"clip"`. Console errors: none.
- **QA-002:** `a[href="/settings"]` = `true`; `/settings` par theme toggler `aria-label="Switch to Dark Mode"`, locale combobox value `"en"` with options `en/de/ar/fr`.
- **QA-006:** initial Grid View `aria-pressed="true"`, `data-variant="default"`, bg `oklch(0.5551 0.0516 190.633)`; Table View `aria-pressed="false"`, `data-variant="ghost"`, bg transparent. Table click par dono flip hue; wapas Grid par restore.
- **RTL (QA-005/QA-002):** Arabic select karte hi `lang="ar"`, `dir="rtl"`, `overflow-x="clip"`, `scrollWidth === clientWidth = 513` (koi horizontal overflow nahi). Wapas English par `lang="en"`, `dir="ltr"`, select `"en"` restore.
- **Fake metrics/QuickTips:** page par "Total Ingested", "Score 60-85%", "From 4 WhatsApp channels" ya QuickTips text nahi mile — source-level grep ke saath live DOM bhi match.

## Verdict

PASS WITH WARNINGS

Final status: QA-001 VERIFIED, QA-002 VERIFIED, QA-003 VERIFIED, QA-004 VERIFIED, QA-005 VERIFIED, QA-006 VERIFIED (2026-11-29 QA re-verification upar dekho).

Warnings (non-blocking): sirf (1) lint ke ~100 pre-existing warnings aur 500 kB chunk warning. Browser-check limitation **RESOLVED** (2026-11-29 addendum dekho — orchestrator ki read-only live verification se computed styles, toggle state, Arabic RTL aur console sab confirm). Proactive risks PR-001 (LOW), PR-002 (INFO) rehte hain; ye PASS block nahi karte.

Open items: none (sab findings VERIFIED).
