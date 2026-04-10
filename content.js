// content.js
// TA-TA Sync Extension Bridge

// 1. Notify the web app that the extension is ready
try {
    window.postMessage({ type: 'TATA_EXT_READY' }, '*');
} catch (e) {
    console.warn('[TA-TA Sync] Failed to send ready message:', e);
}

// 2. Listen for messages from the background/popup script
if (chrome.runtime?.id) {
    chrome.runtime.onMessage.addListener((message) => {
        if (message.type === 'TATA_EXT_CONFIG_UPDATED') {
            window.postMessage({ type: 'TATA_EXT_READY' }, '*');
        }
    });
}

// 3. Listen for messages from the web app
window.addEventListener('message', (event) => {
    if (event.source !== window || !event.data) return;

    const data = event.data;
    if (data.type === 'TATA_WEB_REQUEST') {
        // Check if extension context is still valid
        if (!chrome.runtime?.id) {
            console.error('[TA-TA Sync] Extension context invalidated. Please refresh the page.');
            window.postMessage({
                type: 'TATA_EXT_RESPONSE',
                messageId: data.messageId,
                response: { status: 'error', error: 'EXTENSION_RELOADED' }
            }, '*');
            return;
        }

        try {
            chrome.runtime.sendMessage(data.payload, (response) => {
                // Check for lastError to avoid uncaught exceptions
                if (chrome.runtime.lastError) {
                    console.warn('[TA-TA Sync] Runtime error:', chrome.runtime.lastError.message);
                    return;
                }
                
                window.postMessage({
                    type: 'TATA_EXT_RESPONSE',
                    messageId: data.messageId,
                    response: response
                }, '*');
            });
        } catch (error) {
            console.error('[TA-TA Sync] Message forwarding failed:', error);
        }
    }
});