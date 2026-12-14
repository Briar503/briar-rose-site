// Draw the portfolio rosettes and waves at the displayed size.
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
