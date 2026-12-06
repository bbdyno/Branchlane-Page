// Website sales of the Branchlane build from the website (DMG), through Paddle.
// From Paddle: the client-side token (Developer tools > Authentication; public by design) and the
// price IDs of the product "Branchlane Pro" (Catalog). Until `open` is true the buy page says sales
// have not opened: turn it on once the Paddle account is verified and this domain is approved.
window.BRANCHLANE_STORE = {
  open: false,
  paddleToken: 'live_9951133802a2a761f7352bf6d86',
  environment: 'production', // 'sandbox' with a sandbox token and sandbox price IDs
  prices: { yearly: 'pri_01m92xsnvc2r0nfxk447t44yc5', lifetime: 'pri_01m92xw2e35jjcbqy9798b3bg7' },
  licenseServer: 'https://branchlane-license.enori.workers.dev',
  download: 'https://github.com/bbdyno/Branchlane-Page/releases/latest/download/Branchlane.dmg'
};

(function () {
  const store = window.BRANCHLANE_STORE;
  const page = document.querySelector('[data-store-page]');
  if (!page) return;
  const text = JSON.parse(document.getElementById('store-text').textContent);
  const $ = (selector) => page.querySelector(selector);
  const show = (name) => page.querySelectorAll('[data-state]').forEach((el) => { el.hidden = el.dataset.state !== name; });
  const ready = Boolean(store.open && store.paddleToken && store.prices.yearly && store.prices.lifetime);

  page.querySelectorAll('[data-download]').forEach((a) => { a.href = store.download; });

  if (page.dataset.storePage === 'resend') {
    const form = $('form');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const status = $('[data-resend-status]');
      status.textContent = text.sending;
      try {
        const r = await fetch(store.licenseServer + '/resend', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: form.email.value }) });
        status.textContent = r.ok ? text.sent : text.failed;
      } catch { status.textContent = text.failed; }
    });
    return;
  }

  const params = new URLSearchParams(location.search);
  let plan = params.get('plan') === 'lifetime' ? 'lifetime' : 'yearly';
  const choose = (name) => {
    plan = name;
    page.querySelectorAll('[data-plan]').forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.plan === plan)));
  };
  page.querySelectorAll('[data-plan]').forEach((el) => el.addEventListener('click', () => choose(el.dataset.plan)));
  choose(plan);

  if (!ready) { show('closed'); return; }
  show('open');

  const script = document.createElement('script');
  script.src = 'https://cdn.paddle.com/paddle/v2/paddle.js';
  script.onload = () => {
    if (store.environment !== 'production') window.Paddle.Environment.set('sandbox');
    window.Paddle.Initialize({ token: store.paddleToken, eventCallback: onEvent });
  };
  document.head.appendChild(script);

  $('[data-checkout]').addEventListener('click', () => {
    window.Paddle.Checkout.open({
      items: [{ priceId: store.prices[plan], quantity: 1 }],
      settings: { displayMode: 'overlay', theme: 'dark', locale: document.documentElement.lang === 'ko' ? 'ko' : 'en', allowLogout: false }
    });
  });

  function onEvent(event) {
    if (event.name !== 'checkout.completed') return;
    const txn = event.data && event.data.transaction_id;
    window.Paddle.Checkout.close();
    show('waiting');
    waitForKey(txn, 0);
  }

  async function waitForKey(txn, attempt) {
    try {
      const r = await fetch(store.licenseServer + '/checkout/license?txn=' + encodeURIComponent(txn));
      if (r.ok) {
        const { key } = await r.json();
        $('[data-key]').textContent = key;
        $('[data-activate]').href = 'branchlane://activate?key=' + encodeURIComponent(key);
        $('[data-copy]').addEventListener('click', () => navigator.clipboard.writeText(key).then(() => { $('[data-copy]').textContent = text.copied; }));
        show('done');
        return;
      }
    } catch {}
    if (attempt < 40) setTimeout(() => waitForKey(txn, attempt + 1), 3000);
    else show('late');
  }
})();
