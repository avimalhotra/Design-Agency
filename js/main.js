const mobile = matchMedia('(max-width: 800px)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const nav = document.querySelector('#site-nav');
const menuButton = document.querySelector('.menu-toggle');
const servicesMenu = document.querySelector('.services-menu');
const submenu = document.querySelector('.submenu');

function closeDropdowns() {
  servicesMenu.open = false;
  submenu.open = false;
}

function setMobileMenu(open, restoreFocus = false) {
  nav.hidden = mobile.matches && !open;
  menuButton.setAttribute('aria-expanded', String(mobile.matches && open));
  if (!open) closeDropdowns();
  if (restoreFocus) menuButton.focus();
}

function resetMenu() {
  const focusInNav = nav.contains(document.activeElement);
  const focusOnToggle = document.activeElement === menuButton;
  menuButton.hidden = !mobile.matches;
  nav.toggleAttribute('data-collapsible', mobile.matches);
  setMobileMenu(false, mobile.matches && focusInNav);
  if (!mobile.matches && focusOnToggle) servicesMenu.querySelector('summary').focus();
}

menuButton.addEventListener('click', () => setMobileMenu(nav.hidden));
mobile.addEventListener('change', resetMenu);
resetMenu();

servicesMenu.addEventListener('toggle', () => {
  if (!servicesMenu.open) submenu.open = false;
});

nav.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  const destination = document.getElementById(link.hash.slice(1));
  if (destination && (mobile.matches || servicesMenu.contains(link))) {
    destination.setAttribute('tabindex', '-1');
    destination.focus({ preventScroll: true });
  }
  setMobileMenu(false);
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  const dialog = document.querySelector('#account-dialog');
  if (dialog.open) return;
  if (submenu.open) {
    submenu.open = false;
    submenu.querySelector('summary').focus();
  } else if (servicesMenu.open) {
    closeDropdowns();
    servicesMenu.querySelector('summary').focus();
  } else if (mobile.matches && !nav.hidden) {
    setMobileMenu(false, true);
  }
});

document.addEventListener('click', (event) => {
  if (!event.target.closest('.services-menu')) closeDropdowns();
  if (mobile.matches && !event.target.closest('.header-row') && !nav.hidden) {
    setMobileMenu(false, nav.contains(document.activeElement));
  }
});

const track = document.querySelector('#testimonial-track');
const cards = [...track.children];
let selected = 0;
let scrollingToCard = false;
let settleTimer;

function syncSlide() {
  const firstLeft = cards[0].offsetLeft;
  selected = cards.reduce((closest, card, index) =>
    Math.abs(card.offsetLeft - firstLeft - track.scrollLeft) <
    Math.abs(cards[closest].offsetLeft - firstLeft - track.scrollLeft) ? index : closest, 0);
}

track.addEventListener('scroll', () => {
  clearTimeout(settleTimer);
  settleTimer = setTimeout(() => {
    if (!scrollingToCard) syncSlide();
    scrollingToCard = false;
  }, 150);
}, { passive: true });
for (const button of document.querySelectorAll('[data-slide]')) {
  button.addEventListener('click', () => {
    selected = (selected + Number(button.dataset.slide) + cards.length) % cards.length;
    scrollingToCard = true;
    track.scrollTo({
      left: cards[selected].offsetLeft - cards[0].offsetLeft,
      behavior: reducedMotion.matches ? 'instant' : 'smooth',
    });
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => { scrollingToCard = false; }, 800);
  });
}

const stats = document.querySelector('.stats');
let counted = false;
stats.addEventListener('pointerenter', (event) => {
  if (counted || event.pointerType === 'touch') return;
  counted = true;
  for (const counter of stats.querySelectorAll('[data-count]')) {
    const values = counter.dataset.count.split(',');
    const number = counter.querySelector('span');
    if (reducedMotion.matches) {
      number.textContent = values.at(-1);
      continue;
    }
    let startTime;
    function step(time) {
      startTime ??= time;
      const progress = Math.min((time - startTime) / 1500, 1);
      const eased = 1 - (1 - progress) ** 2;
      number.textContent = values[Math.min(values.length - 1, Math.floor(eased * values.length))];
      if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
});

const form = document.querySelector('#subscribe-form');
const feedback = document.querySelector('.form-feedback');
form.hidden = false;
form.addEventListener('submit', (event) => {
  event.preventDefault();
  feedback.textContent = 'This is a demo. Your email was not saved or sent.';
});
form.addEventListener('input', () => { feedback.textContent = ''; });

const dialog = document.querySelector('#account-dialog');
let accountTrigger;
for (const button of document.querySelectorAll('[data-account]')) {
  button.addEventListener('click', () => {
    accountTrigger = button;
    dialog.querySelector('h2').textContent = button.dataset.account;
    dialog.showModal();
  });
}
dialog.addEventListener('close', () => {
  if (nav.hidden) menuButton.focus();
  else accountTrigger?.focus();
});

for (const image of document.images) {
  function showFallback() {
    image.hidden = true;
    if (!image.alt) return;
    const fallback = document.createElement('span');
    fallback.className = 'image-fallback';
    fallback.textContent = image.alt;
    image.after(fallback);
  }
  if (image.complete && !image.naturalWidth) showFallback();
  else image.addEventListener('error', showFallback, { once: true });
}
