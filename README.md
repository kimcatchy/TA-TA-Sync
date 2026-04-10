# TA-TA Sync

Secure bridge extension designed to sync data to TA-TA

## 🚀 Key Features

- **Auto-Token Detection**: Automatically detects the `ACCOUNT_TOKEN` cookie from the official site.
- **Secure Proxy**: Fetches game data directly from APIs and returns only the processed results (**Sensitive tokens are never exposed to the web app**)
- **Multi-Language Support**: Supports English, Korean, Japanese, and Traditional Chinese

## 📂 File Structure

- `manifest.json`: Metadata and permissions
- `background.js`: **Secure Proxy Engine** (Handles OAuth, Signing, and Fetching)
- `content.js`: Communication bridge with the TA-TA web app
- `popup.html` / `popup.js`: Configuration UI
