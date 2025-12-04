// HELPER: The logic to inject the snipper
async function injectSnipper(tab) {
  if (!tab || !tab.id) return;
  
  // Inject CSS
  await chrome.scripting.insertCSS({
    target: { tabId: tab.id },
    files: ["content.css"]
  });
  // Inject JS
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    files: ["content.js"]
  });
}

// 1. LISTENER: Handle Hotkey (Alt+S)
chrome.commands.onCommand.addListener((command) => {
  if (command === "trigger_snap") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      injectSnipper(tabs[0]);
    });
  }
});

// 2. LISTENER: Handle Messages (From Popup or Content Script)
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  
  // Case A: Popup clicked "New Snap"
  if (message.action === "start_snip_from_popup") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      injectSnipper(tabs[0]);
    });
  }

  // Case B: Content Script finished dragging (The Snap)
  if (message.action === "capture_area") {
    const { x, y, w, h, pixelRatio } = message.coords;
    
    // Get the tab ID from the sender so we can send the result back later
    const currentTabId = sender.tab.id;

    chrome.tabs.captureVisibleTab(null, { format: "png" }, (dataUrl) => {
      // Pass tabId to the next function
      cropImage(dataUrl, x, y, w, h, pixelRatio, currentTabId);
    });
  }
});

// 3. CORE LOGIC: Crop & Send
function cropImage(dataUrl, x, y, w, h, pixelRatio, tabId) {
  fetch(dataUrl)
    .then(res => res.blob())
    .then(blob => createImageBitmap(blob))
    .then(imageBitmap => {
      const canvas = new OffscreenCanvas(w * pixelRatio, h * pixelRatio);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(imageBitmap, x * pixelRatio, y * pixelRatio, w * pixelRatio, h * pixelRatio, 0, 0, w * pixelRatio, h * pixelRatio);
      return canvas.convertToBlob({ type: "image/png" });
    })
    .then(blob => {
      const reader = new FileReader();
      reader.onloadend = () => sendToBackend(reader.result, tabId);
      reader.readAsDataURL(blob);
    })
    .catch(err => console.error("Crop failed:", err));
}

function sendToBackend(base64Image, tabId) {
  // NEW: Get both User ID and Target Language
  chrome.storage.local.get(["user_id", "target_lang"], (result) => {
    let userId = result.user_id;
    if (!userId) {
      userId = 'user_' + Math.random().toString(36).substr(2, 9);
      chrome.storage.local.set({ user_id: userId });
    }

    // Default to "No Translation" if not set
    let targetLang = result.target_lang || "No Translation";

    console.log(`Sending to AI (User: ${userId}, Lang: ${targetLang})...`);

    fetch("http://127.0.0.1:8000/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // NEW: Include 'language' in the payload
      body: JSON.stringify({ 
        image: base64Image, 
        user_id: userId,
        language: targetLang
      })
    })
    .then(async (response) => {
      // ----------------------------------------------------
      // HANDLE PAYWALL (402 ERROR)
      // ----------------------------------------------------
      if (response.status === 402) {
        // Send failure message to content script (stops the spinner)
        if (tabId) {
          chrome.tabs.sendMessage(tabId, { action: "snap_result", success: false, error: "Limit Reached" });
        }

        const paymentPage = 'data:text/html;charset=utf-8,' + encodeURIComponent(
          `<html>
            <body style="font-family: 'Segoe UI', sans-serif; text-align: center; padding: 50px;">
              <h1>🚨 Limit Reached</h1>
              <p>You have used all 3 free snaps for today.</p>
              <a href="https://buy.stripe.com/test_5kQfZg79KeNrgJY7VI24000" target="_blank">
                <button style="background: #635bff; color: white; padding: 10px 20px; border: none; border-radius: 5px; cursor: pointer;">
                  Subscribe via Stripe
                </button>
              </a>
            </body>
          </html>`
        );
        chrome.tabs.create({ url: paymentPage });
        return; 
      }
      
      const data = await response.json();
      
      // ----------------------------------------------------
      // SUCCESS: SEND RESULT BACK TO PAGE & SHOW TAB
      // ----------------------------------------------------
      
      // 1. Send message back to the page (shows the Toast notification)
      if (tabId) {
        chrome.tabs.sendMessage(tabId, {
          action: "snap_result",
          success: true,
          text: data.text
        });
      }

      // 2. Save history
      chrome.storage.local.set({
        last_text: data.text,
        is_premium: data.is_premium,
        snaps_left: data.snaps_left
      });

      // 3. Open Result Tab (Enhanced with Language info)
      const resultPage = 'data:text/html;charset=utf-8,' + encodeURIComponent(
        `<html>
           <body style="font-family: 'Segoe UI', sans-serif; padding: 40px; max-width: 800px; margin: 0 auto; background-color: #f4f6f8;">
             <div style="background: white; padding: 40px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.05);">
               <h1 style="margin-top: 0; color: #333;">Result</h1>
               <div style="margin-bottom: 20px;">
                 <span style="background: ${data.is_premium ? '#FFD700' : '#e0e0e0'}; padding: 5px 10px; border-radius: 4px; font-size: 12px; font-weight: bold; color: #333;">
                   ${data.is_premium ? "🌟 PREMIUM" : "Free Snaps Left: " + Math.max(0, data.snaps_left)}
                 </span>
                 <span style="margin-left: 10px; color: #666; font-size: 13px;">
                   Mode: <b>${targetLang}</b>
                 </span>
               </div>
               <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
               <pre style="background: #f8f9fa; padding: 20px; border-radius: 6px; border: 1px solid #e9ecef; white-space: pre-wrap; font-family: 'Consolas', monospace; color: #333; line-height: 1.5;">${data.text}</pre>
             </div>
           </body>
         </html>`
      );
      chrome.tabs.create({ url: resultPage });

    })
    .catch(error => {
      console.error("Error:", error);
      if (tabId) {
        chrome.tabs.sendMessage(tabId, { action: "snap_result", success: false, error: "Server Error" });
      }
    });
  });
}