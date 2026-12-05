// Website sales of the Branchlane build from the website (DMG), through Paddle.
// Fill these in from Paddle (Developer tools > Authentication for the client-side token,
// Catalog for the price IDs). Until `paddleToken` is set, the buy page says sales have not opened.
window.BRANCHLANE_STORE = {
  paddleToken: '',
  environment: 'sandbox', // 'production' when live
  prices: { yearly: '', lifetime: '' },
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
  const ready = Boolean(store.paddleToken && store.prices.yearly && store.prices.lifetime);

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
