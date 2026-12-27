// Classify DOM elements for compatibility analysis
export function classifyElement(element) {

    if (
        !element ||
        element.nodeType !== Node.ELEMENT_NODE
    ) {
        return "other";
    }

    const tag = element.tagName.toLowerCase();

    const role = element.getAttribute("role");

    const className =
        typeof element.className === "string"
            ? element.className.toLowerCase()
            : "";


    // Media elements
    if (
        [
            "img",
            "video",
            "canvas",
            "picture",
            "svg"
        ].includes(tag)
    ) {
        return "media";
    }


    // Form elements
    if (
        [
            "input",
            "textarea",
            "select"
        ].includes(tag)
    ) {
        return "form-input";
    }


    // Interactive buttons
    if (
        tag === "button" ||
        role === "button" ||
        element.hasAttribute("onclick")
    ) {
        return "button";
    }


    // Links styled as buttons
    if (
        tag === "a" &&
        (
            role === "button" ||
            className.includes("button") ||
            className.includes("btn")
        )
    ) {
        return "button-link";
    }


    // Navigation elements
    if (
        tag === "nav" ||
        role === "navigation"
    ) {
        return "navigation";
    }


    // Normal links
    if (tag === "a") {
        return "link";
    }


    // Editable elements
    if (element.isContentEditable) {
        return "editable";
    }


    // Common layout containers
    if (
        [
            "div",
            "section",
            "article",
            "main",
            "aside"
        ].includes(tag)
    ) {
        return "container";
    }


    return "other";

}


// Generate a DOM selector for an element
export function getElementSelector(element) {

    if (
        !element ||
        element.nodeType !== Node.ELEMENT_NODE
    ) {
        return "";
    }


    // Use ID when available
    if (element.id) {
        return `#${CSS.escape(element.id)}`;
    }


    const path = [];

    let current = element;


    while (
        current &&
        current.nodeType === Node.ELEMENT_NODE
    ) {

        let selector = current.tagName.toLowerCase();


        // Stop at an element with an ID
        if (current.id) {

            selector += `#${CSS.escape(current.id)}`;

            path.unshift(selector);

            break;

        }


        // Use a stable class when available
        if (
            typeof current.className === "string" &&
            current.className.trim()
        ) {

            const classes = current.className
                .trim()
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2);

            if (classes.length > 0) {

                selector += classes
                    .map(className => `.${CSS.escape(className)}`)
                    .join("");

            }

        }


        // Distinguish between same-tag siblings
        const parent = current.parentElement;

        if (parent) {

            const siblings = Array.from(
                parent.children
            ).filter(child =>
                child.tagName === current.tagName
            );

            if (siblings.length > 1) {

                selector += `:nth-of-type(${
                    siblings.indexOf(current) + 1
                })`;

            }

        }


        path.unshift(selector);


        // Stop at the Shadow DOM boundary
        if (!parent) {
            break;
        }

        current = parent;

    }


    return path.join(" > ");

}