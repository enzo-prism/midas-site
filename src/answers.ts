// A copied answer link should land on an open, readable answer, including on hash navigation.
export function initAnswerLinks() {
  const reveal = () => {
    const target = document.getElementById(location.hash.slice(1));
    if (!(target instanceof HTMLDetailsElement) || !target.closest('.faq-items')) return;
    target.open = true;
    target.scrollIntoView({ behavior: 'instant', block: 'start' });
  };
  window.addEventListener('hashchange', reveal);
  if (location.hash) void document.fonts.ready.then(reveal);
}
