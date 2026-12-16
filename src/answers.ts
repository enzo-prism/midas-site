// A copied answer link should land on the open answer, even on a reload.
export function initAnswerLinks() {
  const reveal = () => {
    const target = document.getElementById(location.hash.slice(1));
    if (!(target instanceof HTMLDetailsElement) || !target.closest('.faq-items')) return;
    target.open = true;
    target.scrollIntoView({ behavior: 'instant', block: 'start' });
  };
  window.addEventListener('hashchange', reveal);
  if (!location.hash) return;

  // On reload, Chrome can restore the previous scroll position after the module ran.
  // Open immediately, then align once after restoration and font layout have settled.
  reveal();
  window.addEventListener('pageshow', () => {
    void document.fonts.ready.then(() => requestAnimationFrame(reveal));
  }, { once: true });
}
