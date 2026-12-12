# Hostleaf GA4 reporting

Use the [Hostleaf property](https://analytics.google.com/analytics/web/#/a392586452p544132876/admin) for the marketing site and dashboard. The web stream is `https://hostleaf.cloud`. Visitors to hosted projects and actions taken through the API or MCP are outside this browser funnel. Use the platform traffic reports for hosted sites.

## What to watch

Start with **weekly users who publish a homepage**. Count distinct users with `homepage_published`. Saving the root `index.html` from the editor and uploading it both qualify. An asset-only upload does not. This measures a successful write. It cannot establish that a visitor loaded a working site.

| Question | GA4 report or exploration |
| --- | --- |
| Which sources bring people who publish? | In Traffic acquisition compare users, sessions and key events by session source / medium and campaign. In Explore break down signups and publishers by first user source / medium. |
| Where do new users stop? | Create a closed user funnel with indirect steps from `sign_up` → `project_created` → `homepage_published` → `site_url_copied` or `site_opened`. Use a seven-day window and compare by device category. |
| Which landing sections work? | Compare users with `marketing_cta_clicked` by placement and destination. For pricing, divide users who chose a plan by those with `pricing_viewed`. |
| What gets in the way? | Compare `project_create_opened` → `project_create_started` → `project_created`. Trend `upload_failed` event count divided by `upload_started` count by upload method and failure stage. Check `upgrade_prompt_viewed` by feature. |
| Are people coming back? | Create weekly cohorts that start with `homepage_published` and return with `homepage_published` or `file_saved`. Compare weeks 1 and 4. |
| What leads to paid subscriptions? | Compare `upgrade_clicked` → `begin_checkout` → `purchase` by placement and plan. Use a separate open funnel for users who went directly to Billing. |

Use user counts for conversion rates and event counts for activity. Funnel steps can span different projects. Browser identity can split across devices, cookie resets and consent choices. At low volumes compare four-week totals and show absolute counts beside percentages.

## Rollout

**Before deploying**, review the web stream's automatic collection settings. The app sanitizes the fields it sends. GA can collect additional events independently, including raw browser URLs.

1. In **Admin → Data streams → Hostleaf**, confirm that the production build has the stream's `NEXT_PUBLIC_GA_ID`. The dashboard's `build:production` script reads `env/.env.production`. Plain `next build` needs the deployment platform to supply public variables at build time. Omit the ID for local builds or use a separate test stream.
2. In **Redact data**, keep email redaction enabled and add URL parameter keys `q`, `path`, `next`, `project`, `label`, `code`, `state`, `token`, `email`, `error`, `welcome` and `checkout`. In **Enhanced measurement**, disable Site search, Outbound clicks, File downloads and Form interactions to avoid collecting user input, hosted URLs or file names. Scrolls can stay enabled. Check consent preferences for GA and Meta separately before rollout. The analytics code does not implement a consent banner.
3. **Coordinate the history setting with deployment.** By default the app sends one sanitized initial page view and leaves SPA navigation to GA's existing history listener. Automatic events can still include raw URLs and count changes to filters or file selection. For clean path-only reports, build with `NEXT_PUBLIC_GA_MANUAL_PAGE_VIEWS=true` and at cutover turn off **Page views → Show advanced settings → Page changes based on browser history events**. Keep page loads enabled. Enabling both sources duplicates views. Disabling both loses SPA views. Match the setting again if rolling back.
4. Under **Admin → Custom definitions**, add event-scoped dimensions for `placement`, `destination`, `method`, `publish_method`, `upload_method`, `failure_stage`, `feature`, `account_plan`, `plan` and `cadence`. Add `agent`, `visibility`, `has_zip`, `has_index`, `file_action`, `minimum_plan` and `subdomain_type` if needed. Use custom metrics for `file_count` (standard) and `duration_ms` (milliseconds) on `site_published`. Definitions apply to incoming data. Use built-in content group, device, acquisition and transaction dimensions.
5. Under **Admin → Events**, mark `sign_up` and `homepage_published` as key events. Use once per session for homepage publishing if repeated saves would inflate your scorecard. Keep `purchase` once per event. `project_created` is a useful intermediate milestone. Do not sum checkout aliases or mark every funnel step as a conversion.
6. Check **DebugView** with Tag Assistant on a test stream. Use a landing URL with `utm_source=test&utm_medium=email&utm_campaign=launch`. Check one initial view, pricing impression, signup CTA, provider selection and one auth result. Refresh to confirm the result does not repeat. In manual mode check one view per route, including back and forward, with no extra views for filters or switching files. Inspect the outgoing URL, referrer, title and event parameters. Test an invalid ZIP, a good upload, an editor save, copy, a gated feature and a Stripe test-mode return.

## Event reference

The event types live in [analytics.ts](../apps/dashboard/src/common/lib/analytics.ts). The [Google tag adapter](../apps/dashboard/src/common/lib/google-analytics.ts) queues events before the script loads. It groups project paths under `/projects/:id` and `/projects/:id/edit`, maps unknown paths to `/other` and accepts only short campaign labels in `utm_source`, `utm_medium`, `utm_campaign`, `utm_content` and `utm_id`. Use non-personal campaign labels. The app does not set GA User-ID. It includes the current account plan on dashboard events once known.

The Google tag uses `cookie_domain: 'none'` to keep new GA cookies on the dashboard host. At release, verify the cookie scope and check for older domain-wide cookies in an existing browser profile. Hosted project referrers are excluded, including those with a nonstandard port. External referrals retain only the origin. The Meta Pixel has separate settings.

| Area | Events and interpretation |
| --- | --- |
| Marketing | `marketing_cta_clicked` records placement, destination and optional plan. `pricing_viewed` fires once per section mount when pricing is in the viewport and the tab is visible. `mcp_setup_copied` measures successful snippet copies by agent. |
| Account | `login_started` retains provider and adds method. The callback leaves a two-minute outcome cookie. The next dashboard or marketing page consumes it for `sign_up`, `login` or `login_failed`. Only signup also triggers Meta CompleteRegistration. A redirect straight to a hosted site can skip the tracking page. |
| Projects | `project_create_opened`, `project_create_started`, `project_create_failed`, `project_created`, `project_deleted` and `subdomain_changed`. The start is a submitted form. Project IDs and names are excluded. |
| Publishing | `upload_started` is followed by `upload_failed` or `site_published` per batch. Failure stages are read, expand, prepare and transfer. Success counts files after ZIP expansion and measures elapsed time through the last PUT. `homepage_published` records upload or editor. |
| Editing and sharing | `file_saved`, `file_save_failed`, `file_deleted`, `file_renamed`, `site_url_copied`, `site_opened`, `visibility_changed`, `share_added`, `share_removed`, `access_request_approved`, `access_request_rejected`. Opening a site measures a link click. |
| Organization and feedback | `label_created`, `label_deleted`, `label_assigned`, `label_unassigned`, `feedback_submitted`. Only the feedback category is included. |
| Upgrades | `upgrade_prompt_viewed`, `upgrade_clicked`, `checkout_failed` (session creation), `checkout_started` and its GA ecommerce equivalent `begin_checkout`, `checkout_cancelled`, `checkout_completed`, `purchase`, `billing_portal_opened`. |

The Stripe session reference stays in session storage until the user returns from Checkout in the same tab. The server checks ownership, session state, payment status and a single unit of one configured price. Completed checkouts that require no payment have no purchase event. Paid purchases use the discounted amount excluding tax and a stable transaction reference derived from the session ID. The Stripe webhook remains responsible for subscriptions. Returns can be missed if storage is blocked, users close the tab or payment settles later. Use Stripe for financial totals, renewals, cancellations and refunds.

## References

- [GA4 manual page views and history settings](https://developers.google.com/analytics/devguides/collection/ga4/views)
- [GA4 cookie configuration](https://developers.google.com/analytics/devguides/collection/ga4/reference/config#cookie_domain)
- [Enhanced measurement](https://support.google.com/analytics/answer/9216061)
- [Avoid sending personal information](https://support.google.com/analytics/answer/6366371)
- [Custom dimensions and metrics](https://support.google.com/analytics/answer/14240153)
- [GA4 recommended events](https://developers.google.com/analytics/devguides/collection/ga4/reference/events)
- [Stripe Checkout Session](https://docs.stripe.com/api/checkout/sessions/object)
