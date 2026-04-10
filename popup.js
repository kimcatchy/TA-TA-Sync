// popup.js

const translations = {
    ko: {
        title: "⚙️ 계정 설정",
        label_token: "SKPORT 토큰",
        label_uid: "계정 UID",
        label_server: "계정 서버",
        btn_save: "설정 저장",
        status_empty: "❌ 모든 필드를 입력해주세요.",
        status_success: "✅ 설정이 저장되었습니다!",
        status_detected: "🔍 SKPORT 토큰 자동 감지됨",
        status_not_found: "💡 SKPORT 사이트에 로그인 후 새로고침 해주세요.",
        footer_note: "저장 후 TA-TA 웹사이트에서<br>동기화 버튼을 눌러주세요."
    },
    en: {
        title: "⚙️ Account Settings",
        label_token: "SKPORT TOKEN",
        label_uid: "ACCOUNT UID",
        label_server: "ACCOUNT SERVER",
        btn_save: "Save Settings",
        status_empty: "❌ Please fill in all fields.",
        status_success: "✅ Settings saved successfully!",
        status_detected: "🔍 SKPORT Token Auto-Detected",
        status_not_found: "💡 Please login to SKPORT and refresh the page.",
        footer_note: "After saving, click the sync button<br>on the TA-TA website."
    },
    ja: {
        title: "⚙️ アカウント設定",
        label_token: "SKPORT トークン",
        label_uid: "アカウント UID",
        label_server: "アカウントサーバー",
        btn_save: "設定を保存",
        status_empty: "❌ すべての項目を入力してください。",
        status_success: "✅ 設定を保存しました！",
        status_detected: "🔍 SKPORT トークンを自動検出",
        status_not_found: "💡 SKPORTサイトにログイン後、ページを再読み込みしてください。",
        footer_note: "保存後、TA-TAウェブサイトで<br>同期ボタンを押してください。"
    },
    zh: {
        title: "⚙️ 帳號設定",
        label_token: "SKPORT Token",
        label_uid: "帳號 UID",
        label_server: "帳號伺服器",
        btn_save: "儲存設定",
        status_empty: "❌ 請填寫所有欄位。",
        status_success: "✅ 設定已儲存！",
        status_detected: "🔍 已自動偵測到 SKPORT Token",
        status_not_found: "💡 請登入 SKPORT 並重新整理頁面。",
        footer_note: "儲存後，請在 TA-TA 網站上<br>點擊同步按鈕。"
    }
};

// Detect browser language (ko, ja, zh, en)
const browserLang = navigator.language.split('-')[0];
const lang = translations[browserLang] ? browserLang : 'en';

function applyTranslations() {
    const t = translations[lang];
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (t[key]) {
            el.innerHTML = t[key];
        }
    });
}

// Find SKPORT ACCOUNT_TOKEN from cookies (enhanced version)
async function detectToken() {
    return new Promise((resolve) => {
        // Search all cookies for the .skport.com domain
        chrome.cookies.getAll({ name: 'ACCOUNT_TOKEN' }, (cookies) => {
            // Select the latest/valid cookie among skport.com related domains
            const skportCookie = cookies.find(c => c.domain.includes('skport.com'));
            if (skportCookie && skportCookie.value) {
                try {
                    // Cookies might be URL-encoded (e.g., %2F instead of /)
                    resolve(decodeURIComponent(skportCookie.value));
                } catch (e) {
                    resolve(skportCookie.value);
                }
            } else {
                resolve(null);
            }
        });
    });
}

// 1. Load existing settings upon page load
document.addEventListener('DOMContentLoaded', async () => {
    applyTranslations();
    const t = translations[lang];

    // 1. Fetch saved configuration
    chrome.storage.local.get(['skportToken', 'accountUid', 'accountServer'], async (data) => {
        if (data.skportToken) document.getElementById('token').value = data.skportToken;
        if (data.accountUid) document.getElementById('uid').value = data.accountUid;
        if (data.accountServer) document.getElementById('server').value = data.accountServer;

        // 2. Attempt automatic cookie detection
        const detectedToken = await detectToken();
        if (detectedToken) {
            if (detectedToken !== data.skportToken) {
                document.getElementById('token').value = detectedToken;
                showStatus(t.status_detected, '#f59e0b');
            }
        } else if (!data.skportToken) {
            // Display guidance if no token is found or detected
            showStatus(t.status_not_found, '#a1a1aa');
        }
    });
});

// 2. Handle save button click
document.getElementById('saveBtn').addEventListener('click', () => {
    const t = translations[lang];
    const token = document.getElementById('token').value.trim();
    const uid = document.getElementById('uid').value.trim();
    const server = document.getElementById('server').value;

    if (!token || !uid) {
        showStatus(t.status_empty, '#ef4444');
        return;
    }

    chrome.storage.local.set({
        skportToken: token,
        accountUid: uid,
        accountServer: server
    }, () => {
        showStatus(t.status_success, '#10b981');
        
        // Notify the web app of the status change
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]?.id) {
                chrome.tabs.sendMessage(tabs[0].id, { type: 'TATA_EXT_CONFIG_UPDATED' });
            }
        });

        setTimeout(() => { window.close(); }, 1000);
    });
});

function showStatus(text, color) {
    const status = document.getElementById('status');
    status.innerHTML = text; // Allow HTML (e.g., br tags)
    status.style.color = color;
}