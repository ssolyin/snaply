# Snaply 📸

**Snaply** is a full-stack Google Chrome Extension that brings "Smart OCR" to the browser. It allows users to capture any part of a webpage (images, videos, protected PDFs), extract the text using AI, and instantly translate it.

It features a complete **startup-grade architecture**: a Python backend, AI integration, a database for user quotas, a Freemium monetization model with Stripe, and real-time analytics.

---

## 🚀 Key Features

* **Visual Snipping Tool:** Custom-built frontend overlay to draw and capture specific screen regions.
* **AI-Powered OCR:** Uses **OpenAI GPT-4o-mini (Vision)** for high-accuracy text and code extraction.
* **Polyglot Translation:** Instantly translates extracted text into 5+ languages (Spanish, French, German, etc.).
* **Freemium Monetization:**
    * **Free Tier:** 3 Snaps per day.
    * **Paywall:** Blocks access after the limit is reached.
    * **Pro Tier:** One-time payment via **Stripe** to unlock unlimited access.
* **Observability:** Tracks latency, error rates, and paywall hits using **PostHog**.
* **User Management:** Tracks user quotas and premium status via **Supabase** (PostgreSQL).

---

## 🛠️ Tech Stack

* **Frontend:** Chrome Extension (Manifest V3), HTML5 Canvas, Vanilla JS.
* **Backend:** Python **FastAPI**.
* **AI Model:** OpenAI `gpt-4o-mini`.
* **Database:** Supabase (PostgreSQL).
* **Payments:** Stripe Payment Links.
* **Analytics:** PostHog.

---

## ⚙️ Installation & Setup

### Prerequisites
* Python 3.8+
* Google Chrome Browser

### 1. Backend Setup (The Server)
The backend handles the API keys, database logic, and AI processing.

1.  Navigate to the backend folder:
    ```bash
    cd backend
    ```

2.  Create and activate a virtual environment:
    ```bash
    # Windows
    python -m venv venv
    venv\Scripts\activate

    # Mac/Linux
    python3 -m venv venv
    source venv/bin/activate
    ```

3.  Install the required dependencies:
    ```bash
    pip install fastapi uvicorn openai supabase posthog python-dotenv pydantic
    ```

4.  Create a `.env` file in the `backend/` folder and add your API keys:
    ```env
    OPENAI_API_KEY=sk-proj-...
    SUPABASE_URL=[https://your-project.supabase.co](https://your-project.supabase.co)
    SUPABASE_KEY=your-anon-key
    POSTHOG_API_KEY=phc_...
    POSTHOG_HOST=[https://us.i.posthog.com](https://us.i.posthog.com)
    ```
    *(Note: For grading/demo purposes, these keys must be active.)*

5.  Start the server:
    ```bash
    python main.py
    ```
    *You should see: `Uvicorn running on http://127.0.0.1:8000`*

### 2. Extension Setup (The Client)
1.  Open Chrome and navigate to `chrome://extensions/`.
2.  Toggle **Developer mode** (top right corner) to **ON**.
3.  Click the **Load unpacked** button.
4.  Select the `extension` folder from this project directory.
5.  The **Snaply** icon should appear in your toolbar.

---

## 🎮 How to Use (Demo Flow)

1.  **Snap Text:**
    * Press `Alt+S` (or click the extension icon → "New Snap").
    * The screen will darken. Drag a box around any text (e.g., text inside a YouTube video).
    * Wait for the "Success" notification. The text is now copied to your clipboard!

2.  **Translate:**
    * Click the extension icon.
    * Select a language from the dropdown (e.g., "Translate to Spanish").
    * Take another snap. The result will be translated automatically.

3.  **Hit the Paywall:**
    * The free limit is **3 snaps**.
    * Take a 4th snap. A "Limit Reached" page will open with a button to upgrade.

4.  **Upgrade (Stripe Integration):**
    * Clicking "Upgrade to Pro" redirects to a secure Stripe Checkout page.

---

## 🔓 Admin Tools (For Grading/Testing)

Since this runs locally, you can use these hidden admin endpoints to simulate payment or reset quotas without using a credit card.

1.  **Trigger the Limit:** Use the app until you hit the "Limit Reached" page.
2.  **Find your ID:** Your anonymous User ID is displayed at the bottom of the error page (e.g., `user_x1y2z3`).
3.  **Reset Quota (To test Free Tier again):**
    Open this URL in your browser:
    `http://127.0.0.1:8000/admin/reset?user_id=YOUR_USER_ID`
4.  **Force Upgrade (To test Pro Tier):**
    Open this URL in your browser:
    `http://127.0.0.1:8000/admin/upgrade?user_id=YOUR_USER_ID`

---

## 📂 Project Structure

```text
snap-solve-ai/
├── backend/                # Python FastAPI Server
│   ├── main.py             # Main application logic (API, DB, AI)
│   ├── .env                # API Keys (Not committed to git)
│   └── requirements.txt    # Python dependencies
│
├── extension/              # Chrome Extension
│   ├── manifest.json       # Permissions & Config
│   ├── background.js       # Core logic (Communication & Image Processing)
│   ├── content.js          # Snipping Tool (Overlay & Canvas)
│   ├── popup.html          # UI for History & Settings
│   └── icons/              # App Icons
│
└── README.md               # Documentation