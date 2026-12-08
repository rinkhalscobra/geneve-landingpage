'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const modal = $('#modal');
const modalContent = $('#modal-content');
let lastFocused;

// Every market and portfolio value on this page is an illustrative sample.
const ranges = {
  '1W': { change: '+$1,247.31 (1.01%)', period: 'past week', labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sun'], values: [113, 109, 115, 98, 102, 87, 91, 85, 100, 79, 83, 60, 67, 45, 50, 37, 45, 21] },
  '1M': { change: '+$4,392.18 (3.65%)', period: 'past month', labels: ['Week 1', '', 'Week 2', '', 'Week 3', 'Week 4'], values: [131, 117, 125, 114, 100, 103, 113, 92, 82, 88, 79, 94, 70, 63, 66, 45, 52, 21] },
  '3M': { change: '+$8,136.42 (6.99%)', period: 'past 3 months', labels: ['Oct', '', 'Nov', '', '', 'Dec'], values: [145, 137, 122, 129, 111, 121, 104, 98, 112, 90, 93, 73, 82, 55, 60, 38, 45, 21] },
  '6M': { change: '+$12,864.58 (11.52%)', period: 'past 6 months', labels: ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], values: [151, 148, 135, 141, 121, 130, 113, 121, 98, 106, 88, 94, 74, 81, 61, 69, 43, 21] },
  '1Y': { change: '+$18,642.42 (17.60%)', period: 'past year', labels: ['Jan', 'Mar', 'May', 'Jul', 'Sep', 'Dec'], values: [150, 154, 143, 148, 129, 134, 139, 115, 125, 111, 117, 101, 109, 103, 86, 95, 78, 82, 73, 89, 61, 68, 51, 57, 34, 41, 28, 35, 18, 21] },
  'ALL': { change: '+$39,582.80 (46.57%)', period: 'all time', labels: ['2021', '2022', '2023', '2024', '2025', '2026'], values: [166, 158, 162, 149, 154, 137, 144, 151, 126, 118, 130, 113, 123, 108, 91, 100, 82, 89, 71, 76, 57, 65, 43, 48, 30, 21] }
};

