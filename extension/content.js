(function() {
  if (document.getElementById("snap-overlay")) return;

  let startX, startY, isDragging = false;
  let overlay, selectionBox, loadingSpinner, toast;

  function initSnipper() {
    overlay = document.createElement("div");
    overlay.id = "snap-overlay";
    document.body.appendChild(overlay);

    selectionBox = document.createElement("div");
    selectionBox.id = "snap-selection-box";
    overlay.appendChild(selectionBox);

    overlay.addEventListener("mousedown", onMouseDown);
    overlay.addEventListener("mousemove", onMouseMove);
    overlay.addEventListener("mouseup", onMouseUp);
    document.addEventListener("keydown", onKeyDown);
  }

  // --- UI HELPERS ---
  function showLoading() {
    loadingSpinner = document.createElement("div");
    loadingSpinner.id = "snap-loading";
    loadingSpinner.innerHTML = '<div class="snap-spinner"></div><span>Extracting Text...</span>';
    document.body.appendChild(loadingSpinner);
  }

  function hideLoading() {
    if (loadingSpinner) loadingSpinner.remove();
  }

  function showToast(text, isError = false) {
    toast = document.createElement("div");
    toast.id = "snap-toast";
    toast.style.background = isError ? "#e74c3c" : "#27ae60";
    toast.innerHTML = isError ? `⚠️ ${text}` : `✅ ${text}`;
    document.body.appendChild(toast);

    // Trigger animation
    setTimeout(() => toast.classList.add("show"), 10);

    // Remove after 3 seconds
    setTimeout(() => {
      toast.classList.remove("show");
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }
  // ------------------

  function cleanup() {
    if (overlay) { overlay.remove(); overlay = null; }
    document.removeEventListener("keydown", onKeyDown);
  }

  function onKeyDown(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      cleanup();
    }
  }

  function onMouseDown(e) {
    isDragging = true;
    startX = e.clientX;
    startY = e.clientY;
    selectionBox.style.left = startX + "px";
    selectionBox.style.top = startY + "px";
    selectionBox.style.width = "0px";
    selectionBox.style.height = "0px";
  }

  function onMouseMove(e) {
    if (!isDragging) return;
    const width = Math.abs(e.clientX - startX);
    const height = Math.abs(e.clientY - startY);
    selectionBox.style.width = width + "px";
    selectionBox.style.height = height + "px";
    selectionBox.style.left = Math.min(e.clientX, startX) + "px";
    selectionBox.style.top = Math.min(e.clientY, startY) + "px";
  }

  function onMouseUp(e) {
    isDragging = false;
    const rect = selectionBox.getBoundingClientRect();
    cleanup(); // Remove overlay immediately

    if (rect.width > 10 && rect.height > 10) {
      showLoading(); // 1. SHOW LOADING SPINNER
      
      chrome.runtime.sendMessage({
        action: "capture_area",
        coords: { x: rect.x, y: rect.y, w: rect.width, h: rect.height, pixelRatio: window.devicePixelRatio }
      });
    }
  }

  // LISTEN FOR RESULTS FROM BACKGROUND
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.action === "snap_result") {
      hideLoading(); // 2. HIDE SPINNER

      if (msg.success) {
        // 3. AUTO COPY TO CLIPBOARD
        navigator.clipboard.writeText(msg.text).then(() => {
          showToast("Text Copied to Clipboard!"); // 4. SHOW SUCCESS
        });
      } else {
        showToast(msg.error || "Error", true);
      }
    }
  });

  initSnipper();
})();