document.addEventListener('DOMContentLoaded', () => {
  // ---------------------------------------------------------
  // CONFIG: PASTE YOUR STRIPE LINK HERE
  const STRIPE_LINK = "https://buy.stripe.com/test_5kQfZg79KeNrgJY7VI24000";
  // ---------------------------------------------------------

  // 1. Load data from storage (History, Premium Status, Language)
  chrome.storage.local.get(['last_text', 'is_premium', 'snaps_left', 'target_lang'], (data) => {
    
    // A. Update Text History
    if (data.last_text) {
      document.getElementById('last-text').innerText = data.last_text;
      document.getElementById('last-text').classList.remove('empty-state');
    }

    // B. Restore Language Selection
    if (data.target_lang) {
      const langSelect = document.getElementById('lang-select');
      if (langSelect) {
        langSelect.value = data.target_lang;
      }
    }

    // C. Update Badge & Upgrade Button
    const badge = document.getElementById('status-badge');
    const upgradeBtn = document.getElementById('upgrade-btn');

    if (data.is_premium) {
      // PREMIUM STATE
      badge.textContent = "PRO";
      badge.style.background = "#FFD700"; // Gold
      badge.style.color = "#000";
      if (upgradeBtn) upgradeBtn.style.display = "none"; // Hide button for pro users
    } else {
      // FREE STATE
      const left = data.snaps_left !== undefined ? data.snaps_left : 3;
      badge.textContent = `${left} Left`;
      badge.style.background = "#e0e0e0";
      
      // Show Upgrade Button
      if (upgradeBtn) upgradeBtn.style.display = "block";
    }
  });

  // 2. Language Dropdown Handler (Save selection)
  const langSelect = document.getElementById('lang-select');
  if (langSelect) {
    langSelect.addEventListener('change', (e) => {
      chrome.storage.local.set({ target_lang: e.target.value });
    });
  }

  // 3. Snap Button Handler
  document.getElementById('snap-btn').addEventListener('click', () => {
    chrome.runtime.sendMessage({ action: "start_snip_from_popup" });
    window.close(); // Close popup so user can see the screen
  });

  // 4. Upgrade Button Handler
  const upgradeBtn = document.getElementById('upgrade-btn');
  if (upgradeBtn) {
    upgradeBtn.addEventListener('click', () => {
      chrome.tabs.create({ url: STRIPE_LINK });
    });
  }
});