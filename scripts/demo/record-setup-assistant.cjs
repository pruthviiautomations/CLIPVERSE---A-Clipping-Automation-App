/**
 * Records a real walkthrough of the in-app Setup Assistant.
 *
 * CI-only helper: Playwright is installed into $RUNNER_TEMP by the
 * `demo-video` workflow, so it is not a project dependency. The script drives
 * the built app with no Supabase credentials, which is exactly the state a new
 * user is in when they need to find the Project URL and anon key.
 */
const { chromium } = require('playwright');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:4173';
const OUT_DIR = process.env.OUT_DIR || 'demo-out';
const QUESTION = 'where do i find my supabase anon key';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/** Small tutorial caption layered over the real UI. */
async function caption(page, text) {
  await page.evaluate(label => {
    let el = document.getElementById('demo-caption');
    if (!el) {
      el = document.createElement('div');
      el.id = 'demo-caption';
      Object.assign(el.style, {
        position: 'fixed',
        top: '12px',
        left: '16px',
        right: '16px',
        zIndex: '9999',
        background: 'rgba(10, 11, 5, 0.94)',
        color: '#C6F63C',
        padding: '10px 16px',
        borderRadius: '999px',
        font: '600 14px/1.35 "Inter Tight", Inter, system-ui, sans-serif',
        textAlign: 'center',
        border: '1px solid rgba(198, 246, 60, 0.45)',
        boxShadow: '0 0 24px rgba(198, 246, 60, 0.25)',
        pointerEvents: 'none',
      });
      document.body.appendChild(el);
    }
    el.textContent = label;
  }, text);
}

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 412, height: 915 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    // Record at the viewport size; the workflow upscales to 720x1600 with
    // ffmpeg. Passing a larger `size` here would pad instead of scale.
    recordVideo: { dir: OUT_DIR },
  });

  const page = await context.newPage();
  page.setDefaultTimeout(30_000);

  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('text=Setup');
  await sleep(1200);

  await caption(page, 'New install? The app opens on Setup until a project is connected.');
  await sleep(2400);

  await caption(page, 'Step 1 — Open the Setup assistant.');
  await page.getByRole('button', { name: 'Open CLIPVERSE setup assistant' }).click();
  await sleep(1600);

  await caption(page, 'Step 2 — Ask where the Supabase key lives.');
  const input = page.getByLabel('Ask a setup question');
  await input.click();
  await input.pressSequentially(QUESTION, { delay: 80 });
  await sleep(600);
  await page.getByRole('button', { name: 'Send question' }).click();
  await sleep(1800);

  await caption(page, 'Step 3 — Follow the numbered steps it returns.');
  const answerTitle = page.getByText('Find the Supabase URL and anon key');
  await answerTitle.waitFor();
  await sleep(1200);

  // Show the question and the start of the answer together, then read down.
  const dialog = page.getByRole('dialog', { name: 'CLIPVERSE setup assistant' });
  await page.evaluate(() => {
    const panel = document.querySelector('[role="dialog"]');
    const list = panel && panel.querySelector('div.overflow-y-auto');
    if (list) list.scrollTop = 0;
  });
  await sleep(2400);

  const box = await dialog.boundingBox();
  if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 320);
  await sleep(2400);
  await page.mouse.wheel(0, 260);
  await sleep(2400);

  await caption(page, 'Step 4 — Copy the value, then paste it on Setup.');
  const copy = page.getByRole('button', { name: 'Copy snippet' });
  if (await copy.count()) {
    await copy.first().scrollIntoViewIfNeeded();
    await copy.first().click();
    await sleep(1600);
  }

  await caption(page, 'Both values stay on your phone — never in the repository.');
  await sleep(2200);

  await page.getByRole('button', { name: 'Close assistant' }).click();
  await sleep(1800);

  await context.close(); // flushes the video file
  await browser.close();
  console.log('Recording finished.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
