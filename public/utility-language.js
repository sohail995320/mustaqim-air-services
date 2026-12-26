(() => {
  const apply = (language) => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ur' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-en][data-ur]').forEach(element => {
      element.textContent = element.getAttribute(`data-${language}`);
    });
    document.querySelectorAll('[data-language]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.language === language));
    });
  };
  let saved = 'en';
  try { if (localStorage.getItem('mustaqim-language') === 'ur') saved = 'ur'; } catch {}
  apply(saved);
  document.querySelectorAll('[data-language]').forEach(button => button.addEventListener('click', () => {
    const language = button.dataset.language;
    apply(language);
    try { localStorage.setItem('mustaqim-language', language); } catch {}
  }));
})();