function renderRange(key) {
  const data = ranges[key];
  const points = data.values.map((y, index) => [index * 460 / (data.values.length - 1), y]);
  const line = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y}`).join(' ');
  $('#chart-line').setAttribute('d', line);
  $('#chart-area').setAttribute('d', `${line} L460 180 L0 180 Z`);
  $('#chart-dot').setAttribute('cx', '460');
  $('#chart-dot').setAttribute('cy', String(points.at(-1)[1]));
  $('#portfolio-change').textContent = data.change;
  $('#period-label').textContent = data.period;
  $$('.chart-months span').forEach((span, i) => { span.textContent = data.labels[i]; });
  $$('[data-range]').forEach(button => {
    const active = button.dataset.range === key;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  $('.portfolio-chart').setAttribute('aria-label', `Illustrative portfolio growth chart, ${data.period}: ${data.change}`);
}
$$('[data-range]').forEach(button => button.addEventListener('click', () => renderRange(button.dataset.range)));
renderRange('1Y');

const assets = {
  stocks: {
    kicker: 'A SHARE IN WHAT’S NEXT', title: 'Big ideas.<br>Real ownership.', description: 'Explore the businesses you believe in. Discover familiar names and fresh perspectives from across the market.',
    rows: [ ['A', 'Apple', 'AAPL · Technology', '$237.49', '+1.24%', '#222'], ['N', 'NVIDIA', 'NVDA · Semiconductors', '$138.85', '+2.37%', '#6c952c'], ['M', 'Microsoft', 'MSFT · Technology', '$428.76', '+0.86%', '#426f8b'] ]
  },
  etfs: {
    kicker: 'ONE INVESTMENT. MANY POSSIBILITIES.', title: 'A little broader.<br>A lot to explore.', description: 'Explore baskets of investments in one place. ETFs offer a way to spread exposure across companies, markets, or themes.',
    rows: [ ['V', 'S&P 500 ETF', 'Sample · US large-cap equities', '$524.18', '+0.74%', '#8a4338'], ['W', 'World Equity ETF', 'Sample · Developed markets', '$112.36', '+0.62%', '#57744a'], ['E', 'Emerging Markets ETF', 'Sample · Emerging equities', '$43.82', '+0.93%', '#567487'] ]
  },
  bonds: {
    kicker: 'A DIFFERENT KIND OF BALANCE', title: 'Add perspective.<br>Find your balance.', description: 'Discover the role fixed income can play in a portfolio. Explore government and corporate bond examples, each with its own risks.',
    rows: [ ['T', 'Treasury Bond Fund', 'Sample · Government debt', '$91.24', '+0.18%', '#4f735b'], ['C', 'Corporate Bond Fund', 'Sample · Investment grade', '$106.52', '+0.24%', '#63708b'], ['G', 'Global Bond Fund', 'Sample · International bonds', '$48.76', '+0.12%', '#8c7d52'] ]
  }
};
const sparklines = ['M1 25 7 20 13 22 20 13 27 17 34 9 41 13 48 5 54 9 62 3 73 5', 'M1 27 8 24 15 26 22 18 29 22 36 11 43 15 50 8 57 13 65 4 73 1', 'M1 25 9 22 16 24 23 19 30 20 37 15 44 17 51 9 58 11 66 7 73 3'];
function renderAsset(key) {
  const asset = assets[key];
  $('#asset-category').textContent = asset.kicker;
  $('#asset-title').innerHTML = asset.title;
  $('#asset-description').textContent = asset.description;
  $('#asset-panel').setAttribute('aria-labelledby', `tab-${key}`);
  $('#market-list').innerHTML = `<div class="market-list-header"><span>Explore ${key === 'etfs' ? 'ETFs' : key}</span><span>Sample price / change</span></div>${asset.rows.map((row, i) => `<div class="market-row"><span class="market-logo" style="color:${row[5]}">${row[0]}</span><div class="market-name"><strong>${row[1]}</strong><small>${row[2]}</small></div><svg viewBox="0 0 75 30" aria-hidden="true"><path d="${sparklines[i]}"/></svg><div class="market-price"><strong>${row[3]}</strong><span>${row[4]}</span></div></div>`).join('')}`;
  $$('[data-asset]').forEach(button => {
    const selected = button.dataset.asset === key;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
  });
}
$$('[data-asset]').forEach((button, index, buttons) => {
  button.addEventListener('click', () => renderAsset(button.dataset.asset));
  button.addEventListener('keydown', event => {
    let next;
    if (event.key === 'ArrowRight') next = (index + 1) % buttons.length;
    if (event.key === 'ArrowLeft') next = (index + buttons.length - 1) % buttons.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = buttons.length - 1;
    if (next !== undefined) { event.preventDefault(); renderAsset(buttons[next].dataset.asset); buttons[next].focus(); }
  });
});
renderAsset('stocks');

function calculateGrowth() {
  const monthly = Number($('#monthly').value);
  const years = Number($('#years').value);
  const months = years * 12;
  const monthlyRate = 0.06 / 12;
  const future = monthly * (Math.pow(1 + monthlyRate, months) - 1) / monthlyRate;
  const contributions = monthly * months;
  $('#monthly-output').textContent = currency.format(monthly);
  $('#years-output').textContent = `${years} ${years === 1 ? 'year' : 'years'}`;
  $('#future-value').textContent = currency.format(future);
  $('#contributions').textContent = currency.format(contributions);
  $('#growth').textContent = currency.format(future - contributions);
  ['monthly', 'years'].forEach(id => {
    const input = $(`#${id}`);
    const progress = (Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min)) * 100;
    input.style.setProperty('--progress', `${progress}%`);
    input.style.background = `linear-gradient(to right,#b9d6e9 ${progress}%,#58798e ${progress}%)`;
    input.setAttribute('aria-valuetext', id === 'monthly' ? `${currency.format(monthly)} per month` : `${years} years`);
  });
  $$('.projection-bars i').forEach((bar, i) => {
    const partMonths = Math.max(1, Math.round(months * (i + 1) / 10));
    const partValue = monthly * (Math.pow(1 + monthlyRate, partMonths) - 1) / monthlyRate;
    const paidShare = monthly * partMonths / partValue * 100;
    bar.style.setProperty('--bar-height', `${Math.max(8, partValue / future * 100)}%`);
    bar.style.background = `linear-gradient(0deg,#6f95af 0 ${paidShare}%,#bdd9ee ${paidShare}% 100%)`;
  });
}
$('#monthly').addEventListener('input', calculateGrowth);
$('#years').addEventListener('input', calculateGrowth);
calculateGrowth();

