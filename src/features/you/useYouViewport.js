import { useEffect } from 'react';

// The document stays the scroll owner. Suspend only You's fixed dock while
// its editor keyboard reduces either the visual or native layout viewport.
export function useYouViewport(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const viewport = window.visualViewport, layout = document.documentElement;
    const mobile = window.matchMedia('(pointer: coarse), (max-width: 430px)');
    const dock = root.querySelector('.shinka-nav-dock');
    let width = layout.clientWidth, fullHeight = layout.clientHeight, frame = 0;
    let previousHeight = viewport?.height ?? fullHeight, focusChanged = false;
    const update = () => {
      const { clientWidth, clientHeight } = layout;
      const height = Math.min(clientHeight, viewport?.height ?? clientHeight);
      const atRestScale = !viewport || viewport.scale === 1;
      const active = document.activeElement;
      const editingField = root.contains(active) && active?.matches('[data-you-profile-form] :is(input, textarea)');
      const wasOpen = root.hasAttribute('data-you-keyboard');
      if (width !== clientWidth || (!editingField && !wasOpen && atRestScale)) fullHeight = clientHeight;
      width = clientWidth;
      // Browser toolbar motion is much smaller than a soft-keyboard resize.
      const keyboard = mobile.matches && atRestScale && (editingField || wasOpen) && Math.max(fullHeight, clientHeight) - height >= 120;
      root.toggleAttribute('data-you-keyboard', keyboard);
      if (keyboard) root.style.setProperty('--you-keyboard-inset', `${Math.max(0, clientHeight - height)}px`);
      else root.style.removeProperty('--you-keyboard-inset');
      const reveal = focusChanged || (keyboard && (!wasOpen || height < previousHeight));
      focusChanged = false;
      previousHeight = height;
      if (!reveal || !mobile.matches || !atRestScale || !root.contains(active) || !active?.closest('main')) return;
      const bottom = (viewport?.offsetTop ?? 0) + height;
      const visibleBottom = keyboard ? bottom : Math.min(bottom, dock?.getBoundingClientRect().top ?? bottom);
      const bounds = active.getBoundingClientRect();
      if (bounds.right > 0 && bounds.bottom > visibleBottom - 12) {
        window.scrollBy({ top: bounds.bottom - visibleBottom + 12, behavior: 'instant' });
      }
    };
    const refresh = event => {
      focusChanged ||= event.type === 'focusin';
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; update(); });
    };
    viewport?.addEventListener('resize', refresh);
    window.addEventListener('resize', refresh);
    root.addEventListener('focusin', refresh);
    root.addEventListener('focusout', refresh);
    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener('resize', refresh);
      window.removeEventListener('resize', refresh);
      root.removeEventListener('focusin', refresh);
      root.removeEventListener('focusout', refresh);
    };
  }, [rootRef]);
}