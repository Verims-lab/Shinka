# 121 — Mobile Welcome layout

Buildmarker-121 / HC-120.0. The clean AydanTest checkout fast-forwarded to main `629c02a` before development, including package 120.

ON-02 uses the same responsive logo clearance and heading-to-first-content gap as ON-01. The centered heading keeps its existing typography. The declarations keep their controls, typography and accessible labels. The provider group gets a height-dependent gap above it. Privacy starts at the left edge of the provider column below both buttons and keeps its caption, link and sentence. The existing document scroll supports enlarged text or additional messages.

The introduction's computed spacing is unchanged. Shared art and safe-area rules, the post-authentication Terms gate, provider dispatch and admission, and application data paths are unchanged. Only Health catalog metadata advances under `base44/shared/`.

## Verification

### Geometry and scope

- Chromium 156.0.8078.4 and WebKit 27.2 passed 224/224 real-App layout scenarios each, including 48 Welcome scenarios per engine. The matrix covered TR/EN, 320/360/390/430px, 500px portrait height, 100% and 200% text, simulated Android and iOS insets, rotation and scrolling. All 18 ordinary-text phone portrait scenarios per engine fit without document scroll. The four measured inset cases per engine also fit.
- Against main `629c02a`, the Chromium comparison matched title, form, controls, progress, art dimensions and scroll geometry on all 176 cases outside ON-02, including 48 ON-01 cases. The Welcome provider gap increased from 8px to 15.4px at 500px height and from 14px to 30px at standard portrait heights of 640–932px. Provider height and button-to-button spacing matched the main baseline. Three representative local captures used fallback fonts.
- `FOUNDATION_ONBOARDING_LAYERS_ONLY=1` runs the geometry matrix independently. Auth-first admission passed 36/36 in each engine using isolated provider and SDK responses.

### Existing test fixture failures

The unmodified baseline stopped in the Terms touchscreen check because the context lacked touch support. Its Chromium focus check advanced from the Terms checkbox and expected to skip the Terms link. Its Windows WebKit focus check could not reach the Terms link with Tab. The old unified-authentication fixture also attempted to launch a provider with only the age declaration in some scenarios. The test fixtures now enable touch, start the provider Tab check at the Terms link, and use both checkboxes before OAuth. The callback checks still cover valid, missing, outdated and unavailable acceptance. The keyboard-focus assertions remain active.

### Delivery checks

| Check | Chromium | WebKit |
| --- | --- | --- |
| Welcome layers | 224/224 | 224/224 |
| Terms and provider scenarios | 86/86 | 86/86 |
| Auth-first scenarios | 36/36 | 36/36 |
| Sequential keyboard focus | 8/8 | Existing Terms link Tab failure reproduced on main |
| Local Health evidence | 104/104 | 98 passed before the Calendar H08-004 / RC26 timeout, reproduced on main |

Lint, typecheck, production build, all 20 Repo Health checks and the five-package ledger passed. The dependency audit found zero vulnerabilities.

The Chromium canonical test set passed 917/923. The six failures reproduced on main with identical failure messages (NU03, PU03, SS09, DU07, DU11, DU04). Hosted Full Health and physical Android/iOS verification remain NOT_RUN.
