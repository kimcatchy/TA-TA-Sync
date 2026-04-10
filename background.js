importScripts('crypto-js.min.js');

// 1. Set rules to enable the icon only on specific domains
chrome.runtime.onInstalled.addListener(() => {
    // Disable by default upon installation
    // chrome.action.disable(); // optional: might be needed as it's managed per tab

    chrome.declarativeContent.onPageChanged.removeRules(undefined, () => {
        chrome.declarativeContent.onPageChanged.addRules([
            {
                conditions: [
                    new chrome.declarativeContent.PageStateMatcher({
                        pageUrl: { hostEquals: 'localhost' },
                    }),
                    new chrome.declarativeContent.PageStateMatcher({
                        pageUrl: { hostEquals: 'end.drzg.win' },
                    })
                ],
                actions: [new chrome.declarativeContent.ShowAction()],
            },
        ]);
    });
});

function computeSign({ token, path, body = "", timestamp }) {
    const headers = JSON.stringify({
        platform: "3",
        timestamp: timestamp,
        dId: "",
        vName: "1.0.0",
    });
    const signString = `${path}${body}${timestamp}${headers}`;
    const hmac = CryptoJS.HmacSHA256(signString, token).toString(CryptoJS.enc.Hex);
    return CryptoJS.MD5(hmac).toString(CryptoJS.enc.Hex);
}

// Helper to map site locale to SKPORT locale
function getSkLanguage(siteLang) {
    const mapping = {
        'kr': 'ko',
        'jp': 'ja',
        'tc': 'zh_Hant',
        'en': 'en'
    };
    return mapping[siteLang] || 'en';
}

async function fetchSKPort(siteLang) {
    const config = await chrome.storage.local.get(['skportToken', 'accountUid', 'accountServer']);
    let SKPORT_TOKEN = config.skportToken ? config.skportToken.trim() : null;
    const ACCOUNT_UID = config.accountUid ? config.accountUid.trim() : null;
    const ACCOUNT_SERVER = config.accountServer || "2"; // Default to 2 (Asia)

    if (!SKPORT_TOKEN || !ACCOUNT_UID) {
        throw new Error("Please configure your token and UID in the extension settings first.");
    }

    // Ensure the token is not URL-encoded
    try {
        if (SKPORT_TOKEN.includes('%')) {
            SKPORT_TOKEN = decodeURIComponent(SKPORT_TOKEN);
        }
    } catch (e) {
        console.warn("Failed to decode token, using as is.");
    }

    const oauthRes = await fetch("https://as.gryphline.com/user/oauth2/v2/grant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appCode: "6eb76d4e13aa36e6", token: SKPORT_TOKEN, type: 0 }),
    }).then(r => r.json());

    if (oauthRes.status !== 0) {
        const errMsg = oauthRes.msg || oauthRes.message || "Unknown OAuth error";
        throw new Error(`OAuth failed: ${errMsg}`);
    }

    const ts = Math.floor(Date.now() / 1000).toString();
    const credRes = await fetch("https://zonai.skport.com/web/v1/user/auth/generate_cred_by_code", {
        method: "POST",
        headers: { "Content-Type": "application/json", "platform": "3", "timestamp": ts, "vName": "1.0.0" },
        body: JSON.stringify({ kind: 1, code: oauthRes.data.code }),
    }).then(r => r.json());

    if (credRes.code !== 0) throw new Error(`Cred generation failed: ${credRes.msg}`);

    const { cred, token } = credRes.data;

    const apiPath = "/api/v1/game/endfield/card/detail";
    const currentTs = Math.floor(Date.now() / 1000).toString();
    const sign = computeSign({ token, path: apiPath, timestamp: currentTs });

    const cardRes = await fetch(`https://zonai.skport.com${apiPath}`, {
        headers: {
            "cred": cred,
            "platform": "3",
            "vName": "1.0.0",
            "sign": sign,
            "timestamp": currentTs,
            "sk-game-role": `3_${ACCOUNT_UID}_${ACCOUNT_SERVER}`,
            "sk-language": getSkLanguage(siteLang)
        },
    }).then(r => r.json());

    if (cardRes.code !== 0) throw new Error(`Data acquisition failed: ${cardRes.message}`);

    return cardRes.data.detail;
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'CHECK_STATUS') {
        chrome.storage.local.get(['skportToken', 'accountUid'], (data) => {
            const isConfigured = !!(data.skportToken && data.accountUid);
            sendResponse({ status: 'ok', isConfigured });
        });
        return true; // Indicates async response
    }
    
    if (request.action === 'FETCH_DATA') {
        fetchSKPort(request.lang)
            .then(data => sendResponse({ status: 'success', data }))
            .catch(error => sendResponse({ status: 'error', error: error.message }));
        return true; // Indicates async response
    }

    if (request.action === 'OPEN_OPTIONS') {
        if (chrome.action.openPopup) {
            // Open the same bubble popup as clicking the icon next to the address bar
            chrome.action.openPopup();
        } else {
            // Fallback: Open a popup window for older Chrome versions
            chrome.windows.create({
                url: chrome.runtime.getURL("popup.html"),
                type: "popup",
                width: 360,
                height: 560,
                focused: true
            });
        }
        sendResponse({ status: 'ok' });
        return false;
    }
});