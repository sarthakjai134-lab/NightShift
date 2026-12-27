# NightShift 🌙

### A Smarter Dark Mode for the Web

NightShift is a browser extension for Chrome and Brave that enhances the web browsing experience with intelligent dark mode support.

Powered by the **Dark Reader engine**, NightShift goes beyond simply applying dark themes. It includes a custom website compatibility analyzer, dynamic DOM monitoring, and a CSS correction engine to identify and address visual issues that may remain after dark mode is applied.

The goal is to make dark mode more adaptable, consistent, and reliable across different websites.

---

## 📥 Download & Installation

### Download NightShift

Get the latest release of NightShift:

[⬇️ Download NightShift v1.0.0](https://github.com/sarthakjai134-lab/NightShift/releases/download/v1.0.0/NightShift-v1.0.0.zip.zip)

Alternatively, visit the [GitHub Releases](https://github.com/sarthakjai134-lab/NightShift/releases) page to explore available versions.

### Installation

NightShift can be installed manually in Google Chrome or Brave.

1. Download the ZIP file from the link above.
2. Extract the downloaded ZIP file to a folder on your computer.
3. Open your browser's extensions page:
   - **Chrome:** `chrome://extensions/`
   - **Brave:** `brave://extensions/`
4. Enable **Developer mode**.
5. Click **Load unpacked**.
6. Select the extracted folder containing `manifest.json`.

That's it! NightShift is now installed.

**Tip:** Pin NightShift to your browser toolbar for quick access.

> **Note:** This is a manually installed unpacked extension. Developer mode must remain enabled for it to work. To update NightShift, download and extract the latest release, then load the updated folder or replace the existing installation.

## ✨ Features

### 🌑 Intelligent Dark Mode
- Uses the Dark Reader engine to transform website appearances.
- Supports customizable theme settings.
- Provides multiple theme presets.
- Allows users to enable or disable dark mode.

### 🔍 Website Compatibility Analyzer
- Analyzes website elements for potential dark-mode compatibility issues.
- Examines background and text colors.
- Classifies elements to help identify visual inconsistencies.
- Generates compatibility reports.

### ⚙️ Custom CSS Correction Engine
- Identifies issues that remain after Dark Reader processing.
- Applies additional CSS corrections where required.
- Tracks corrections applied by NightShift.
- Helps address visual inconsistencies left by the underlying dark mode engine.

### 🔄 Dynamic DOM Monitoring
- Observes changes in website content.
- Detects dynamically added or modified elements.
- Reanalyzes affected portions of the page.
- Updates corrections as website content changes.

### 📊 Compatibility Reports
- Compares the original website appearance with the dark-mode-transformed appearance.
- Tracks issues resolved by Dark Reader.
- Tracks additional corrections applied by NightShift.
- Reports remaining compatibility issues.

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React | Extension popup interface |
| Vite | Development and build tooling |
| JavaScript | Core extension functionality |
| Dark Reader | Dark-mode rendering engine |
| Chrome Extension APIs | Browser integration |
| CSS | Styling and visual corrections |
| MutationObserver | Dynamic DOM monitoring |

---

## 🏗️ Project Architecture

NightShift uses a modular architecture that separates the browser interface, dark-mode processing, website analysis, and CSS corrections.

### How It Works

1. **Initialization:** NightShift loads saved settings and captures the website's original styles.
2. **Dark Mode Application:** Dark Reader transforms the website according to the selected theme settings.
3. **Compatibility Analysis:** The analyzer examines website elements and identifies potential visual issues.
4. **Issue Comparison:** NightShift compares the original website with the Dark Reader-transformed version.
5. **CSS Corrections:** The correction engine addresses unresolved issues.
6. **Dynamic Monitoring:** DOM monitoring detects website changes and triggers further analysis and corrections.

### Architecture Overview

```text
                 ┌──────────────────────┐
                 │    React Popup       │
                 │  Theme & Settings    │
                 └──────────┬───────────┘
                            │
                            ▼
                 ┌──────────────────────┐
                 │    Content Script    │
                 │    content.js        │
                 └──────────┬───────────┘
                            │
              ┌─────────────┴─────────────┐
              ▼                           ▼
    ┌──────────────────┐       ┌──────────────────┐
    │   Dark Reader    │       │ Website Analyzer │
    │  Theme Rendering │       │ Compatibility    │
    └────────┬─────────┘       └────────┬─────────┘
             │                          │
             │                          ▼
             │                 ┌──────────────────┐
             │                 │  Issue Comparison│
             │                 └────────┬─────────┘
             │                          │
             └────────────┬─────────────┘
                          ▼
                 ┌──────────────────────┐
                 │  CSS Correction     │
                 │      Engine         │
                 └──────────┬───────────┘
                            │
                            ▼
                 ┌──────────────────────┐
                 │   Dynamic DOM        │
                 │     Monitoring      │
                 └──────────────────────┘
```

---

## 📁 Project Structure

```text
nightshift/
│
├── public/
│
├── src/
│   ├── assets/
│   │
│   ├── content/
│   │   ├── analyzer/
│   │   │   ├── colorAnalyzer.js
│   │   │   ├── compatibility.js
│   │   │   ├── domMonitor.js
│   │   │   └── elementClassifier.js
│   │   │
│   │   ├── corrections/
│   │   │   └── cssCorrectionEngine.js
│   │   │
│   │   ├── analyzer.js
│   │   └── content.js
│   │
│   ├── utils/
│   │   └── themes.js
│   │
│   ├── App.css
│   ├── App.jsx
│   ├── background.js
│   ├── index.css
│   └── main.jsx
│
├── dist/
├── index.html
├── .gitignore
├── eslint.config.js
├── package.json
└── README.md
```

---

## 🚀 Installation & Setup

### Prerequisites

- Node.js
- npm
- Google Chrome or Brave Browser

### 1. Clone the Repository

```bash
git clone https://github.com/sarthakjai134-lab/NightShift
```

### 2. Navigate to the Project

```bash
cd nightshift
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Build the Extension

```bash
npm run build
```

This generates the production-ready extension inside the `dist/` directory.

---

## 🌐 Loading NightShift in Your Browser

### Google Chrome

1. Open `chrome://extensions/`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select the `dist/` folder inside the NightShift project.
5. NightShift should now appear in your installed extensions.

### Brave Browser

1. Open `brave://extensions/`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select the project's `dist/` folder.
5. Pin NightShift to your toolbar for convenient access.

**Note:** After making changes to the source code, run `npm run build` and reload the extension from the browser's extensions page.

---

## 💻 Development

Start the Vite development server:

```bash
npm run dev
```

Build the production extension:

```bash
npm run build
```

Run ESLint:

```bash
npm run lint
```

Preview the production build:

```bash
npm run preview
```

---

## 🎯 Project Goals

NightShift aims to improve the reliability of browser dark mode through:

- More consistent dark-mode rendering.
- Identification of website-specific compatibility issues.
- Additional CSS corrections for unresolved visual problems.
- Better handling of dynamically changing websites.
- Compatibility analysis that provides insight into dark-mode performance.

---

## 🔮 Future Scope

Potential areas for further development include:

- More advanced website compatibility detection.
- Improved handling of complex website components.
- Enhanced support for shadow DOM and dynamically rendered content.
- More granular correction strategies.
- Expanded compatibility reporting and diagnostics.

---

## 🤝 Contributing

Contributions, suggestions, and bug reports are welcome.

If you find a compatibility issue or have an idea for improving NightShift, feel free to open an issue or submit a pull request.

---

## 📄 License

A license has not yet been specified for this project.
