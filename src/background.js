
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    

    if (message?.type !== "FETCH_RESOURCE") {
        return;
    }

    // Accept requests only from this extension's content scripts.
    if (
        sender.id !== chrome.runtime.id ||
        !sender.tab ||
        typeof message.url !== "string"
    ) {
        sendResponse({
            success: false,
            error: "Unauthorized or invalid request"
        });

        return;
    }

    let url;

    try {
        url = new URL(message.url);

        if (!["http:", "https:"].includes(url.protocol)) {
            throw new Error("Unsupported URL protocol");
        }

    } catch (error) {
        sendResponse({
            success: false,
            error: error.message
        });

        return;
    }
    
    fetch(url.href)
        .then(async (response) => {
            
            const body = await response.text();
            

            const payload = {
                success: true,
                body,
                status: response.status,
                statusText: response.statusText,
                ok: response.ok,
                headers: [...response.headers.entries()]
            };

            

            sendResponse(payload);

           

        })
        .catch((error) => {
            

            sendResponse({
                success: false,
                error: error.message || String(error)
            });
        });

    return true;
});