import assert from 'node:assert/strict';

export async function assertNormalCalendar(page, reloadExpected = false) {
  const view = await page.locator('[data-calendar-root]').evaluate(root => ({
    text: [root.textContent, ...[...root.querySelectorAll('[aria-label],[title]')]
      .map(node => [node.getAttribute('aria-label'), node.getAttribute('title')].join(' '))].join(' '),
    legacyControls: root.querySelectorAll('[data-calendar-check],[data-calendar-continue],[data-calendar-recovery]').length,
    reloadControls: root.querySelectorAll('[data-calendar-reload]').length,
  }));
  assert.equal(view.legacyControls, 0);
  assert.equal(view.reloadControls, reloadExpected ? 1 : 0);
  assert.doesNotMatch(view.text,/Refresh calendar|Takvim (güncelleniyor|henüz yenilenemedi)|Updating the calendar|calendar couldn’t refresh|Son doğrulanan|Takvimdeki güncellemeler kontrol ediliyor|last verified view|Checking for updates to this calendar view/i);
  assert.doesNotMatch(view.text, /Durumu kontrol et|Aynı işleme devam et|Önceki (takvim )?işlem|Yeni kayıt işlemleri bekliyor|Check status|Continue the same change|Previous (calendar )?change|New changes are paused|Deletion status|Silme durumu/i);
}

export async function pullCalendar(page) {
  await page.evaluate(() => {
    window.scrollTo(0,0);
    const target = [...document.querySelectorAll('[data-calendar-root] h1')].find(node=>!node.closest('[hidden]'));
    if(!target)throw new Error('Calendar is not visible');
    for(const [type,y] of [['touchstart',10],['touchmove',100],['touchend',100]]){
      const event=new Event(type,{bubbles:true});
      Object.defineProperty(event,'touches',{value:type==='touchend'?[]:[{clientX:20,clientY:y}]});
      target.dispatchEvent(event);
    }
  });
}

// Use the real lifecycle path when the engine does not support the custom
// gesture. Gesture capability itself remains a separate assertion.
export async function refreshCalendar(page) {
  if (await page.evaluate(()=>CSS.supports('overscroll-behavior-y','contain'))) return pullCalendar(page);
  return page.evaluate(()=>{
    window.dispatchEvent(new Event('offline'));
    window.dispatchEvent(new Event('online'));
  });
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