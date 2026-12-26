chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {

    if (message.type !== "FETCH_RESOURCE") {
        return;
    }

    console.log("Fetching resource:", message.url);

    const url = new URL(message.url);

    if (!["http:", "https:"].includes(url.protocol)) {
        sendResponse({
            success: false,
            error: "Unsupported URL protocol"
        });

        return;
    }

    fetch(url.href)
        .then(async (response) => {

            console.log("Fetch successful:", response.status);

            const body = await response.text();

            sendResponse({
                success: true,
                body: body,
                status: response.status,
                headers: [...response.headers.entries()]
            });

        })
        .catch((error) => {

            console.error("Fetch failed:", error);

            sendResponse({
                success: false,
                error: error.message
            });

        });

    return true;
});