const menuToggle = $('.menu-toggle');
function closeMenu() { menuToggle.setAttribute('aria-expanded', 'false'); menuToggle.setAttribute('aria-label', 'Open navigation'); $('#mobile-nav').hidden = true; }
menuToggle.addEventListener('click', () => {
  const open = menuToggle.getAttribute('aria-expanded') !== 'true';
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  $('#mobile-nav').hidden = !open;
});
$$('#mobile-nav a, #mobile-nav button').forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(); });
window.matchMedia('(min-width: 681px)').addEventListener('change', event => { if (event.matches) closeMenu(); });

function openModal(html) {
  lastFocused = document.activeElement;
  closeMenu();
  modalContent.innerHTML = html;
  modal.showModal();
  document.body.style.overflow = 'hidden';
}
function closeModal() { modal.close(); }
$('.modal-close').addEventListener('click', closeModal);
modal.addEventListener('close', () => { document.body.style.overflow = ''; lastFocused?.focus(); });
modal.addEventListener('click', event => {
  if (event.target !== modal) return;
  const rect = modal.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeModal();
});

function openAccess() {
  openModal(`<span class="modal-kicker">YOUR NEXT CHAPTER</span><h2 class="modal-title" id="modal-title">A future worth<br><em>looking forward to.</em></h2><p class="modal-description">Take a look at the Aven early-access experience. Start with your name and email.</p><form class="signup-form"><label for="signup-name">First name</label><input id="signup-name" name="name" autocomplete="given-name" placeholder="Your first name" required maxlength="60"><label for="signup-email">Email address</label><input id="signup-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" required maxlength="254"><button class="button button-dark" type="submit">Preview early access <span class="button-spark" aria-hidden="true">✳</span></button></form><p class="form-note">Concept preview: your details stay in this browser. You won’t be added to a real waitlist, and no account is created.</p>`);
  $('.signup-form', modal).addEventListener('submit', event => {
    event.preventDefault();
    const name = $('#signup-name').value.trim();
    if (!name) { $('#signup-name').setCustomValidity('Please enter your first name.'); $('#signup-name').reportValidity(); return; }
    const email = $('#signup-email').value.trim();
    let saved = false;
    try { localStorage.setItem('aven-access-preview', JSON.stringify({ name, email, savedAt: new Date().toISOString() })); saved = true; } catch { /* Browser storage is optional. */ }
    modalContent.innerHTML = `<div class="modal-success"><span class="modal-success-icon" aria-hidden="true">✓</span><span class="modal-kicker">A LITTLE LOOK AHEAD</span><h2 class="modal-title" id="modal-title">You’re in good<br><em>company.</em></h2><p class="modal-description" id="success-message"></p><p class="form-note">This is a product concept. No email was sent, no account was created, and you haven’t joined an actual mailing list.</p><button class="button button-dark" id="success-close">Keep exploring</button></div>`;
    $('#success-message').textContent = saved ? `Thanks, ${name}. Your early-access preview has been saved in this browser.` : `Thanks, ${name}. You’ve completed the signup preview. This browser could not save your preference.`;
    $('#success-close').addEventListener('click', closeModal);
    $('#success-close').focus();
  });
  $('#signup-name').addEventListener('input', event => event.target.setCustomValidity(''));
}

