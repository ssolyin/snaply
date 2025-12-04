document.addEventListener('DOMContentLoaded', () => {

  const STRIPE_LINK = "https://buy.stripe.com/test_5kQfZg79KeNrgJY7VI24000";

  chrome.storage.local.get(['last_text', 'is_premium', 'snaps_left', 'target_lang'], (data) => {
    
    if (data.last_text) {
      document.getElementById('last-text').innerText = data.last_text;
      document.getElementById('last-text').classList.remove('empty-state');
    }

    if (data.target_lang) {
      const langSelect = document.getElementById('lang-select');
      if (langSelect) {
        langSelect.value = data.target_lang;
      }
    }

    const badge = document.getElementById('status-badge');
    const upgradeBtn = document.getElementById('upgrade-btn');

    if (data.is_premium) {
      badge.textContent = "PRO";
      badge.style.background = "#FFD700";
      badge.style.color = "#000";
      if (upgradeBtn) upgradeBtn.style.display = "none";
    } else {
      const left = data.snaps_left !== undefined ? data.snaps_left : 3;
      badge.textContent = `${left} Left`;
      badge.style.background = "#e0e0e0";
      
      if (upgradeBtn) upgradeBtn.style.display = "block";
    }
  });

  const langSelect = document.getElementById('lang-select');
  if (langSelect) {
    langSelect.addEventListener('change', (e) => {
      chrome.storage.local.set({ target_lang: e.target.value });
    });
  }

  document.getElementById('snap-btn').addEventListener('click', () => {
    chrome.runtime.sendMessage({ action: "start_snip_from_popup" });
    window.close();
  });

  const upgradeBtn = document.getElementById('upgrade-btn');
  if (upgradeBtn) {
    upgradeBtn.addEventListener('click', () => {
      chrome.tabs.create({ url: STRIPE_LINK });
    });
  }
});