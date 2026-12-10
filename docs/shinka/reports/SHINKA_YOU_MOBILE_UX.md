# Shinka · You, Paket 2

## Final refinements

- You and Account Privacy: reused the unframed focus style for programmatically announced page headings. The background, stars, typography, logo, Back action and control focus styles are unchanged.
- You profile: two ordered columns from 320 px, one below; muted view-only labels, wrapping values and the existing dark-plum brand fill with white text on Edit profile. Date formatting and editor labels are unchanged.
- You account: the disclosure only expands/collapses content. The saved status stays visible. The existing explanatory copy and withdrawal route appear when open. The two legal links, account actions and confirmations are unchanged.
- You footer: retained the measured dock reservation and visual-viewport policy, added final scroll clearance and opaque paint on the bar and its safe-area gutter. The keyboard can still hide the dock, and no other tab's dock was changed.
- An unchanged App Preferences save no longer dispatches a request. Actual edits still use the existing revision, verification, timezone and retry paths. No backend, permissions, records, notification settings or publication change.

Evidence: viewport/locale/theme matrix, simulated safe area, disclosure and no-op assertions are defined in the browser fixtures. Browser and physical device acceptance, including the iOS keyboard, are NOT_RUN.

## Earlier mobile pass

- Header: retained the accessible Back to Shinka link as an icon, combined page heading with the existing logo/control slot and gave the details card a distinct title. No shared layout or other product route changed.
- Layout: You remains document-scrolled. The existing dock reserves trailing space in normal use and is suspended when an editor field is focused and a mobile viewport loses keyboard-sized height. An overlaid keyboard gets trailing scroll space; a host that resizes the layout does not get duplicate space. Real Android/iOS keyboard and scroll behavior are pending device acceptance.
- Saves: each card owns its own short live success message. Unchanged profile Save still makes no request. Unchanged visible preferences do not produce a success notice; existing save, timezone synchronization and verified callback remain. Errors, conflict, exact-intent check/retry, focus, role gating and account/privacy routes remain in place. No notification controls or technical wording.
- Birth dates: show `DD.MM.YYYY` in Turkish and a day-month-name-year date in English in both the profile summary and next to the editor label. Keep the native picker (its own chrome follows the system), ISO submission, age validation and stored values.
- Privacy: separate consent withdrawal from account deletion with distinct touch rows. Both links still open the original flows and do not mutate records. The original legal destinations already publish their Turkish and English text. Their public `legal.js` selects an explicit `lang=tr|en` before a website preference or the English default. You now passes its current locale; no legal copy or acceptance metadata changed.

Evidence: changed frontend files passed static type analysis; public legal source inspected. Browser/device and live Health acceptance are NOT_RUN. Focused fixtures specify both locales, stable ISO values, separated privacy links, card-local notices, no-op feedback and a 373 px simulated layout-resize keyboard scenario; they do not prove a real mobile keyboard. No backend, schema, live user data or publication change. Existing build/catalog admission metadata is unchanged under the frontend-only scope.