const demoViews = {
  overview: '<span>Sample total portfolio</span><strong>$124,582.80</strong><div class="demo-breakdown"><div><i></i> Stocks & ETFs <strong>68%</strong></div><div><i></i> Bonds <strong>32%</strong></div></div><p>One place to see how the pieces of your sample portfolio fit together. All values are illustrative.</p>',
  insights: '<span>The bigger picture</span><strong>Clarity comes first.</strong><p>A useful portfolio view connects allocation, time horizon, and personal goals. Explore the educational perspectives on this page to get familiar with those ideas.</p>',
  activity: '<span>Sample activity</span><strong>A steady rhythm.</strong><div class="demo-breakdown"><div><i></i> Monthly contribution <strong>$250.00</strong></div><div><i></i> Frequency <strong>Monthly</strong></div></div><p>This is an example of a recurring investment plan. No payment is scheduled or processed.</p>'
};
function openDemo() {
  openModal(`<span class="modal-kicker">WELCOME TO THE AVEN PREVIEW</span><h2 class="modal-title" id="modal-title">Your bigger picture.<br><em>Beautifully clear.</em></h2><p class="modal-description">Explore a sample of the platform experience. No account needed.</p><div class="modal-demo-tabs" role="tablist" aria-label="Platform demo"><button id="demo-overview" data-demo-view="overview" class="active" role="tab" aria-selected="true" aria-controls="demo-panel">Overview</button><button id="demo-insights" data-demo-view="insights" role="tab" aria-selected="false" tabindex="-1" aria-controls="demo-panel">Perspective</button><button id="demo-activity" data-demo-view="activity" role="tab" aria-selected="false" tabindex="-1" aria-controls="demo-panel">Activity</button></div><div class="demo-summary" id="demo-panel" role="tabpanel" aria-labelledby="demo-overview" tabindex="0">${demoViews.overview}</div><p class="form-note">Illustrative experience. Live accounts, trading, and deposits are not available.</p>`);
  const buttons = $$('[data-demo-view]', modal);
  const activate = button => {
    buttons.forEach(tab => { const selected = tab === button; tab.classList.toggle('active', selected); tab.setAttribute('aria-selected', String(selected)); tab.tabIndex = selected ? 0 : -1; });
    $('#demo-panel').innerHTML = demoViews[button.dataset.demoView];
    $('#demo-panel').setAttribute('aria-labelledby', button.id);
  };
  buttons.forEach((button, index) => {
    button.addEventListener('click', () => activate(button));
    button.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % buttons.length;
      if (event.key === 'ArrowLeft') next = (index + buttons.length - 1) % buttons.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = buttons.length - 1;
      if (next !== undefined) { event.preventDefault(); activate(buttons[next]); buttons[next].focus(); }
    });
  });
}
$$('[data-open]').forEach(button => button.addEventListener('click', () => { if (button.dataset.open === 'access') openAccess(); else openDemo(); }));

