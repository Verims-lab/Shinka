import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { loadAppBackdrop } from './checkAppBackdrop.mjs';

// Actual logout and onboarding entry, with the existing isolated SDK transport.
export async function checkOnboardingFocus(browser, origin, directory) {
  if (directory) await mkdir(directory, { recursive: true });
  const results = [];
  for (const language of ['tr', 'en']) {
    for (const width of [320, 360, 390, 430]) {
      const context = await browser.newContext({
        locale: language === 'tr' ? 'tr-TR' : 'en-US',
        viewport: { width, height: 844 },
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', route =>
        new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
      const title = page.locator('main h1');
      const measureTitle = () => title.evaluate(async element => {
        const route = element.closest('[data-route-motion]');
        const deadline = performance.now() + 3000;
        let atRestSince = performance.now();
        while (performance.now() - atRestSince < 250) {
          await new Promise(requestAnimationFrame);
          const box = element.getBoundingClientRect();
          if (performance.now() > deadline) throw new Error('Heading did not settle after route motion');
          if (box.left + box.right !== innerWidth || getComputedStyle(route).opacity !== '1') {
            atRestSince = performance.now();
          }
        }
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return {
          focused: document.activeElement === element,
          tabIndex: element.tabIndex,
          outline: style.outlineStyle,
          border: parseFloat(style.borderTopWidth),
          shadow: style.boxShadow,
          layout: {
            x: rect.x, y: rect.y + scrollY, width: rect.width, height: rect.height,
            font: style.fontFamily, size: style.fontSize,
            weight: style.fontWeight, lineHeight: style.lineHeight,
          },
        };
      });
      const unframed = value => {
        assert(value.focused && value.tabIndex === -1, 'heading keeps programmatic focus');
        assert.equal(value.outline, 'none', 'announced heading has no visible outline');
        assert.equal(value.border, 0);
        assert.equal(value.shadow, 'none');
      };
      const keyboardRing = async selector => {
        // The macOS WebKit runner's all-controls traversal is Option+Tab.
        // Exercise real sequential navigation for links, checkboxes and buttons.
        const key = process.platform === 'darwin' && browser.browserType().name() === 'webkit' ? 'Alt+Tab' : 'Tab';
        await page.keyboard.press(key);
        const value = await page.locator(selector).evaluate(element => {
          const frame = element.closest('.shinka-framed-field');
          const style = getComputedStyle(frame || element);
          return {
            focused: document.activeElement === element,
            tabIndex: element.tabIndex,
            outline: style.outlineStyle,
            width: parseFloat(style.outlineWidth),
          };
        });
        assert(value.focused && value.tabIndex >= 0, selector + ' can receive keyboard focus');
        assert(value.outline !== 'none' && value.width >= 2,
          selector + ' retains a visible keyboard focus indicator');
        return { ...value, method: key };
      };
      try {
        await page.goto(`${origin}/login?appFixture=1&sdkSession=user&language=${language}&onboardingState=AUTHENTICATED_NAME_REQUIRED`);
        await page.locator('#display_name').waitFor();
        await page.waitForFunction(() => document.activeElement === document.querySelector('main h1'));
        const nameHeading = await measureTitle();
        await keyboardRing('#display_name');
        const signOut = () => page.getByRole('button', { name: language === 'tr' ? 'Çıkış yap' : 'Sign Out', exact: true });
        assert.equal(await signOut().count(), 0, 'onboarding has no sign-out action');
        await page.goto(`${origin}/you?appFixture=1&sdkSession=user&language=${language}&onboardingState=ACTIVE_EXISTING_USER`);
        await signOut().click();
        await page.locator('[data-onboarding-state=UNAUTHENTICATED_SIGN_IN]').waitFor();
        await page.waitForFunction(() => document.activeElement === document.querySelector('main h1'));
        assert.equal(await page.getByRole('heading', {
          level: 1, name: language === 'tr' ? 'Hoş geldin' : 'Welcome', exact: true,
        }).count(), 1);
        if (directory) {
          await loadAppBackdrop(page);
          await page.screenshot({
            path: path.join(directory, `logout-welcome-${language}-${width}.png`),
          });
        }
        // Logout slides the whole route. The lazy animation may start after
        // the first paint. Sample the actual title only at its resting position.
        const welcomeHeading = await measureTitle();
        assert.equal(welcomeHeading.layout.x, (width - welcomeHeading.layout.width) / 2);
        unframed(welcomeHeading);
        unframed(nameHeading);
        const controls = [];
        for (const selector of [
          '#age-declaration', '#terms-declaration',
          'a[href="https://shinkadaily.com/terms/"]',
          'a[href="https://shinkadaily.com/privacy/"]',
        ]) controls.push(await keyboardRing(selector));
        assert.equal(await page.locator('[data-provider]:disabled').count(), 2);
        await page.locator('#age-declaration').check();
        await page.locator('#terms-declaration').check();
        await page.locator('[data-provider=apple]:enabled').waitFor();
        await page.getByRole('link', { name: language === 'tr' ? 'Kullanım Koşullarını' : 'Terms of Use', exact: true }).focus();
        for(const selector of ['[data-provider=apple]', '[data-provider=google]']) controls.push(await keyboardRing(selector));
        assert.deepEqual((await measureTitle()).layout, welcomeHeading.layout,
          'heading geometry and typography remain stable as focus moves');
        assert.deepEqual(errors, []);
        results.push({ language, width, passed: true, welcomeHeading, nameHeading, controls });
      } finally {
        await context.close();
      }
    }
  }
  return results;
}