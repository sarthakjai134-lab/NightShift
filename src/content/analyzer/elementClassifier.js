export function classifyElement(element) {
    const tag = element.tagName.toLowerCase();
    const role = element.getAttribute("role");

    const className =
        typeof element.className === "string"
            ? element.className.toLowerCase()
            : "";

    if (["img", "video", "canvas", "picture", "svg"].includes(tag)) {
        return "media";
    }

    if (["input", "textarea", "select"].includes(tag)) {
        return "form-input";
    }

    if (
        tag === "button" ||
        role === "button" ||
        element.hasAttribute("onclick")
    ) {
        return "button";
    }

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

    if (tag === "nav" || role === "navigation") {
        return "navigation";
    }

    if (tag === "a") {
        return "link";
    }

    if (element.isContentEditable) {
        return "editable";
    }

    if (["div", "section", "article", "main", "aside"].includes(tag)) {
        return "container";
    }

    return "other";
}
export function getElementSelector(element) {
    if (element.id) {
        return `#${CSS.escape(element.id)}`;
    }

    const path = [];

    while (element && element.nodeType === Node.ELEMENT_NODE) {
        let selector = element.tagName.toLowerCase();

        if (element.id) {
            selector += `#${CSS.escape(element.id)}`;
            path.unshift(selector);
            break;
        }

        const parent = element.parentElement;

        if (parent) {
            const siblings = Array.from(parent.children).filter(
                child => child.tagName === element.tagName
            );

            if (siblings.length > 1) {
                selector += `:nth-of-type(${siblings.indexOf(element) + 1})`;
            }
        }

        path.unshift(selector);
        element = parent;
    }

    return path.join(" > ");
}