const articles = {
  start: { kicker: 'GETTING STARTED · 4 MIN READ', title: 'Your first investment starts with a better question.', body: '<p>Before asking what to invest in, ask what you’re investing for. A goal gives the numbers a purpose: more flexibility, a home, a future milestone, or a longer-term financial cushion.</p><h3>Give your goal some context</h3><p>Think about when you might need the money, what resources you already have, and how you would feel if an investment fell in value. Different goals can call for different approaches.</p><h3>Get comfortable with the basics</h3><p>Understand what an investment owns, how it might earn or lose money, and what it costs. An emergency reserve and awareness of existing financial commitments can also form part of that bigger conversation.</p><p>There is no single starting point for everyone. Learning the language and asking thoughtful questions can help you approach the next step with more clarity.</p>' },
  balance: { kicker: 'PORTFOLIO THINKING · 5 MIN READ', title: 'Why your whole portfolio matters more than one pick.', body: '<p>A portfolio is a collection of exposures. One holding might connect you to a business, another to a wider market, and another to a different source of risk and potential return.</p><h3>Look at what you own together</h3><p>Two investments with different names can still own similar companies or respond to the same economic forces. Looking through the labels can help reveal concentrations you might otherwise miss.</p><h3>Understand the role of each piece</h3><p>Diversification means spreading exposure rather than depending on a single outcome. It can help manage some risks, but it does not prevent all losses or guarantee a return.</p><p>A useful portfolio conversation considers the whole collection alongside goals, time horizon, costs, and the level of uncertainty someone is willing and able to accept.</p>' },
  time: { kicker: 'LONG-TERM MINDSET · 3 MIN READ', title: 'The quiet power of showing up consistently.', body: '<p>Markets can be noisy. A regular habit creates a different rhythm: a planned moment to consider the future rather than a constant reaction to a headline.</p><h3>What compounding means</h3><p>When an investment generates a return and that return remains invested, future gains or losses apply to the new total. Over time, that relationship can create a meaningful difference, though actual results depend on the path returns take.</p><h3>Consistency still needs perspective</h3><p>Regular contributions do not guarantee a profit or protect against a falling market. Personal circumstances can change, and any plan needs room to be reviewed.</p><p>The growth explorer on this page is one way to explore the arithmetic. Its smooth, fixed-rate illustration is a learning aid, while real investments follow an uncertain path.</p>' }
};
$$('[data-article]').forEach(button => button.addEventListener('click', () => {
  const article = articles[button.dataset.article];
  openModal(`<span class="modal-kicker">${article.kicker}</span><h2 class="modal-title" id="modal-title">${article.title}</h2><div class="modal-article-body">${article.body}</div><p class="form-note">General educational information for this fictional platform concept, not a recommendation to buy or sell investments.</p>`);
}));
$$('[data-legal]').forEach(button => button.addEventListener('click', () => {
  const privacy = button.dataset.legal === 'privacy';
  openModal(privacy ? '<span class="modal-kicker">YOUR INFORMATION</span><h2 class="modal-title" id="modal-title">Privacy, simply.</h2><div class="modal-article-body"><p>This concept site does not send signup information to a server. If you complete the early-access preview, your name and email are saved in your browser’s local storage.</p><p>You can remove that information using the button below, or clear this site’s data in your browser settings. This page loads fonts from Google Fonts, which receives the network information needed to deliver them.</p></div><button class="button button-dark" id="clear-data" style="margin-top:24px">Clear my preview data</button>' : '<span class="modal-kicker">ABOUT THIS EXPERIENCE</span><h2 class="modal-title" id="modal-title">A concept to explore.</h2><div class="modal-article-body"><p>Aven is a fictional investing platform presented as an interactive design concept. No financial services, account opening, transactions, or regulated advice are provided.</p><p>All market prices, returns, holdings, and recurring plans are sample data. The calculator uses a constant illustrative return and does not forecast investment performance. Any future production service would require its own terms, disclosures, and privacy policy.</p></div>');
  $('#clear-data')?.addEventListener('click', () => {
    try { localStorage.removeItem('aven-access-preview'); showToast('Your saved preview data has been cleared.'); } catch { showToast('Browser storage is unavailable. You can clear site data in your browser settings.'); }
    closeModal();
  });
}));
let toastTimer;
function showToast(message) { clearTimeout(toastTimer); $('#toast').textContent = message; $('#toast').classList.add('visible'); toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 4500); }
$('#year').textContent = String(new Date().getFullYear());
