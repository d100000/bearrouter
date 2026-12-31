<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./web/public/brand/logo-on-dark.svg">
  <img src="./web/public/brand/logo-on-light.svg" alt="BearRouter" width="360">
</picture>

# BearRouter

**One model endpoint. Traffic follows channel performance. Supplier data stays separate.**

Self-hosted AI gateway and LLM router built on new-api · adaptive multi-channel routing · priority tiers · session stickiness

[简体中文](./README.md) · **English**

<p>
  <a href="./go.mod"><img src="./assets/readme/go.svg" alt="Go 1.26"></a>
  <a href="./web/package.json"><img src="./assets/readme/react.svg" alt="React 19"></a>
  <a href="./web/package.json"><img src="./assets/readme/typescript.svg" alt="TypeScript"></a>
  <a href="./Dockerfile"><img src="./assets/readme/docker.svg" alt="Docker"></a>
  <a href="./LICENSE"><img src="./assets/readme/license.svg" alt="AGPL-3.0 license"></a>
</p>

**Latest update 2026-12-29** A new home page: eight screens with one message each, a bear drawn from evenly spaced blocks, and a slogan that no longer waits for the scripts on a slow connection. Slow pages show a branded loading screen, holiday effects load last, and motion effects can be switched off at the top right. Sign-up, password reset, email binding and notification addresses check for a human before an email goes out, and each address gets a limited number. 26 holiday themes instead of 10, on after the upgrade and switched off one by one under Style settings. The blocks behind the home page no longer get in the way of reading, and a holiday theme names its holiday. Every plan states its discount, the key list shows live RPM and spending with a link to the logs of each key, and text is smaller across the site, on large screens too. New sites are named BearRouter and show the bear. The email settings can send a test email. After the upgrade, request logs older than 3 months are deleted every day; see the changelog before upgrading. · [Changelog](#sr-changelog) · [All commits](https://github.com/d100000/bearrouter/commits/cubrouter-subscription/)

[Features](#sr-purpose) · [Quick start](#sr-start) · [Routing](#sr-routing) · [Suppliers](#sr-suppliers) · [Channel limits](#sr-channel-limits) · [Configuration](#sr-config) · [Changelog](#sr-changelog) · [FAQ](#sr-faq) · [Development](#sr-development) · [Contributing](#sr-contributing) · [Upstream and license](#sr-upstream)

</div>

BearRouter is a self-hosted AI gateway (LLM gateway) for teams that manage several upstream channels, operate a model service, or work with external suppliers. Applications call models through one API compatible with OpenAI, Anthropic (Claude) and Gemini; the platform handles access checks, channel selection, usage records and quota. When one model is served by several channels, traffic is distributed by success rate, time to first output and load, and moves away from a failing channel. Suppliers maintain their own channels in a separate workspace.

<p align="center">
  <a href="./assets/screenshots/dashboard.en.jpg"><img src="./assets/screenshots/dashboard.en.jpg" alt="Preview of the New API base console with demo data" width="1100"></a>
  <br>
  <sub>Console preview, based on New API (demo data)</sub>
</p>

This project is built on [new-api](https://github.com/QuantumNous/new-api). It keeps new-api's model access and management and adds adaptive channel scheduling (priority tiers, session stickiness, failure cooldown), a supplier workspace, per-channel limits and error analysis. The original project's attribution, license and README are kept [at the end](#sr-upstream).

### When it fits

- One model is served by several upstream channels, and traffic should follow real success rate and latency, with automatic failover.
- You have primary and backup channels: the backup should stay idle and take over only when the primary is unhealthy.
- Long sessions rely on upstream prompt caching, so a session should stay on one channel.
- External suppliers provide capacity and need isolated data and their own limits.
- Requests per minute, tokens per minute and daily purchase cost must be limited per channel.

<a id="sr-purpose"></a>

## Features

| Capability | What you can do |
| --- | --- |
| Unified model endpoint | Use OpenAI Chat / Responses, Anthropic Messages and Gemini, plus supported image, audio, embedding and rerank endpoints |
| Adaptive channel routing | Distribute traffic by channel success rate, time to first output and current load; channel priority and weight still apply; new channels ramp up gradually, failing channels cool down and are probed for recovery, with controlled retries and capacity protection |
| Session stickiness | With channel affinity enabled, a session keeps using the same channel to preserve the upstream prompt cache; it yields when the channel keeps failing and returns to a higher-priority channel after being idle |
| Supplier workspace | Administrators create supplier accounts; suppliers maintain their own channels and models, pause and resume them, set their internal priority, and see their own supply data |
| Channel viewer | A regular user with read-only access to non-secret information of all channels, keeping their own API keys, calls and account features |
| Channel usage limits | Set RPM, TPM and a daily purchase-cost budget per channel; administrators set them, and suppliers can view the limits and usage of their own channels |
| Asynchronous and realtime calls | Supported task plugins, Midjourney/SwapFace tasks, and per-generation admission control for Responses WebSocket and Realtime |
| Operations and cost | Channel usage, cache statistics, purchase cost, stability, task status, budget events and redacted logs, with real usage kept apart from unknown outcomes |
| Error analysis | Summarize failed requests of a chosen period, merge them by error type, and have a model you configure write a report: severity, affected requests, channels and models involved, investigation steps |
| Platform management | Users, groups, quotas, subscriptions, model pricing, audit and account security as in new-api, plus monitoring and recovery of channels whose upstream balance has run out |

Endpoint availability depends on the upstream model, the channel type and the enabled templates or plugins. Protocol conversion does not mean every upstream-specific field, tool call or multimodal feature maps without loss.

<a id="sr-start"></a>

## Quick start

### Build the Docker image from this repository

To use the routing features of this fork, build this source tree. The repository's `docker-compose.yml` still defaults to the upstream `calciumion/new-api:latest` image, which does not contain them.

The commands below suit a first local trial. They use SQLite and keep data in `bearrouter-data/` outside the repository. Git, Docker and OpenSSL are required:

```bash
git clone https://github.com/d100000/bearrouter.git
cd bearrouter

# Keep persistent configuration outside the repository; existing files are left unchanged
BEARROUTER_ENV_FILE="$(pwd)/../bearrouter.env"
BEARROUTER_DATA_DIR="$(pwd)/../bearrouter-data"
if [ ! -e "$BEARROUTER_ENV_FILE" ]; then
  (
    umask 077
    set -C
    printf 'SESSION_SECRET=%s\n' "$(openssl rand -hex 32)" > "$BEARROUTER_ENV_FILE"
  )
fi

docker build -t bearrouter:local .

mkdir -p "$BEARROUTER_DATA_DIR"
docker run --name bearrouter -d --restart unless-stopped \
  -p 127.0.0.1:3000:3000 \
  --env-file "$BEARROUTER_ENV_FILE" \
  -e TZ=Asia/Shanghai \
  -v "$BEARROUTER_DATA_DIR:/data" \
  bearrouter:local
```

Open [http://localhost:3000](http://localhost:3000) and create the administrator account in the setup wizard. You choose the administrator password during setup; there is no preset default. Before upgrading an existing instance, back up the database and secrets and keep using the existing `bearrouter.env`. Configuration and data stay outside the repository and outside the Docker build context; the environment file is created readable and writable by the current user only.

### Send the first request

1. Add a channel in the console: upstream address, credentials, models and group. Run the channel test.
2. Set model prices and user quota, and create an API key.
3. Point the client's base URL to `http://localhost:3000/v1` and use your key.
4. After adding several channels for the same model, set capacity and policy in the scheduling center according to real supply, and watch the results of real calls.

Replace the model name with an enabled model and set `BEARROUTER_API_KEY` in your shell:

```bash
curl --fail-with-body http://localhost:3000/v1/chat/completions \
  -H "Authorization: Bearer ${BEARROUTER_API_KEY}" \
  -H "Content-Type: application/json" \
  -d '{"model":"your-enabled-model","messages":[{"role":"user","content":"Hello!"}],"stream":true}'
```

### Enable supplier supply

An administrator first configures authorization templates, available models, publishable groups and the purchase-cost rules that are needed under "Channel suppliers", then creates a "channel supplier" account in user management and assigns it to the supplier. A supplier must change the password at first login, then submits channel configuration and completes model verification for the protocol; asynchronous models must reach a successful final task state, acceptance alone is not enough.

Once a supplier has publishable groups, it publishes inside them on its own: saving a channel starts a test, and the models that pass go live in the groups the supplier selected, without an administrator's review. For a supplier left at "Allow publishing to all groups", an administrator still reviews and publishes each tested channel.

Submitting supplier credentials requires **a configured encryption key ring**. Supplier accounts can be created and supplier channels submitted on a plain HTTP deployment too, but keys and passwords then cross the network unencrypted; for real suppliers, put the instance behind HTTPS and check the reverse-proxy settings.

<a id="sr-routing"></a>

## How a request reaches the upstream

```mermaid
flowchart LR
    Client[App / SDK / Agent] --> Gateway[Unified API endpoint]
    Gateway --> Auth[Account and request access checks]
    Auth --> Routing[Channel filtering and scheduling]
    Routing --> Admission[Channel state / capacity / limit checks]
    Admission --> Upstream[Authorized upstream channel]
    Upstream --> Usage[Response / usage / cost / stability records]
    Supplier[Channel supplier] --> OwnChannels[Manages own channels only]
    OwnChannels --> Routing
    Admin[Platform administrator] --> Policy[Supplier admission and global scheduling policy]
    Policy --> Routing
```

The application chooses the model; BearRouter chooses a channel for it. Scheduling first applies group, model, protocol, supply state and request policy, then adjusts traffic by recent success rate, time to first output and load.

- **Priority and weight**: tiers are strict by default. While a higher-priority channel is healthy it takes all first assignments, and a lower tier only receives what the higher tier cannot carry. Inside a tier, traffic follows the configured weights, adjusted by performance. A weight of 0 does not stop a channel; disable the channel instead.
- **Gradual learning**: a new channel starts with limited traffic while it collects samples, and exploration is limited while healthy alternatives exist.
- **Failure cooldown**: after 3 different requests fail in a row, the channel cools down for that group and model (15 seconds at first, doubling on consecutive cooldowns, at most 5 minutes). When the cooldown ends, one probe request confirms recovery. The last available channel is never cooled down.
- **Failover**: when a request is retryable and no response has started, another eligible channel is tried. With no other channel available, the remaining retries go to the channels already tried in the current priority tier. A request is never replayed after output has been sent.
- **Session stickiness**: with channel affinity enabled, a session prefers its bound channel. It yields to a healthy channel when the bound one keeps failing, and a session that moved to a lower tier during a failure returns to the higher tier after 5 idle minutes.
- **Capacity protection**: channels that share one upstream account can share a capacity pool within an instance, limiting concurrent dispatch.
- **Scope of control**: administrators control supplier pools and platform-wide scheduling; a supplier's priority changes apply to its own channel pool only.

Metrics, the weight formula and all defaults are described in [SCHEDULING.md](./SCHEDULING.md) (Chinese).

<a id="sr-suppliers"></a>

## Suppliers and permissions

The supplier role is for supplying capacity; the channel viewer role is for observing channels. They have different scopes.

To grant channel viewing: create a regular user, choose "Grant channel viewing" in the row menu of the user list, and complete identity verification.

| Action | Regular user | Channel viewer | Channel supplier | Platform administrator |
| --- | --- | --- | --- | --- |
| Own API keys, model calls and account | Existing rules | Keeps all regular-user features | Dedicated supply account, no consumer features | Existing rules |
| View non-secret channel information | No access to all channels | All channels, read-only | Own channels only | By administrator permission |
| Create, change, pause and resume channels | No | No | Own channels and authorized settings | By administrator permission |
| Publish a channel to groups | No | No | Only the publishable groups an administrator set, automatically after a passed test | Yes |
| Adjust priority inside the supplier pool | No | No | Own published channels only | Yes |
| Configure platform-wide scheduling priority | No | No | No | Yes |
| Set channel RPM, TPM, daily budget | No | No | No; can view the limits of own channels | All channels |
| View and export supply logs | No | Not granted | Own redacted records only | By administrator permission |
| Read back protected upstream channel keys | No | No | No | No |

Supplier A cannot see supplier B's channels, request logs, statistics, filter options or history. Isolation is enforced by the backend. History is shown according to the supplier ownership recorded at call time and is not reassigned when a channel changes owner.

A supplier can see the daily purchase budget, used, reserved and remaining amounts of its own channels. This does not expose customer prices, platform revenue, margin, other users' identities or request content. A channel viewer can manage their own consumer keys but cannot read upstream channel keys or gain cross-user request logs through the read-only permission.

Protected credentials are stored encrypted (whether they are encrypted in transit depends on the instance being served over HTTPS); management APIs never return them in clear text, and copying a channel or changing its owner does not lift the write-only protection. The platform still uses the credentials to authenticate upstream requests.

<a id="sr-channel-limits"></a>

## Channel RPM, TPM and daily budget

The three limits are configured independently. **A limit that is unset or turned off does not apply.** Administrators set the limits; suppliers can view the limits and usage of their own channels. Suppliers can pause and resume their own channels but cannot lift an administrator's supply suspension.

| Limit | What is counted | Recovery |
| --- | --- | --- |
| RPM | Business inference requests or task submissions actually sent upstream; real retries count | Admission resumes as the rolling 60-second window releases |
| TPM | Text input and output tokens of applicable protocols, reserved before sending and corrected with trusted usage | Admission resumes as the reservation releases; templates without text-token semantics do not invent token usage |
| Daily purchase-cost budget | Channel purchase cost recorded by the platform, in USD; used and in-flight reserved amounts both count at admission | New calls stop once the day's budget is used up; the daily limit lifts at 00:00 Beijing time |

One channel's counters are shared by all its models, keys, customer groups and gateway instances. Channels count separately; a channel budget is not a supplier total budget or a shared upstream-account limit.

**Midnight lifts the daily budget only.** Manual pauses, administrator suspensions, health problems, business hours and per-minute limits still apply; changing a limit does not reset usage. A request that crosses midnight stays in its original budget day, and a customer refund does not reduce purchase cost directly.

Requests already sent and tasks already submitted finish normally; a new generation on a WebSocket is checked again. Task polling and result downloads do not consume business RPM again. Unknown usage and cost stay unknown or conservatively reserved rather than zero; late results correct the original record.

A daily budget needs valid purchase-cost rules. The cost the platform accounts may be an estimate and is not the upstream's final bill; concurrent reservation lowers the risk of overspending but cannot guarantee the final upstream bill never exceeds the budget.

<a id="sr-console"></a>

## Console and operations

| Page | Purpose |
| --- | --- |
| Scheduling center | Recent performance per group and model, channel weights, time to first output, cooldown and capacity use; routing policy configuration |
| Channel overview | Channel calls, usage, cache and cost, compared along the available dimensions |
| Channel management | Maintain channels, models, priorities and weights; set request header overrides, which can carry the user ID, the channel ID, the model name and the request time; Details beside a channel's health shows its success rate, first-token time, RPM and latest 20 requests, with a failures-only view and a link to the usage logs |
| Supplier management | Create supplier identities, set authorization scope, supply state and platform pool policy, see which supplier owns a channel |
| Supplier workspace | Maintain own channels and model verification, pause and resume them, set their internal priority; view own channel limits, overview, stability and supply logs |
| Error analysis | Administrators pick a period and generate a failure report; after entering the analysis model's address and key the model list can be fetched, and common models get a matching context budget |
| Logs and audit | Authorized call records, abnormal states and management events; in the usage logs an administrator sees the retry chain of a request and the channel affinity it followed (rule, group, affinity ID) in the channel column; suppliers only get the permitted redacted fields |

For asynchronous tasks, "submitted" and "completed" are recorded separately; completion state, duration and media usage depend on verifiable upstream results. A realtime connection that was established does not mean later generations succeed; each new generation goes through admission and metering on its own.

<a id="sr-config"></a>

## Deployment configuration

| Setting | Description |
| --- | --- |
| `SQL_DSN` | Main database connection string; SQLite, MySQL ≥ 5.7.8 and PostgreSQL ≥ 9.6 are supported; SQLite is used when unset |
| `LOG_SQL_DSN` | Optional separate log database; the log database additionally supports ClickHouse |
| `REDIS_CONN_STRING` | Redis connection string; enabling Redis does not change the single-instance scope of the routing capacity pools |
| `SESSION_SECRET` | Persistent session secret; keep it identical across instances as your deployment requires |
| `SUPPLIER_CREDENTIAL_KEYS` | Supplier credential encryption key ring, a JSON object; each version's value is a Base64-encoded random 32-byte key |
| `SUPPLIER_CREDENTIAL_ACTIVE_KEY` | Key version used to encrypt new credentials; it must exist in the key ring |
| `SESSION_COOKIE_SECURE` | Set to `true` for HTTPS deployments together with `SESSION_COOKIE_TRUSTED_URL` |
| `SESSION_COOKIE_TRUSTED_URL` | The exact HTTPS browser origins allowed, as described in the authentication guide |
| `TRUSTED_PROXIES` | Trusted reverse-proxy IPs/CIDRs, listed explicitly; the proxy must overwrite `X-Forwarded-Proto` with the real value, client-supplied values must not be trusted |
| `ERROR_ANALYSIS_EVIDENCE_RETENTION_DAYS` | Optional. Days to keep per-request evidence of error analyses, default `30`; `0` keeps it until the report is deleted |
| `ERROR_ANALYSIS_SCAN_ROWS_PER_SECOND` | Optional. Upper bound on how fast error analysis reads the log database, default `20000` rows per second; `0` removes the bound |

Key ring example; replace the content in angle brackets with a generated secret:

```dotenv
SUPPLIER_CREDENTIAL_KEYS={"v1":"<base64-encoded-32-byte-secret>"}
SUPPLIER_CREDENTIAL_ACTIVE_KEY=v1
```

`openssl rand -base64 32` generates one key version. The key ring is kept by the operator, never in the business database, a public repository or logs. When rotating, keep every old version still referenced by existing ciphertext; switching the active version does not re-encrypt existing channels, drafts or task snapshots, and an old version may be removed only after migration is complete and no reference remains. A database backup does not replace a backup of the encryption keys.

See [.env.example](./.env.example) and the [authentication and session guide](./docs/authentication.md) for the full configuration. The reverse proxy must support streaming and WebSocket upgrades. When deploying with the [Compose file](./docker-compose.yml), replace the application image with the one built from this repository and set real database connections and secrets.

<a id="sr-limits"></a>

## Current boundaries

- **Channel scheduling** chooses a channel for the model the request names, based on call performance. It does not read prompts to choose a model, judge answer quality or promise a fixed SLA.
- **Coordination between instances**: scheduling statistics, cooldown and shared capacity pools live inside one instance. Channel RPM, TPM and daily budget are coordinated between instances that use the same main database, through persisted permits and a ledger. These are two different kinds of limit.
- **Protocol coverage**: suppliers can only use templates that are open and verified. Some asynchronous actions that depend on source material need the matching context; not every plugin or upstream action can be verified automatically.
- **Trust in statistics**: without traffic or trusted usage, values are shown as missing or unknown. Request estimates are not presented as completed usage, and purchase estimates are not presented as vendor invoices.
- **Roles**: in this first phase a supplier uses a dedicated account. There is no supplier self-registration, multi-employee organization or switching between consumer and supplier identities, and the purchase budget is not a supplier payment system.

Supplier permissions, limits and recovery rules are defined in the [channel supplier product plan](./design-plans/channel-supplier-role-product-plan.md) (Chinese). Scheduling background is in [SCHEDULING.md](./SCHEDULING.md); check algorithm details against the current source.

<a id="sr-changelog"></a>

## Changelog

Newest first, limited to changes you notice when using the gateway. The full record is the [commit history](https://github.com/d100000/bearrouter/commits/cubrouter-subscription/).

### 2026-12-29

- **Home page in eight screens, one message each**: the first screen keeps the slogan, one sentence and the way in. The two promises have a screen of their own, where 99.99% is the largest figure on the page. A plan card shows its name, its price and one sentence, with the details on the plans page. On the last screen the bear stands on the left and the text on the right
- **The bear is drawn differently**: its blocks are evenly spaced and never overlap, and their colours follow the light (white at the upper left, then pale violet, violet and deep violet towards the lower right), without the haze around it. It gathers in 1.3 seconds instead of about 2.6 and then moves as one surface. The discount figure is set in rows of dots
- **The home page opens sooner**: the page carries the slogan itself and shows it as soon as the styles arrive, before the scripts. The home page first loads only the texts it uses and gets the others afterwards, and the page states whether the site is set up and has a home page of its own, which saves two requests. On a simulated slow phone connection the first content appears after about 1.6 seconds instead of about 6.1
- **Brotli for static files, cached longer**: a browser that accepts Brotli gets it, a good tenth smaller than gzip. Files under `/static/` that carry a hash are cached for a year instead of a week. Behind a CDN, its settings decide
- **A branded loading screen for slow pages**: when a page is not drawn within 0.4 seconds, the bear mark and the site name are shown on a black screen and leave the moment the page is drawn. A page that is drawn in time never shows it, and it has no minimum duration. The home page does not show it and starts with its slogan. A site with a logo of its own shows that logo
- **Holiday effects load last, and the home page shows less of them**: the code that draws what falls and gathers is downloaded once the first screen is complete and the page is idle, on every page. On the home page one step less falls than the site is set to, and nothing gathers on the slogan or the main button of the first screen; the screens below are decorated as before. What a holiday draws is now drawn 30 times a second, so a page that sits open uses less of the processor
- **Motion effects can be switched off at the top right**: the header has a new Motion effects switch. Off, the moving blocks of the home page give way to a still picture of the bear and nothing falls or gathers on holidays, while the greeting and the colours stay. The choice is kept in the browser and needs no sign-in; the profile settings still switch a holiday off entirely

### 2026-12-28

- **Question before the sign-up email**: with email verification on, the sign-up page asks its arithmetic question before it sends a verification code, and only a right answer sends the email. Until now the answer was checked when the account was created, so a program that only triggered emails never met it. Every verification email takes a new question, including a resend; creating the account with the code asks no second one. Wrong answers and wrong codes both count as failures of the IP address and lead to the cooldown. Sites without email verification still ask when the account is created. `/api/verification` is now POST instead of GET, so a sign-up page left open during the upgrade has to be reloaded
- **A human check before every account email**: sign-up, password reset, email binding and notification addresses share one check. With Cloudflare Turnstile on, passing it is enough, and the arithmetic question appears only when it does not load; without Turnstile the question is always asked. Turnstile tokens are now checked for their purpose and website, so a token from signing in or from another website cannot send an email. A site with several domains lists them under "Allowed websites" in the Turnstile settings
- **Limits per address**: by default one address gets an email at most every 60 seconds, 3 an hour and 5 a day, with password resets counted separately. The numbers are under Sign-in and Sign-up Protection
- **Signs of abuse**: too many emails for one network, account or mail domain are recorded, and so are a low share of entered codes and a sudden rise in volume, which also notify the root user. Requests are refused only after "Refuse requests that look like abuse" is switched on: a sign-up is then led to third-party accounts and other requests are asked to come back later. The same page shows the emails of the last 24 hours
- **Notification addresses are confirmed first**: an address other than the account email needs a code before it can receive notices. An address entered before the upgrade is kept, but notices go to the account email until it is confirmed; an account without an email gets none by email
- **Upgrading**: `/api/reset_password` is now POST instead of GET and the Turnstile token moves to the `X-Turnstile-Token` header, so pages left open during the upgrade have to be reloaded
- **Two more lines on the plan cards**: a higher plan says how many times the quota of the lowest plan it holds, for example "4× the quota of Coding Plus", by whichever of the 5-hour, weekly and monthly quotas grows least. Below each button to buy it says that nothing is charged automatically when the plan ends; on a phone this is in the payment bar. The subscription page of the console shows the same

### 2026-12-27

- **Test email**: the Email & Notifications page of the system settings sends a test email to an address you enter, with the saved SMTP or Resend settings. If it fails, the page shows the reason the mail server gave, such as a wrong password or an unverified domain. If the server cannot be reached, the page only reports a network failure and the server log has the details.
- **Holiday themes**: 26 built-in themes instead of 10. New are the Lantern Festival, International Women's Day, St. Patrick's Day, Nowruz, Holi, Earth Day, Labour Day, Mother's Day, Children's Day, the Dragon Boat Festival, Father's Day, the June solstice, Tanabata, Qixi, World Teachers' Day and the Day of the Dead, each with its own drawings and greeting. All visitors see them, and they are **on after the upgrade**; turn single themes off or change their dates under System Settings → Style settings. Each new holiday takes its day and at most the two days before it.
- **Holidays that overlap**: where two themes meet, the shorter one is shown and the longer one returns after it; until now the one that started later won. Valentine's Day and the Lantern Festival still show inside the Spring Festival, and Holi is no longer hidden by the week of Easter.
- **Style settings**: the timeline of the year shows one row with what the site displays and opens a row for every theme on demand; the list of themes is sorted by the next start.
- **Home page background**: the burst of blocks behind the page no longer gets in the way of reading. Fewer blocks light up, they are fainter, and they keep away from text; the plans, the three promises and the three steps stand on a translucent dark pane. The bear, the routes and the discount figure look as before.
- **Home page performance**: the background drops to 30 frames a second 1.5 seconds after the last input, down from 3, and a large window no longer draws more pixels: in a 2560×1440 window a frame costs the graphics card about 30% less.
- **Chinese form of address**: the Simplified and Traditional Chinese interface, emails and notices now address the user as 你 throughout, where 您 and 你 were mixed before.
- **Models of a plan**: the plans page no longer lists the models of a plan as one long table in alphabetical order. It opens on the 6 most used, with a tab for every maker, a search by name, and sorting by questions or coding tasks from the column headings. The subscription page of the console shows the same. Where the model square has no recommended order, the most requested models come first.
- **New plans page**: the title states the discount, worked out from the plans on sale, for example "-90% on model quota". The plans stand side by side, each with its price beside what the same quota costs as you go, its quota, roughly how many coding tasks it covers on popular models, and a button that leads straight to the checkout. Further down a computer screen a payment bar follows, and on a phone all plans fit on one screen. While a holiday theme is on, a line above the plans in its colours has the lowest price, a button to buy and a countdown to the end of the holiday; it follows the switch of the holiday greeting. The comparison lists only what differs, and the payment methods that are open are named below the cards. The subscription page of the console shows the same. The subtitle of a plan now appears on its card; fill it in under plan management.

### 2026-12-26

- **Holiday themes**: the greeting of the current holiday, such as “Merry Christmas” or “Happy New Year”, is shown below the site name in the language of the interface, so that visitors can tell which holiday the decoration is for. It appears on the public pages, the sign-in page and in the console, and can be switched off on the Style settings page of the admin console.
- **Home page**: the first screen states “Low price and stable, 99.99% average SLA” and “100% official sources, never faked, checked 24 hours a day”, and a new section below the models explains them with three large figures. These are promises of the site to its users: make sure you can keep them before you deploy.
- **Plan discounts**: every plan states how much quota its monthly price buys and the discount this comes to, for example “$9.9 a month buys $36 of quota, -72%”, worked out from the price of the chosen period. It is shown on the home page, the plans page, the subscription page, in the first steps and at checkout, and to admins while they edit a plan. Charging is unchanged.
- **Creating API keys**: the first step for new users offers the default key to copy and a button for a new one. Later the overview keeps a “Connect another app” block, and an empty key list has a button too.
- **Usage of API keys**: the key list shows the current RPM of each key and what it spent today and in the last 30 days. “View logs” opens the usage logs with only the requests of that key. The first start after the upgrade fills in the last 30 days from the existing logs.
- **Request logs are kept for 3 months**: the usage log page says so. **After the upgrade, logs of requests, successful or failed, older than 3 months are deleted once a day and cannot be restored.** Refund, top-up, sign-in and management logs, orders, user data and the daily usage totals stay. To keep more, back up before upgrading and change the number of months under System Settings, log maintenance; 0 deletes nothing. Clean history logs on the same page now also deletes only request logs before the chosen time; it no longer deletes refund, top-up, sign-in and management logs.
- **Type size**: text and spacing are smaller across the site: 14px for body text and tables, 12px for notes, 24px for console page titles, and 36px high buttons and inputs. Text no longer grows with the window: on a large screen the console, plans, model, sign-in and checkout pages use these sizes too, and on the home page only the headlines and pictures grow.
- **Subscription page in the console**: choosing a plan, there and in the first steps, starts with monthly payment.
- **Default name and logo**: a site whose administrator set no system name or logo now shows BearRouter and the bear, also in the browser title and tab icon, in emails and in two-factor apps. Names and logos that were set stay. The page carries the name of the site before any script runs, so search engines and link previews read it too.

### 2026-12-25

- **Plans page**: the three plans are shown as membership cards. Choosing one shows its price, billing periods and contents, and roughly how many questions and coding tasks a month covers, estimated from the public model prices. The period that saves most is selected at first. On a phone the cards are swiped, and the price and payment button stay at the bottom.
- **Checkout page**: new plans, renewals, changes of period and VIP are now paid on a page of their own. It states what is bought, the total, and the amount in yuan that Alipay and WeChat Pay will charge. It opens without signing in and returns to the same choice after signing in or registering. An order shows its number and progress and survives a reload; once active, the page shows the API address and key.
- **When the quota runs out**: the subscription page lists three ways to go on: wait for the refill, use the balance, or upgrade for the price difference. Each is completed on that page.
- **Holiday themes**: 10 built-in themes for Christmas, New Year's Day, Lunar New Year, Valentine's Day, Eid al-Fitr, Easter, the Mid-Autumn Festival, Halloween, Diwali and Thanksgiving. Snow, petals or leaves drift behind the content and gather on headings, buttons and boxes; the pointer sweeps them off, and boxes get a matching drawing in the corner. Only the decoration changes: text, colors and functions stay the same. With reduced motion the picture stands still, and users can turn it off on their profile page.
- **Style settings**: under System Settings → Site & Branding → Style settings a super admin sees the timetable of the coming year and previews the style of any day, changes the dates of each theme, switches to a style at once until a chosen time, and sets how much falls and on which pages. The themes are on after the update, except on admin pages, and can be turned off there.
- **New home page**: redrawn from the BearRouter brand kit, with blocks in motion from top to bottom. They gather from all over the screen to the brand's bear, burst as the page scrolls, run along the routes to the models, write the saving that the plans on sale really give (such as “-80%”), spread behind the prices and are the bear again at the end. They give way to the pointer. The first screen ends with the vendors whose models the site carries, and the example request switches between models and between Python, Node.js and cURL. With reduced motion nothing flies apart.
- **Look of the whole site**: headings are bold; the sign-in, sign-up and error pages show the bear; public pages such as Model Square, Rankings and Plans start under a violet light; empty lists show the bear mark. Public pages grow with a large window instead of staying small in the middle of a 1920 or 2560 pixel wide screen. The mark is at `/brand/bear-mark.svg`: set it as the Logo in System settings to use it across the site.
- **Checkout, account pages and console**: the left half of the checkout is dark with a violet light and the bear, and stays in view while the page scrolls; long names of billing periods, as in Russian, no longer leave their tiles. The password pages, and sign-in and sign-up on a phone, show the bear too. The console starts under a faint violet light, tables without rows show the bear mark, and avatars are blue, violet or pink.
- **Logo files**: `/brand/` now has the bear mark as PNG in several sizes, the brand name as SVG with its letters as outlines, and both together, each for dark and for light backgrounds.
- **Site logo**: when the logo image does not load, the default logo is shown instead, and when that fails too only the site name, never a broken image.
- **Home page models**: the route map lists each vendor once by its brand and no longer names single models.
- **Subscription page in the console**: plans are chosen from the same cards as on the plans page, also in the first steps on the overview, and subscribers see their own card at the top with the quota and limits they bought.
- **Performance**: the home page draws 5,000 blocks instead of 8,000, each with a third fewer vertices, and half as many frames while nobody touches the page.
- **Home page**: the headline is now the slogan “Stronger models. Smaller bills.”, with the site name under it and as the heading of the last screen. The plans and popular models blocks each get one line: a fixed price per period, and switching models by changing one name. The site name comes from the System name setting.
- **Plans and models on the home page**: the plans block is headed by the saving the plans on sale really give, for example “GPT models up to 80% off” (the best monthly quota against the monthly price among plans that include a GPT model; without such a figure the heading is “Plans and pricing”), and each plan states how many times its monthly price the monthly quota is worth (also on the plans page). The models block is headed “Always the latest models”, shows how many models and vendors the site has, and lists models from different vendors first.
- **Languages**: header links that do not fit move into the menu button instead of being cut to two or three letters; the French home headline takes two lines; a plan name or description missing in the reader's language is shown in English before the default language, except to Chinese readers.

### 2026-12-24

- **Subscriptions**: plans are sold by the month, quarter or year. Their quota is an amount of money limited per 5 hours, per week and per month, with optional limits on concurrency and requests per minute. A user has one subscription at a time. A renewal is added after the current end; an upgrade pays the difference for the periods that have not ended and keeps the end date; a monthly plan can move to a longer period, and what was paid is deducted. There are no downgrades or refunds. A purchase is paid from the balance or online; when a payment arrives for something that is no longer possible or now costs less, the surplus goes to the balance. Later changes to a plan do not affect subscriptions already bought.
- **Quota and balance**: models in the plan use the subscription quota, without the group ratio, until a window is used up; every other request uses the balance. Under Subscription → Balance usage a user can turn the balance off or set a daily limit, and a refused request says why and what to do. An admin can keep a model balance-only; the model page shows whether a model can use subscription quota and which plans include it. The Midjourney proxy endpoints always use the balance.
- **VIP and ratios**: a new VIP membership gives discounts per model on balance usage, independent of subscriptions. An admin can also set model ratios for a single user, which come before the VIP discount.
- **Commission**: subscription orders (new, renewal, upgrade, change of period) pay the inviter the ratio set on the plan. VIP orders pay none.
- **Subscription codes**: a redemption code can be exchanged for a subscription period.
- **Subscriber management**: a new admin page lists each subscriber's end date, window usage, cost and margin. Opening one shows the daily curve, usage by model and orders, and lets an admin grant, extend, reset or stop the subscription. A cost board and subscription analytics are included.
- **Scheduled inspection**: once a day at a set time the site checks channels, errors, subscriptions and accounts and writes a report, optionally summarized by a model of your choice. Reports keep conclusions only. Failed requests are only counted with `ERROR_LOG_ENABLED=true`.
- **Console**: users no longer see groups, and a new key only needs a name. A default key is created at sign-up. The home page, console and admin pages share one dark style.
- **Home page**: one idea per screen, with the picture and the text changing sides. Particles form a brain that flies over and becomes a light bulb as the page scrolls, and gathers again at the end; the shape turns with the pointer, and particles spread and grow where it passes. Plans and popular models stand on plain black without particles. With reduced motion the picture stands still.
- **Text**: brighter, bolder and larger across the site. Body text is pure white, secondary text is white too, small text went from 9–12px to 11–14px, and table lines and outlines are easier to see. From a window width of 1920px and 2400px the whole interface grows to 112.5% and 125%, which helps on high-resolution screens and remote desktops. Chart text on the dashboard is white and grows with it.
- **Loading**: the first visit to the home page downloads about 0.9 MB of scripts instead of about 3 MB (compressed, with one language). Charts, system settings and the other languages are downloaded when they are needed, and the home page stops drawing while no particle shape is in view.
- **Languages**: an admin chooses the available languages and the default one (Simplified Chinese), and can enter plan texts per language. Errors returned by the AI API are always in English.
- **Rankings**: sample popularity can be generated daily for models without traffic. It only affects the ranking pages.
- **Interface**: the version number and latest GitHub commit are gone from the bottom right of the console and from the home page footer.

### 2026-12-20

- **Site notifications**: new global notifications. An admin adds them under System Settings → Console Content → Global Notifications, and every visitor sees them on every page, signed in or not. A notification is a floating banner or a popup that must be acknowledged, with a type, an optional title and an optional start and end time. A visitor who dismisses one does not see it again until its text changes. Up to 20 notifications.
- **Sign-up verification**: signing up now requires the answer to an arithmetic question. A question works once and expires after 10 minutes, and the server judges the answer, how long it took and how it was entered: the answer must be typed by hand (pasted answers and keys that arrive too fast or at identical intervals are rejected), and the page must have seen mouse movement, touches or keyboard navigation. The browser reports key timings and pointer positions only, never what was typed. These checks stop simple scripts, not a program built to imitate a person; each can be switched off under System Settings → Authentication → Sign-in and Sign-up Protection.
- **Sign-in cooldown**: after 10 failed sign-ins from one IP address, that address cannot sign in for 15 minutes; every further 10 failures bring a 3-hour cooldown, and the length returns to 15 minutes only after 24 hours without a failure. Failed sign-up verifications are counted the same way, separately. The sign-in and sign-up pages show the countdown. The new Sign-in Cooldowns admin page lists the addresses in cooldown, the time left and past cooldowns, and lets an admin release one. The counts and lengths are adjustable under Sign-in and Sign-up Protection. During a cooldown, passkey sign-in is refused as well; third-party sign-in (OAuth, WeChat, Telegram) is not affected. IPv6 addresses are counted per /64 network. The count uses the client address the gateway resolves: behind a reverse proxy or CDN, set `TRUSTED_PROXIES` to the proxy's addresses, otherwise all visitors share one count or a client can forge its address. If you cannot confirm this, switch the cooldown off first.
- **Commission**: on top of the invitation rewards, inviters can now earn a share of what the users they invited spend. An admin sets the default ratio and the inviter levels under System Settings → Billing & Payment → Invitation Commission; each level has its own ratio and upgrade thresholds, checked against invitee spending, the number of invitees, or both. The number of invitees is the number of accounts that signed up through the user's invitation. Levels are upgraded automatically and never lowered automatically, and an admin can also set a user's level, lock it, or give the user a ratio of their own from "Commission settings" in the user list, which has a new Commission column. When a level is removed, the users who held it return to the default ratio. The wallet shows the user's level, ratio and progress to the next level. Commission is settled about every 5 minutes into the invitation reward balance and is used through "Transfer to Balance" as before. Spending from before the commission was switched on, spending covered by the sign-up gift, and spending while it was off earn nothing; spending that follows a refund is not paid twice. Off by default; switching it on requires the payment compliance confirmation.
- **Commission management**: the admin sidebar has a new Commission Management page. It shows the site's totals (inviters, invited accounts, invitee spending, commission paid) and, for each inviter, the commission ratio, the number of invitees, invitee spending, commission earned and the invitation reward balance. The list can be searched by username, display name or user ID, and sorted by commission earned, invitee spending or the number of invitees. "View invitees" lists the accounts one inviter brought in, with what each has spent, the commission it produced and the time of the last settlement; "Commission settings" is the same dialog as in the user list. The page shows running totals: the system keeps no record of single commission payments.
- **Token groups**: a token with several Auto groups now asks them in order on every request, moving to a later group only when the earlier ones cannot serve. A channel a session is bound to in a later group is preferred once routing reaches that group; before, a bound session went straight to that group. The default limit of groups per token changes from 5 to 4: on a site that never saved "Maximum custom groups per token", a token with 5 groups uses the first 4, and the limit can be raised again under Group Pricing.
- **Suppliers**: creating a supplier account and submitting a supplier channel no longer require HTTPS and a Secure session cookie, so they work on a plain HTTP deployment; before, they were refused with "Supplier credentials require HTTPS and secure session cookies". Credentials are still stored encrypted and never returned by a management API. On a plain HTTP deployment keys and passwords cross the network unencrypted, so use HTTPS in production. A supplier's upstream address must still be HTTPS.
- **Scheduling**: when a group and model include supplier channels, routing first chooses between the suppliers and the platform-owned channels, then chooses a channel inside the chosen supplier. The scheduling center used to compare all channels directly, so its dynamic weight and predicted routing probability did not match the real split. It now computes both levels, marks supplier channels, and shows in the "Initial configured weight" column the platform pool weight and priority that the first level uses. A platform-owned channel left at the default weight of 0 receives no first selection beside a supplier pool, whose weight is at least 1; to share traffic, give the platform channels a weight or turn off "Keep configured weights" in the scheduling settings. Routing itself is unchanged.

### 2026-12-19

- **Wallet**: the entry for buying redemption codes is now a card with a "Buy redemption code" button above the code field, instead of a line of small text below it. On phones the button takes the full width. It still appears only when an administrator has set the "Top-Up Link".
- **Upstream sync**: merged upstream new-api up to 2026-12-19, keeping this project's routing and supplier extensions. `gemini-helium` models support thinking levels; Chat Completions requests relayed through a Responses channel accept flat custom tools (`type: custom`) and the matching `tool_choice`; a single reference image for Doubao video is sent as the first frame instead of being dropped; Bailian image models mapped to a custom upstream model ID no longer fail validation; the new environment variables `PLUGIN_CONCURRENCY`, `PLUGIN_MAX_PARKED` and `PLUGIN_IDLE_POOL_SIZE` tune each plugin's concurrency, waiting limit and idle runtime pool.

### 2026-12-18

- **Server traffic**: only the interfaces that hold the default route are counted. Virtual interfaces such as docker0, veth and WireGuard used to be counted too, so a server running Docker or a VPN counted the same bytes more than once, and containers starting or stopping marked the current cycle as incomplete and hid the projection. The network rate in the overview counts the same interfaces. Without a default route, all active non-loopback interfaces are still counted; inside a container, only the container's own traffic is visible. **Upgrade note**: on a server that counted virtual interfaces, the cycle in progress at the upgrade keeps the bytes counted twice before it and shows as incomplete.

### 2026-12-08

- Supplier channels that pass testing can finish publication after a restart. Publication and group edits check current permissions. The workbench accepts Chinese group names within the character limit.
- A GLM channel with an active plan stays enabled when quota windows are temporarily unavailable. Balance details use the remaining credits reported by Zhipu when available.

### 2026-12-07

- **Suppliers**: publishing without review. Once a supplier has "Publishable groups", it selects among them when it adds or changes a channel. Saving starts a test, and the models that pass go live in the selected groups without an administrator's review; a version that fails its test is not published and the published configuration keeps serving. A change to a published channel keeps the priority and weight an administrator set. A new channel goes live with priority 0 and weight 0: the supplier's channels share traffic evenly while none of them has a weight, and once an administrator has given other channels a weight, the new one only serves when the others are unavailable until it gets a weight too. Suppliers left at "Allow publishing to all groups", and channels an administrator submits for a supplier, keep the previous flow: an administrator reviews and publishes them. **Upgrade note**: suppliers that already have publishable groups publish on their own after the upgrade.
- **Suppliers**: a supplier can pause and resume its own published channels in the workspace and set their priority. A paused channel takes no new requests and the WebSocket connections that run through it are closed. Resuming does not enable a channel that an administrator or a health check disabled, and an administrator who enables a channel also lifts the supplier's pause. A higher priority number is preferred; it only ranks the supplier's own channels against each other, and groups and weight stay unchanged. Both actions only work on channels that belong to the supplier, including those an administrator added for it, and are not offered for a channel that is not published yet. The "Priority" column of a supplier's channel list shows the real value; it always read 0 before.
- **Suppliers**: the channel details in the supplier workspace show the channel's groups and the groups a version under test will go live in.
- **Channels**: Zhipu GLM channels show their GLM plan and the credits left on the channel page. A Zhipu channel on the default address or `glm-coding-plan`, or a channel of any type whose address is on `open.bigmodel.cn`, counts as a Zhipu GLM channel; its query goes to Zhipu's open platform only, never to another address set on the channel. Clicking the balance in the "Used / Remaining" column ("GLM plan" before the first query) reads the GLM Coding Plan's 5-hour and weekly credits (used, limit, remaining and reset time), the plan's name, billing cycle, status, subscription period, next renewal date, renewal price, whether payment is pending and whether it renews automatically, and the pay-as-you-go balance. The list shows the fullest credit window (such as "3% used"), with a warning icon when an unpaid renewal is due within 7 days or the plan is not active. An account without a plan shows its pay-as-you-go balance in CNY, converted to the USD balance at the exchange rate. "Update all balances" refreshes these channels too, and a channel with a plan is not disabled automatically because its pay-as-you-go balance is 0. The international platform z.ai, multi-key channels and supplier channels are not supported yet. The usage windows in every channel's balance tooltip now also show what is left.

### 2026-12-05

- **Suppliers**: publishable groups. Turn off "Allow publishing to all groups" when adding or editing a supplier to choose the groups its channels may be published to. Publishing, routing changes, the general channel editor and tag-wide group edits all enforce the selection. Narrowing it is refused while a published channel still uses a group outside it; change that channel's routing first. Existing suppliers stay unrestricted.
- **Suppliers**: the supplier list shows each supplier's publishable groups; the publish dialog offers only those groups, preselects the group when there is just one, and states that priority and weight rank a channel among the same supplier's channels.

### 2026-11-25

- **Channels**: a Details button beside a channel's health opens its success rate, first-token time, RPM and latest 20 requests. The list can show failures only, a request expands to its error message and retry chain, and one click opens the usage logs filtered by the channel.
- **Channels**: Request Header Override takes the variables `{user_id}`, `{channel_id}`, `{model}`, `{original_model}`, `{timestamp}` and `{timestamp_ms}`, so a channel can send the user ID, the channel ID, the model name and the request time to its upstream in request headers. A header is left out when the request has no value for one of its variables.
- **Fixes**: a request retried on another channel carried the previous channel's header overrides (when that channel had a parameter override); every attempt now uses only its own channel's configuration. Values a parameter override copies from a client header or the request body are no longer treated as templates, so `{api_key}` and the other variables in them are sent as written.
- **Usage logs**: a request that followed a channel affinity shows the affinity ID in the tooltip of its channel (an 8-character fingerprint of the session value, shared by the requests of one session). The statistics dialog behind the star uses the same name.
- **Routing**: with no other channel available, the remaining retries go to the channels already tried in the current priority tier, up to the configured retry count. A supplier still receives a request at most once.
- **Routing**: fixed a lower tier receiving a flat tenth of the traffic under strict priority; a session in use during a higher-tier outage is no longer treated as idle and moved when the outage ends; a status change of one key of a multi-key channel is no longer skipped.
- **Error analysis**: each calendar day is collected once and reused between reports, so the daily report reads one new day of logs; the DeepSeek, Kimi and GPT presets request JSON output; issues in a report can be filtered by severity, channel and model.
- **Error analysis**: fixed clean-request counts drifting after a restart, authentication and rate-limit errors being taken for oversized requests, findings lost when a split analysis failed later, and incomplete call statistics after resuming.
- **Docs**: English README, use cases, Security and Getting help sections, contributing guide.

### 2026-11-24

- **Error analysis**: presets for DeepSeek V4.1 Flash, DeepSeek V4 Pro, Kimi K3, Kimi K3.1 Pro, GPT-6.2 Sol and Claude Opus 5.5; after entering the analysis model's address and key, the model list can be fetched and recognized models get a matching context budget.
- **Error analysis**: the same failure across channels and models becomes one issue, analyzed in packs sized to the model's context and in parallel; the report states severity, affected requests and the channels and models involved; clean requests are counted, not stored one by one.
- **Error analysis**: no more failures because the request is too long: more oversize errors are recognized and split automatically, a truncated answer is retried with a larger output limit, and an interrupted analysis can continue.

### 2026-11-23

- **Routing**: priority tiers are strict by default, and a lower tier only receives what the higher tier cannot carry; inside a tier traffic follows the configured weights, and retries use the same weighted draw as first attempts.
- **Routing**: cooldown counts consecutive failed requests, so a failing channel also cools down for low-traffic models.
- **Session stickiness**: a session yields only while its bound channel keeps failing; a session that moved to a lower tier returns to the higher tier after 5 idle minutes.
- **Routing and suppliers**: stability improvements for smart routing and the supplier channel workflow.

### 2026-11-17

- Merged upstream new-api v1.0.0-rc.51, keeping this project's routing and supplier extensions.

<a id="sr-faq"></a>

## FAQ

**How does this relate to new-api?**
The project is built on new-api. It keeps new-api's channels, tokens, billing and console, and adds adaptive scheduling, the supplier workspace, channel limits and error analysis. The latest merged upstream version is v1.0.0-rc.51.

**Can I use the upstream image?**
No. The upstream image does not contain this project's extensions; build the image from this repository as described in [Quick start](#sr-start).

**Which databases are supported?**
SQLite, MySQL ≥ 5.7.8 and PostgreSQL ≥ 9.6 for the main database; the log database additionally supports ClickHouse.

**What should I know about running several instances?**
Scheduling statistics, cooldown and shared capacity pools work inside one instance; channel RPM, TPM and daily budget are coordinated between instances through the main database. See [Current boundaries](#sr-limits).

<a id="sr-development"></a>

## Local development

The backend uses Go, Gin and GORM; the frontend uses React 19, TypeScript, Rsbuild, TanStack, Base UI and Tailwind CSS 4. The Go version of the root module is in [go.mod](./go.mod), currently Go 1.26.10; the frontend uses Bun 1.4.4. Dependency versions are those in the repository files.

```bash
# Build the frontend assets the backend embeds
cd web
bun install --frozen-lockfile
bun run build
cd ..

go run .
```

For frontend hot reload, run in another terminal:

```bash
cd web
bun run dev -- --host 127.0.0.1 --port 5173
```

Open [http://localhost:5173](http://localhost:5173); the development server proxies API requests to `http://localhost:3000`. `make dev-api` starts a source-built PostgreSQL / Redis development stack. Build the frontend before building or testing the root module, so the embedded assets are not cleaned during the build.

| Directory | Responsibility |
| --- | --- |
| `controller/`, `middleware/`, `router/` | Management APIs, access checks and routes |
| `service/`, `model/` | Scheduling integration, task handling, data models, supplier and channel permit ledger |
| `pkg/scheduler/` | Scheduling windows, scoring, capacity and recovery policy |
| `relay/` | Upstream request and response handling |
| `relaykit/`, `tokenkit/` | Independent modules for protocol conversion and token counting |
| `web/` | Admin console, supplier workspace and user interface |
| `plugins/tasks/` | JavaScript asynchronous task plugins |

<a id="sr-contributing"></a>

## Contributing

Bug reports, documentation fixes and code are welcome. The process is in the [contributing guide](./CONTRIBUTING.md#english); please follow the [Code of Conduct](./.github/CODE_OF_CONDUCT.md). Read [AGENTS.md](./AGENTS.md) before changing code, and [web/AGENTS.md](./web/AGENTS.md) for frontend work. Submit only files related to the task, and verify permission, metering, ledger and protocol behavior that you change.

Common checks:

```bash
# Repository root, after the frontend build
go test ./...
go build ./...

# In web/
bun run lint
bun run typecheck
bun run test
bun run build
```

`relaykit/` and `tokenkit/` build independently; when changing them, run `GOWORK=off go test ./...` and `GOWORK=off go build ./...` in their directories. Changes that affect database behavior must also be verified on SQLite, MySQL and PostgreSQL.

[Open an issue](https://github.com/d100000/bearrouter/issues) · [Open a pull request](https://github.com/d100000/bearrouter/pulls) · [Recent changes](https://github.com/d100000/bearrouter/commits/cubrouter-subscription/)

<a id="sr-security"></a>

## Security

Please do not disclose security vulnerabilities in public issues.

- Vulnerabilities in the features this project adds (scheduling, suppliers, channel limits, error analysis): report them through this repository's [private vulnerability reporting](https://github.com/d100000/bearrouter/security/advisories/new).
- Vulnerabilities that also exist in upstream new-api: report them to the upstream project as described in the [security policy](./.github/SECURITY.md).

<a id="sr-support"></a>

## Getting help

| Need | Where |
| --- | --- |
| Bug reports, feature requests | [GitHub Issues](https://github.com/d100000/bearrouter/issues) |
| Scheduling metrics, weight formula, operator workflow | [SCHEDULING.md](./SCHEDULING.md) (Chinese) |
| Supplier permissions, limits and recovery rules | [Channel supplier product plan](./design-plans/channel-supplier-role-product-plan.md) (Chinese) |
| Authentication and login sessions | [docs/authentication.md](./docs/authentication.md) |
| Channels, tokens, billing and other base features | [new-api documentation](https://docs.newapi.ai/) |

<a id="sr-upstream"></a>

## Upstream and license

BearRouter extends [SmartRouter-v2](https://github.com/d100000/SmartRouter-v2), is built on **new-api / QuantumNous** and is licensed under [AGPLv3](./LICENSE) with the additional terms in [NOTICE](./NOTICE). The original project's identifiers, author attribution and third-party notices are preserved; dependency licenses are in [THIRD-PARTY-LICENSES.md](./THIRD-PARTY-LICENSES.md).

The original upstream README is kept in full below. Its screenshots, partners, release channels and image instructions belong to the upstream project; to deploy this fork, build it as described under "Quick start" above.

<details>
<summary>Original upstream New API README, attribution and license</summary>

<div align="center">

![new-api](/web/public/logo.png)

# New API

**An AI gateway for models, applications, and agents**

<p align="center">
  <a href="./README.zh_CN.md">简体中文</a> |
  <a href="./README.zh_TW.md">繁體中文</a> |
  <strong>English</strong> |
  <a href="./README.fr.md">Français</a> |
  <a href="./README.ja.md">日本語</a>
</p>

<p align="center">
  <a href="https://raw.githubusercontent.com/Calcium-Ion/new-api/main/LICENSE">
    <img src="https://img.shields.io/github/license/Calcium-Ion/new-api?color=brightgreen" alt="license">
  </a>
  <a href="https://github.com/Calcium-Ion/new-api/releases/latest">
    <img src="https://img.shields.io/github/v/release/Calcium-Ion/new-api?color=brightgreen&include_prereleases" alt="release">
  </a>
  <a href="https://github.com/users/Calcium-Ion/packages/container/package/new-api">
    <img src="https://img.shields.io/badge/docker-ghcr.io-blue" alt="docker">
  </a>
  <a href="https://hub.docker.com/r/CalciumIon/new-api">
    <img src="https://img.shields.io/badge/docker-dockerHub-blue" alt="docker">
  </a>
  <a href="https://atomgit.com/QuantumNous/new-api" target="_blank">
    <img alt="AtomGit G-Star" src="https://atomgit.com/QuantumNous/new-api/star/badge.svg"/>
  </a>
</p>

<p align="center">
  <a href="https://trendshift.io/repositories/20180" target="_blank">
    <img src="https://trendshift.io/api/badge/repositories/20180" alt="QuantumNous%2Fnew-api | Trendshift" style="width: 250px; height: 55px;" width="250" height="55"/>
  </a>
  <br>
  <a href="https://hellogithub.com/repository/QuantumNous/new-api" target="_blank">
    <img src="https://api.hellogithub.com/v1/widgets/recommend.svg?rid=539ac4217e69431684ad4a0bab768811&claim_uid=tbFPfKIDHpc4TzR" alt="Featured｜HelloGitHub" style="width: 250px; height: 54px;" width="250" height="54" />
  </a>
  <a href="https://atomgit.com/QuantumNous/new-api" target="_blank">
    <img alt="AtomGit G-Star" src="https://atomgit.com/QuantumNous/new-api/star/new_badge.svg" width="250" height="55" />
  </a>
</p>

<p align="center">
  <a href="#screenshots">Screenshots</a> •
  <a href="#capabilities">Capabilities</a> •
  <a href="#quick-start">Quick start</a> •
  <a href="#deployment">Deployment</a> •
  <a href="#development">Development</a> •
  <a href="#documentation">Documentation</a>
</p>

</div>

---

## 📝 Project Description

New API is a self-hosted AI gateway for applications, agents, and teams. Connect upstream model services, expose a consistent API to your clients, and manage routing, access, usage, and costs in one place.

Use it to share authorized model access across a team, switch providers without configuring every client again, or operate a private multi-model service with a web console. Upstreams include OpenAI, Anthropic, Google Gemini, Azure OpenAI, AWS Bedrock, Vertex AI, DeepSeek, Qwen, and other compatible services.

> [!NOTE]
> This is an open-source project developed based on [One API](https://github.com/songquanpeng/one-api)

<!-- -->

> [!IMPORTANT]
> - This project is intended solely for lawful and authorized AI API gateway, organization-level authentication, multi-model management, usage analytics, cost accounting, and private deployment scenarios.
> - Users must lawfully obtain upstream API keys, accounts, model services, and interface permissions, and must comply with upstream terms of service and applicable laws and regulations.
> - Users should ensure their use complies with upstream terms of service and applicable laws and regulations.
> - When providing generative AI services to the public, users should comply with applicable regulatory requirements and fulfill all filing, licensing, content safety, real-name verification, log retention, tax, and upstream authorization obligations required by their jurisdiction.

<!-- -->

> [!WARNING]
> When operating this project as a public generative AI service or API resale service, users should first complete all required filing, licensing, content safety, real-name verification, log retention, tax, payment, and upstream authorization obligations.

---

<a id="screenshots"></a>

## Screenshots

Accounts, channels, plugin installation states, usage, prices, and costs shown below are simulated data. The marketplace displays the official plugin catalog. Click an image to view it at full size.

| Usage dashboard | Plugin marketplace |
| --- | --- |
| [![Usage dashboard with simulated requests, costs, and performance metrics](assets/screenshots/dashboard.en.jpg)](assets/screenshots/dashboard.en.jpg) | [![Official plugin marketplace with simulated installation status](assets/screenshots/plugin-marketplace.en.jpg)](assets/screenshots/plugin-marketplace.en.jpg) |
| **Model square** | **Usage logs** |
| [![Model square with simulated model pricing and availability](assets/screenshots/models.en.jpg)](assets/screenshots/models.en.jpg) | [![Usage logs with simulated tokens, costs, and response times](assets/screenshots/usage-logs.en.jpg)](assets/screenshots/usage-logs.en.jpg) |

---

## 🤝 Trusted Partners

<p align="center">
  <em>No particular order</em>
</p>

<p align="center">
  <a href="https://www.cherry-ai.com/" target="_blank">
    <img src="./docs/images/cherry-studio.png" alt="Cherry Studio" height="80" />
  </a>
  <a href="https://bda.pku.edu.cn/" target="_blank">
    <img src="./docs/images/pku.png" alt="Peking University" height="80" />
  </a>
  <a href="https://www.aliyun.com/" target="_blank">
    <img src="./docs/images/aliyun.png" alt="Alibaba Cloud" height="80" />
  </a>
  <a href="https://io.net/" target="_blank">
    <img src="./docs/images/io-net.png" alt="IO.NET" height="80" />
  </a>
</p>

---

## 🙏 Special Thanks

<p align="center">
  <a href="https://www.jetbrains.com/?from=new-api" target="_blank">
    <img src="https://resources.jetbrains.com/storage/products/company/brand/logos/jb_beam.png" alt="JetBrains Logo" width="120" />
  </a>
</p>

<p align="center">
  <strong>Thanks to <a href="https://www.jetbrains.com/?from=new-api">JetBrains</a> for providing free open-source development license for this project</strong>
</p>

---

<a id="capabilities"></a>

## Capabilities

| Area | What you can do |
| --- | --- |
| Model access | Use OpenAI Chat Completions, Responses, Anthropic Messages, and Gemini APIs; stream responses and use tools, reasoning, and multimodal inputs where supported |
| Routing | Configure model mappings, channel priorities and weights, retries, channel affinity, and multiple upstream keys |
| Usage and costs | Manage quotas, subscriptions, usage logs, cache accounting, and expression-based pricing for different usage tiers |
| Access control | Manage users, groups, fine-grained permissions, and API key restrictions; use OAuth/OIDC, passkeys, two-factor authentication, and login session management |
| Asynchronous tasks | Extend image, video, and other task APIs with JavaScript plugins, including task status and output retrieval |
| Web console | Configure channels and models, inspect usage and audit logs, and try models in the playground; available in English, Simplified Chinese, Traditional Chinese, French, Japanese, Russian, and Vietnamese |

### Protocols and endpoints

| Interface | Common endpoints |
| --- | --- |
| OpenAI Chat / Responses | `POST /v1/chat/completions`, `POST /v1/responses` |
| Anthropic Messages | `POST /v1/messages` |
| Gemini | `POST /v1beta/models/{model}:generateContent`, `POST /v1beta/models/{model}:streamGenerateContent` |
| Realtime / Responses WebSocket | `GET /v1/realtime`, `GET /v1/responses` (WebSocket upgrade) |
| Images / audio | `/v1/images/generations`, `/v1/images/edits`, `/v1/audio/speech`, `/v1/audio/transcriptions`, `/v1/audio/translations` |
| Embeddings / rerank | `POST /v1/embeddings`, `POST /v1/rerank` |
| Task plugins | `POST /v1/tasks/{pluginKey}`, `GET /v1/tasks/{taskId}`, plus routes declared by each plugin |

[RelayKit](./relaykit/README.md) provides request, response, and streaming conversion between the four text protocols. Available features depend on the channel, upstream model, and conversion path; protocol-specific tools and fields may not map exactly. WebSocket support also requires a compatible upstream and channel configuration.

This README describes the current source tree. Check the release notes for the version you deploy.

<a id="quick-start"></a>

## Quick start

### Try locally with Docker

This starts a single instance with SQLite and binds it to localhost:

```bash
mkdir -p data
docker run --name new-api -d --restart unless-stopped \
  -p 127.0.0.1:3000:3000 \
  -e TZ=Asia/Shanghai \
  -v "$(pwd)/data:/data" \
  calciumion/new-api:latest
```

Open [http://localhost:3000](http://localhost:3000) and complete the setup wizard to create the administrator account. The `data` directory persists the SQLite database across container replacements.

### Make your first request

1. Add a channel with your upstream API key, available models, and group assignment; run a channel test.
2. Configure model pricing and ensure the user has quota or a valid subscription.
3. Create an API key in the console with access to the same group and models.
4. Set your client's base URL to `http://localhost:3000/v1` for OpenAI-compatible clients and use the **New API-issued key**.

Set `NEW_API_KEY` in your shell to that key. List the models accessible to it:

```bash
curl --fail-with-body http://localhost:3000/v1/models \
  -H "Authorization: Bearer ${NEW_API_KEY}"
```

Then call Responses, replacing `your-enabled-model` with an enabled model that supports this interface:

```bash
curl --fail-with-body http://localhost:3000/v1/responses \
  -H "Authorization: Bearer ${NEW_API_KEY}" \
  -H "Content-Type: application/json" \
  -d '{"model":"your-enabled-model","input":"Hello!"}'
```

<a id="deployment"></a>

## Deployment

### Docker Compose

The repository's [Compose configuration](./docker-compose.yml) starts **New API + PostgreSQL + Redis** by default. It also contains examples for MySQL and a separate ClickHouse log database.

```bash
git clone https://github.com/QuantumNous/new-api.git
cd new-api
```

Before starting, edit `docker-compose.yml`: replace the database and Redis example passwords in both the services and connection strings, and set a persistent random `SESSION_SECRET` (generate one with `openssl rand -hex 32`). For an HTTPS console, configure `SESSION_COOKIE_SECURE=true` and `SESSION_COOKIE_TRUSTED_URL` with its exact public HTTPS origin.

```bash
docker compose up -d
docker compose logs -f new-api
```

### Storage and configuration

| Component | Options |
| --- | --- |
| Main database | SQLite, MySQL ≥ 5.7.8, or PostgreSQL ≥ 9.6 |
| Separate log database | Configure with `LOG_SQL_DSN`; also supports ClickHouse |
| Cache | Optional Redis plus in-memory caching; use shared Redis when application nodes need shared rate limits |
| Container platforms | Linux amd64 / arm64 |

| Variable | Purpose |
| --- | --- |
| `SQL_DSN` | Main database connection; unset uses SQLite |
| `LOG_SQL_DSN` | Optional separate log database connection |
| `REDIS_CONN_STRING` | Redis connection string |
| `SESSION_SECRET` | Persistent authentication secret; all nodes must use the same value |
| `CRYPTO_SECRET` | Defaults to `SESSION_SECRET`; nodes sharing Redis must use the same effective value |
| `SESSION_COOKIE_SECURE` | Set to `true` for an HTTPS console; enables Secure refresh cookies and strict refresh/logout origin checks |
| `SESSION_COOKIE_TRUSTED_URL` | Required in Secure mode: comma-separated exact HTTPS origins, without paths or wildcards; leave unset for local HTTP |
| `TRUSTED_PROXIES` | Trusted reverse-proxy IPs/CIDRs, or `none`; explicitly configure for your network |

See the [environment example](./.env.example), [environment reference](https://docs.newapi.ai/en/docs/installation/config-maintenance/environment-variables), and [authentication and session guide](./docs/authentication.md) for full configuration. Configure container variables in Compose's `environment` or `env_file`; copying `.env.example` alone does not inject variables into the container.

For production, put the console behind HTTPS and configure your reverse proxy for streaming and WebSocket upgrades. Persist and back up the database and mounted data. Multi-node deployments must share the main database and authentication secrets; separate Redis instances or in-memory rate limiters count limits independently per node. The session guide describes propagation behavior for each topology.

Pin an image version from [Releases](https://github.com/QuantumNous/new-api/releases), review its upgrade notes, and back up before upgrading. The `latest` tag follows published builds and can change; migrations and compatibility must be assessed for your existing installation.

<a id="development"></a>

## Development and extensions

The backend uses Go and Gin. The web console uses React 19, TypeScript, Rsbuild, TanStack, and Tailwind CSS 4. Use Bun for frontend dependencies and scripts; see [go.mod](./go.mod) for the Go language baseline and [Dockerfile](./Dockerfile) for the container build toolchain.

Build the frontend before starting the backend, which embeds `web/dist`:

```bash
# Repository root
cd web
bun install --frozen-lockfile
bun run build
cd ..
go run .
```

In a second terminal, start the frontend development server:

```bash
cd web
bun run dev -- --port 5173
```

Open [http://localhost:5173](http://localhost:5173); the development server proxies API requests to the backend on port 3000. For a containerized development backend, see [docker-compose.dev.yml](./docker-compose.dev.yml) and the `make dev` target in [makefile](./makefile).

| Location | Responsibility |
| --- | --- |
| `router/`, `middleware/`, `controller/` | HTTP routes, access checks, and API handlers |
| `relay/` | Upstream adapters and request routing |
| `service/`, `model/` | Business logic and persistence |
| [relaykit/](./relaykit/README.md) | Independently buildable Go module for protocol DTOs and conversions |
| [plugins/tasks/](./plugins/tasks/) | JavaScript task plugins; see [Task Plugin API v1](./pluginkit/v1.md) for authoring and host boundaries |
| `web/` | Web console; see [frontend conventions](./web/AGENTS.md) |
| [electron/](./electron/README.md) | Desktop wrapper and packaging |

Read [AGENTS.md](./AGENTS.md) before contributing. Run checks appropriate to your change, including `make test` for the Go modules and `bun check -b`, `bun run lint`, `bun run test`, and `bun run build` in `web/` for frontend changes. Changes to RelayKit must also pass `GOWORK=off go build ./...` from `relaykit/`.

<a id="documentation"></a>

## Documentation and community

| Resource | Link |
| --- | --- |
| Official documentation | [Guides](https://docs.newapi.ai/en/docs) · [Installation](https://docs.newapi.ai/en/docs/installation) · [API reference](https://docs.newapi.ai/en/docs/api) |
| Project exploration | [DeepWiki](https://deepwiki.com/QuantumNous/new-api) |
| Questions and discussion | [FAQ](https://docs.newapi.ai/en/docs/support/faq) · [Community](https://docs.newapi.ai/en/docs/support/community-interaction) |
| Bugs and feature requests | [GitHub Issues](https://github.com/QuantumNous/new-api/issues) |
| Security reports | Follow the [security policy](./.github/SECURITY.md) for private reporting |

For bug reports, include the version, deployment method, reproduction steps, and redacted logs. Documentation, translations, provider integrations, and focused regression tests are all welcome contributions.

---

## 🔗 Related Projects

### Upstream Projects

| Project | Description |
|------|------|
| [One API](https://github.com/songquanpeng/one-api) | Original project base |
| [Midjourney-Proxy](https://github.com/novicezk/midjourney-proxy) | Midjourney interface support |

### Supporting Tools

| Project | Description |
|------|------|
| [new-api-key-tool](https://github.com/Calcium-Ion/new-api-key-tool) | Key quota query tool |
| [new-api-horizon](https://github.com/Calcium-Ion/new-api-horizon) | New API high-performance optimized version |

---

## 📜 License

This project is licensed under the [GNU Affero General Public License v3.0 (AGPLv3)](./LICENSE).

Additional terms under AGPLv3 Section 7 apply. Modified versions must preserve
the author attribution notice `Frontend design and development by New API
contributors.` in the appropriate legal notices and in any prominent about,
legal, footer, or attribution location presented by the user interface.

Modified versions that present a user interface must also preserve a visible
link to the original project: <https://github.com/QuantumNous/new-api>.

This is an open-source project developed based on [One API](https://github.com/songquanpeng/one-api) (MIT License).

If your organization's policies do not permit the use of AGPLv3-licensed software, or if you wish to avoid the open-source obligations of AGPLv3, please contact us at: [support@quantumnous.com](mailto:support@quantumnous.com)

See [NOTICE](./NOTICE) and [third-party licenses](./THIRD-PARTY-LICENSES.md) for attribution and dependency notices.

---

## 🌟 Star History

<div align="center">

[![Star History Chart](https://api.star-history.com/svg?repos=Calcium-Ion/new-api&type=Date)](https://star-history.com/#Calcium-Ion/new-api&Date)

</div>

---

<div align="center">

### 💖 Thank you for using New API

If this project is helpful to you, welcome to give us a ⭐️ Star！

**[Official Documentation](https://docs.newapi.ai/en/docs)** • **[Issue Feedback](https://github.com/Calcium-Ion/new-api/issues)** • **[Latest Release](https://github.com/Calcium-Ion/new-api/releases)**

<sub>Built with ❤️ by QuantumNous</sub>

</div>

</details>
