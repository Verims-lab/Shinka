import assert from 'node:assert/strict';

export async function assertNormalCalendar(page) {
  const view = await page.locator('[data-calendar-root]').evaluate(root => ({
    text: [root.textContent, ...[...root.querySelectorAll('[aria-label],[title]')]
      .map(node => [node.getAttribute('aria-label'), node.getAttribute('title')].join(' '))].join(' '),
    legacyControls: root.querySelectorAll('[data-calendar-check],[data-calendar-continue],[data-calendar-recovery]').length,
  }));
  assert.equal(view.legacyControls, 0);
  assert.doesNotMatch(view.text, /Durumu kontrol et|Aynı işleme devam et|Önceki (takvim )?işlem|Yeni kayıt işlemleri bekliyor|Check status|Continue the same change|Previous (calendar )?change|New changes are paused|Deletion status|Silme durumu/i);
}

// Only the separate loopback SDK fixture can complete this receipt. The
// browser application must observe the result without dispatching a mutation.
export async function completeSyntheticReceipt(page) {
  await page.evaluate(async () => {
    const lab = window.__nativeCalendarLab;
    const pending = lab.tables.UserCalendarAction.filter(row => row.status === 'PENDING');
    if (pending.length !== 1) throw new Error('Expected one isolated pending fixture receipt');
    const receipt = pending[0];
    const date = receipt.desired_date ?? receipt.previous_date;
    await lab.cal({ action: 'resume', action_id: receipt.action_id, revision: receipt.base_revision, month: date.slice(0, 7) });
  });
}
