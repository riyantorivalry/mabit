import { test, expect } from '../../fixtures/scene';
import { arrangeRoster } from '../../support/roster';
import { loginStaff } from '../../pages/staff.page';
import { writeFile } from 'node:fs/promises';

for (const entry of ['restored session', 'password login']) {
  test(`ROSTER-open-${entry} activates participant Detail without forced input`, async ({
    page,
    scene,
    isMobile,
  }) => {
    const roster = arrangeRoster(scene);
    roster.participants[0].branchName = 'Cabang Depok';
    if (entry === 'restored session') {
      await scene.authenticate('staff');
      await page.goto('/e/ui-smoke/staff');
    } else {
      const session = scene.session;
      scene.session = (role = 'staff') => session(role);
      await loginStaff(page, 'ui-smoke', {
        email: 'staff@mabit.test',
        password: 'Synthetic-password-123!',
      });
    }
    const row = page.getByRole('row').filter({ hasText: 'Peserta Misi UI 1' });
    await expect(
      page.getByRole('columnheader', { name: 'Asal cabang', exact: true }),
    ).toBeVisible();
    await expect(
      row.getByRole('cell', { name: 'Cabang Depok', exact: true }),
    ).toBeVisible();
    const detail = row.getByRole('button', { name: 'Detail', exact: true });
    await expect(detail).toBeVisible();
    const beforeScroll = await page.evaluate(() => ({
      innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      overflowing: Array.from(document.querySelectorAll('*'))
        .filter((el) => {
          const rect = el.getBoundingClientRect();
          return (
            rect.width &&
            (rect.right > document.documentElement.clientWidth ||
              el.scrollWidth > el.clientWidth + 1)
          );
        })
        .map((el) => ({
          tag: el.tagName,
          className: el.getAttribute('class'),
          rect: el.getBoundingClientRect().toJSON(),
          scrollWidth: el.scrollWidth,
          overflow: getComputedStyle(el).overflow,
          position: getComputedStyle(el).position,
        }))
        .slice(0, 25),
    }));
    await detail.scrollIntoViewIfNeeded();
    const metrics = await detail.evaluate((button) => {
      const rect = button.getBoundingClientRect();
      return {
        root: [document.body, document.getElementById('root')!].map((el) => ({
          tag: el.tagName,
          width: el.clientWidth,
          scrollWidth: el.scrollWidth,
        })),
        innerWidth,
        innerHeight,
        clientWidth: document.documentElement.clientWidth,
        scrollX,
        scrollY,
        scrollWidth: document.documentElement.scrollWidth,
        viewport: visualViewport && {
          width: visualViewport.width,
          height: visualViewport.height,
          offsetTop: visualViewport.offsetTop,
          offsetLeft: visualViewport.offsetLeft,
          scale: visualViewport.scale,
        },
        button: rect.toJSON(),
        actionLabel: Array.from(document.querySelectorAll('th .sr-only')).map(
          (el) => ({
            rect: el.getBoundingClientRect().toJSON(),
            position: getComputedStyle(el).position,
            offsetParent: (el as HTMLElement).offsetParent?.className,
          }),
        ),
        ancestors: Array.from(
          document.querySelectorAll(
            '.staff-shell, .staff-main, .roster-panel, .table-scroll, table',
          ),
        ).map((element) => ({
          className: element.className,
          width: element.getBoundingClientRect().width,
          clientWidth: element.clientWidth,
          scrollWidth: element.scrollWidth,
          overflow: getComputedStyle(element).overflow,
          scrollLeft: element.scrollLeft,
        })),
        hit: document.elementFromPoint(
          rect.x + rect.width / 2,
          rect.y + rect.height / 2,
        )?.outerHTML,
      };
    });
    const metricsPath = test.info().outputPath('roster-viewport.json');
    await writeFile(
      metricsPath,
      JSON.stringify({ beforeScroll, ...metrics }, null, 2),
    );
    await test.info().attach('roster-viewport-before-input', {
      path: metricsPath,
      contentType: 'application/json',
    });
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
    if (isMobile) {
      expect(metrics.innerWidth).toBe(metrics.clientWidth);
      await detail.tap();
    } else {
      // Desktop innerWidth may legitimately include a scrollbar gutter.
      await detail.click();
    }
    await expect(
      page.getByRole('dialog', { name: 'Detail peserta', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('dialog')).toContainText('Peserta Misi UI 1');
  });
}
