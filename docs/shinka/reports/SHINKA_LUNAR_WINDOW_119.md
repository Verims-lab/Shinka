# Shinka 119 · Ay Zaman Çizelgesi

Only Pattern’s Lunar Timeline changes. The reference is a wide night-plum panel with four evenly spaced, textured Moon discs in one row, a fine rose-gold connector and a soft circular halo on the first disc. Italic phase names sit above short dates. The component uses its own SVG and CSS; it does not use the reference’s example dates or artwork as a screenshot background. Pattern’s theme card, shell, logo, background art and navigation are not edited.

## Data and behavior

- The already authorized Pattern response remains the only data input. The current phase uses its verified `observed_at`. The first date is the observation’s local calendar day, not the day the phase began. Other dates are transitions in the same validated IANA timezone. Normal refresh, retry, partial/unavailable and privacy behavior is unchanged.
- Preserve the stored major transitions verbatim as UTC instants for New Moon, First Quarter, Full Moon and Last Quarter, including the closing New Moon already provided. Astronomy Engine 2.1.19 `[SearchMoonPhase]` finds the respective 45°, 135°, 225° and 315° apparent geocentric Moon–Sun ecliptic-longitude crossings strictly inside the validated intervals. These angles define Shinka’s intermediate display boundaries; they are not canonical instantaneous primary phases or arithmetic midpoints.
- The response alone supplies no intermediate instants and stops at the following New Moon. When necessary, the same ephemeris computes the next 45° crossing and the next 90° First Quarter beyond that verified closing anchor; those two values are computed, not claimed as lookup rows. An unavailable or out-of-bounds crossing keeps the existing unavailable state rather than inventing a date. No extra SDK query or product backend change. The oldest node exits left before the next enters from the right, keeping at most four in the DOM and respecting reduced motion.

[SearchMoonPhase]: https://github.com/cosinekitty/astronomy/blob/master/source/js/README.md#SearchMoonPhase

## Evidence

- SYNTHETIC_RUNTIME: executed projection from source with the pinned engine; all eight current-phase windows selected exactly four in order, verified the angles, preserved stored initial major times and reproduced the year roll into next New Moon, Crescent and First Quarter. Two refusal cases (missing coverage and out-of-interval crossing) returned no window. With the Istanbul timezone and 9 Dec 2026 observation, expected visible dates are 09.12, 13.12, 17.12 and 20.12; the second date differs from the illustration by design.
- STATIC: four equal columns; at viewport widths 320/360/390/430 px, calculated column widths are 60.9/70.9/78.4/88.4 px and icon widths are 46.4/53.6/59.0/66.2 px. These are layout calculations, not a rendered text, scrollbar or nav-clearance result.
- LOCAL_BROWSER and PREVIEW: NOT_RUN in this workspace (no Playwright Chromium or WebKit executables). Updated PU01/PU03/PU09 and `checkPatternFlow` cover TR/EN, both themes, four nodes, two-line labels at normal text, alignment, no horizontal overflow, navigation clearance, timezone/DST and year rollover. Live Full Health and physical device acceptance are NOT_RUN; no Publish.

## Changed sources

- `src/features/pattern/{LunarTimeline.jsx,LunarPhaseRow.jsx,LunarMoon.jsx,lunarTimeline.css,lunarWindow.js}` and `src/foundation/i18n/patternCopy.js`; retired `LunarBotanical.jsx` and `LunarScroll.jsx`.
- `src/foundation/tests/{patternFixture.js,patternUiTests.js}`, `src/foundation/health/cases/pattern.js`, and `scripts/{checkPatternFlow.mjs,mobileSurfaceMeasurements.mjs,testHarness/fakeBase44.js,testHarness/transitionFixtures.js}`. Separate build marker and Health metadata changes record this package.
