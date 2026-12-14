const themeButton = document.querySelector('#theme-toggle');
const menu = document.querySelector('#menu');
const navigation = document.querySelector('#navigation');

const assessmentPreviews = document.querySelectorAll('#assessment [data-dark]');
function syncPreviews(dark) {
  for (const link of assessmentPreviews) {
    link.dataset.light ??= link.getAttribute('href');
    link.href = dark ? link.dataset.dark : link.dataset.light;
    const thumbnail = link.querySelector('img');
    if (thumbnail) thumbnail.src = link.href;
  }
}

syncPreviews(document.documentElement.classList.contains('dark'));
themeButton.hidden = false;
themeButton.setAttribute('aria-pressed', document.documentElement.classList.contains('dark'));
themeButton.addEventListener('click', () => {
  const dark = document.documentElement.classList.toggle('dark');
  themeButton.setAttribute('aria-pressed', dark);
  syncPreviews(dark);
  try {
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  } catch {
    // Keep the current theme even if storage is unavailable.
  }
});

function setMenu(open) {
  menu.setAttribute('aria-expanded', open);
  menu.textContent = open ? 'Close' : 'Menu';
}

menu.hidden = false;
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});

// Open the correct row before the browser jumps to a section, including repeat visits.
function revealProject(hash) {
  const target = document.getElementById(hash.slice(1));
  if (target instanceof HTMLDetailsElement) target.open = true;
}

navigation.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (link) {
    setMenu(false);
    revealProject(link.hash);
  }
});
revealProject(location.hash);
window.addEventListener('hashchange', () => revealProject(location.hash));

// Closing a taller row above the new one can move its heading off screen.
document.querySelectorAll('details[name="work"] summary').forEach(summary => {
  summary.addEventListener('click', () => {
    requestAnimationFrame(() => summary.scrollIntoView({ block: 'nearest' }));
  });
});

const preview = document.querySelector('#preview');
if (preview.showModal) {
  const image = preview.querySelector('img');
  document.querySelectorAll('.picture, [data-preview]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      image.src = link.href;
      image.alt = link.dataset.alt || link.querySelector('img').alt;
      preview.showModal();
    });
  });
  preview.addEventListener('click', event => {
    if (event.target === preview) preview.close();
  });
}

const copyButton = document.querySelector('#copy-email');
if (navigator.clipboard?.writeText) {
  const status = document.querySelector('#copy-result');
  let timer;
  copyButton.hidden = false;
  copyButton.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(document.querySelector('.mail a').textContent);
      status.textContent = 'Email address copied';
    } catch {
      status.textContent = 'Select the email address to copy it manually.';
    }
    clearTimeout(timer);
    timer = setTimeout(() => { status.textContent = ''; }, 2500);
  });
}
