// -----------------------------------------
// Global Shared Logic / API / TTS
// -----------------------------------------

// Replace with a valid key for production.
const GEMINI_API_KEY = "YOUR_GEMINI_API_KEY_HERE";

// Automatically initialize Lucide icons
document.addEventListener('DOMContentLoaded', () => {
    if (window.lucide) {
        window.lucide.createIcons();
    }
});

function setupIcons() {
    setTimeout(() => { if (window.lucide) window.lucide.createIcons(); }, 10);
}

// -----------------------------------------
// Helper: TTS Service
// -----------------------------------------
const ttsService = {
    synth: window.speechSynthesis,
    isUnlocked: false,
    audio: new Audio(),

    unlockAudio() {
        if (this.isUnlocked) return;
        const silent = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAA==";
        this.audio.src = silent;
        this.audio.play().then(() => {
            this.audio.pause();
            this.isUnlocked = true;
        }).catch(e => console.error("Audio Unlock Failed:", e));
    },

    speak(text, lang) {
        if (!text) return;
        this.unlockAudio();
        this.synth.cancel();

        const utterance = new SpeechSynthesisUtterance(text);

        const langMap = {
            'en': 'en-IN',
            'hi': 'hi-IN',
            'te': 'te-IN',
            'mr': 'mr-IN',
            'bn': 'bn-IN',
            'gu': 'gu-IN',
            'kn': 'kn-IN',
            'ml': 'ml-IN',
            'pa': 'pa-IN',
            'ta': 'ta-IN'
        };

        utterance.lang = langMap[lang] || 'en-US';

        // Find best voice
        const voices = this.synth.getVoices();
        const preferredVoice = voices.find(v => v.lang.startsWith(utterance.lang.split('-')[0]));
        if (preferredVoice) {
            utterance.voice = preferredVoice;
        }

        this.synth.speak(utterance);
    },

    stop() {
        this.synth.cancel();
    }
};

// Ensure voices are loaded
if (speechSynthesis.onvoiceschanged !== undefined) {
    speechSynthesis.onvoiceschanged = () => { };
}

// -----------------------------------------
// Layout Helpers
// -----------------------------------------
function injectHeader(showBack = false) {
    const t = window.i18n.t.bind(window.i18n);
    const headerContainer = document.getElementById('app-header-container');
    if (!headerContainer) return;

    headerContainer.innerHTML = `
      <div class="app-header">
        ${showBack ? '<button class="back-btn" onclick="window.history.back()"><i data-lucide="chevron-left"></i></button>' : '<div style="width:44px;"></div>'}
        <div class="header-logo">RuralX</div>
      </div>
    `;
    setupIcons();
}

function injectNavbar(activePath) {
    const t = window.i18n.t.bind(window.i18n);
    const navContainer = document.getElementById('app-navbar-container');
    if (!navContainer) return;

    navContainer.innerHTML = `
      <div class="bottom-nav">
        <a href="dashboard.html" class="nav-item ${activePath === 'dashboard' ? 'active' : ''}">
          <i data-lucide="home"></i><span>${t('navHome')}</span>
        </a>
        <a href="schemes.html" class="nav-item ${activePath === 'schemes' ? 'active' : ''}">
          <i data-lucide="layout-list"></i><span>${t('navSchemes')}</span>
        </a>
        <a href="emergency.html" class="nav-item ${activePath === 'emergency' ? 'active' : ''}">
          <i data-lucide="alert-triangle"></i><span>${t('navEmergency')}</span>
        </a>
      </div>
    `;
    setupIcons();
}

// -----------------------------------------
// Utilities
// -----------------------------------------
const getCropSuitability = (stateName) => {
    const suitabilityMap = {
        "Andhra Pradesh": { favorable: ["Rice", "Tobacco", "Cotton", "Chilli"], unfavorable: ["Apple", "Wheat"] },
        "Telangana": { favorable: ["Cotton", "Rice", "Maize"], unfavorable: ["Wheat", "Apple"] },
        "Karnataka": { favorable: ["Coffee", "Ragi", "Sunflowers"], unfavorable: ["Jute", "Mustard"] },
        "Maharashtra": { favorable: ["Sugarcane", "Cotton", "Soybean"], unfavorable: ["Jute", "Tea"] },
        "Uttar Pradesh": { favorable: ["Wheat", "Sugarcane", "Potato"], unfavorable: ["Coconut", "Coffee"] },
        "Punjab": { favorable: ["Wheat", "Rice", "Cotton"], unfavorable: ["Coffee", "Rubber"] },
        "Gujarat": { favorable: ["Cotton", "Groundnut", "Tobacco"], unfavorable: ["Apple", "Tea"] },
        "Tamil Nadu": { favorable: ["Rice", "Sugarcane", "Bananas"], unfavorable: ["Wheat", "Apple"] }
    };

    const defaultCrops = { favorable: ["Rice", "Vegetables"], unfavorable: ["Exotic Fruits"] };
    const stateKey = Object.keys(suitabilityMap).find(key => stateName.toLowerCase().includes(key.toLowerCase()));
    return stateKey ? suitabilityMap[stateKey] : defaultCrops;
};

// -----------------------------------------
// API Integration (Gemini)
// -----------------------------------------
async function getGeminiInsights(issueText) {
    if (GEMINI_API_KEY === "YOUR_GEMINI_API_KEY_HERE") {
        // Mock response if no token
        return {
            disease: "Leaf Blight",
            confidence: "94%",
            severity: "High",
            reason: "High humidity combined with low soil nitrogen levels.",
            pesticides: ["Fungicide X by AgroTech", "Mancozeb 75% WP"],
            contacts: ["AgroTech Cure: +91 9876543211", "Kisan Care: 1800-123-4567"],
            precautions: ["Ensure proper plant spacing", "Avoid overhead irrigation", "Test soil nitrogen regularly"]
        };
    }

    try {
        const langName = window.i18n.language;
        const prompt = `You are RuralX, an expert AI agriculture assistant. A farmer has submitted this input for crop health check: "${issueText}". Respond in the language code: ${langName}. Provide a strict JSON structure containing: disease (string), confidence (string, e.g. "90%"), severity (string, Low/Medium/High), reason (string), pesticides (array of strings), contacts (array of strings), precautions (array of strings). Do not use markdown wraps in output, just return raw JSON string.`;

        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }]
            })
        });

        const data = await response.json();
        const textResponse = data.candidates[0].content.parts[0].text;

        let cleaned = textResponse.replace(/```json/g, '').replace(/```/g, '').trim();
        return JSON.parse(cleaned);

    } catch (e) {
        console.error("Gemini API Error", e);
        return {
            disease: "Cannot connect to server",
            confidence: "-",
            severity: "Unknown",
            reason: "Please check internet connection or API Key.",
            pesticides: [],
            contacts: [],
            precautions: []
        };
    }
}
