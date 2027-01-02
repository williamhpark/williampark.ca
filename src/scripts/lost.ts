const power = document.querySelector('#power')!;
const reply = document.querySelector('#machine [role=status]')!;

power.addEventListener('click', () => {
  const on = power.getAttribute('aria-pressed') !== 'true';
  power.setAttribute('aria-pressed', String(on));
  reply.textContent = on ? 'Nope, still nothing here.' : 'Back to sleep.';
});
