const themeButton = document.querySelector('#theme-toggle');
const menu = document.querySelector('#menu');
const navigation = document.querySelector('#navigation');

themeButton.hidden = false;
themeButton.setAttribute('aria-pressed', document.documentElement.classList.contains('dark'));
themeButton.addEventListener('click', () => {
  const dark = document.documentElement.classList.toggle('dark');
  themeButton.setAttribute('aria-pressed', dark);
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
  const project = hash === '#projects' ? document.querySelector('#assessment') : target;
  if (project instanceof HTMLDetailsElement) project.open = true;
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
  document.querySelectorAll('.picture').forEach(link => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      image.src = link.href;
      image.alt = link.querySelector('img').alt;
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

// Draw the portrait rosette and the two wave patterns at the displayed size.
function drawLines(canvas) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = width * scale;
  canvas.height = height * scale;
  ctx.scale(scale, scale);
  ctx.lineWidth = 0.65;

  const rosette = canvas.closest('.art');
  if (rosette) ctx.translate(width / 2, height * 0.53);
  const count = rosette ? 36 : 50;
  for (let i = 0; i < count; i++) {
    const phase = i / (count - 1);
    const gold = rosette ? i % 9 === 2 : i % 8 === 0;
    ctx.strokeStyle = gold ? '#b5952f80' : '#ad4e6452';
    ctx.beginPath();
    if (rosette) {
      for (let step = 0; step <= 720; step++) {
        const angle = step * Math.PI / 360;
        const radius = 0.225 + 0.16 * phase
          + (0.015 + 0.05 * phase) * Math.sin(6 * angle + phase * 3)
          + 0.016 * Math.cos(12 * angle + phase * 5);
        ctx.lineTo(width * radius * Math.cos(angle), height * radius * Math.sin(angle) * 1.05);
      }
      ctx.closePath();
    } else {
      for (let x = 0; x <= width; x++) {
        const y = 0.15 + phase * 0.76
          + 0.17 * Math.sin(9 * x / width + phase * 4)
          + 0.11 * Math.cos(4 * x / width - phase * 2);
        ctx.lineTo(x, height * y);
      }
    }
    ctx.stroke();
  }
}

const observer = new ResizeObserver(entries => {
  for (const entry of entries) drawLines(entry.target);
});
document.querySelectorAll('.lace').forEach(canvas => observer.observe(canvas));
