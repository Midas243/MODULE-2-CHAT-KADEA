// =====================================================
// CONFIG.JS — Configuration et helpers partagés
// À charger EN PREMIER, avant tout autre script (app2.js,
// app3.js, registre.js, ou les scripts inline des pages
// connexion.html / recuperation.html).
// =====================================================

// --- CONFIGURATION GLOBALE ---
const API_BASE_URL = "https://kadea-chat-api.onrender.com";
const WORKSPACE_KEY = "wksp_bb5ea72bf344dc70f7a78568029ba8d2";

// --- AUTHENTIFICATION ---

// Récupère le token stocké après connexion
function getToken() {
    return localStorage.getItem('chat_token');
}

// Décode le payload d'un JWT pour en extraire l'id utilisateur et l'email
function getUserIdFromToken(token) {
    if (!token) return null;
    try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(window.atob(base64).split('').map(c =>
            '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
        ).join(''));
        const data = JSON.parse(jsonPayload);
        return {
            userId: data.userId || data.id || data.sub || data._id,
            email: data.email
        };
    } catch (e) {
        console.error("Erreur décodage token:", e);
        return null;
    }
}

// Redirige vers connexion.html si aucun token n'est présent.
function requireAuth() {
    if (!getToken()) {
        window.location.replace("connexion.html");
        return null;
    }
    return getUserIdFromToken(getToken());
}

// --- HELPERS DE PARSING API ---

// Extrait un tableau de n'importe quelle forme de réponse API
function extractArray(result) {
    if (Array.isArray(result)) return result;
    if (!result) return [];

    if (result.data && Array.isArray(result.data)) return result.data;
    if (result.data?.users && Array.isArray(result.data.users)) return result.data.users;
    if (result.data?.items && Array.isArray(result.data.items)) return result.data.items;
    if (result.data?.messages && Array.isArray(result.data.messages)) return result.data.messages;
    if (result.messages && Array.isArray(result.messages)) return result.messages;
    if (result.conversation?.messages && Array.isArray(result.conversation.messages)) return result.conversation.messages;
    if (result.data?.conversation?.messages && Array.isArray(result.data.conversation.messages)) return result.data.conversation.messages;

    for (let key in result) {
        if (Array.isArray(result[key])) return result[key];
    }

    if (result.data && typeof result.data === 'object' && !Array.isArray(result.data)) return [result.data];
    if (result.message && typeof result.message === 'object') return [result.message];
    if (result.content && typeof result.content === 'string') return [result];
    return [];
}

// Extrait un objet unique d'une réponse API
function extractObject(result) {
    return result?.data || result;
}

// --- HELPERS UI ---

function getDisplayName(user) {
    if (!user) return "Utilisateur inconnu";
    return (user.firstName || user.lastName)
        ? `${user.firstName || ''} ${user.lastName || ''}`.trim()
        : (user.name || user.username || user.email?.split('@')[0] || "Utilisateur");
}

function getAvatarUrl(user) {
    const url = user?.avatar || user?.avatarUrl || user?.photo || user?.picture;
    if (url && url !== 'undefined' && url !== 'null') return url;
    return `https://ui-avatars.com/api/?name=${encodeURIComponent(getDisplayName(user))}&background=random`;
}

// Échappe le HTML pour éviter toute injection
function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function setButtonLoading(btn, isLoading, loadingText, defaultHtml) {
    if (!btn) return;
    if (isLoading) {
        btn.dataset.originalHtml = btn.dataset.originalHtml || defaultHtml || btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${loadingText || 'Chargement...'}`;
    } else {
        btn.disabled = false;
        btn.innerHTML = btn.dataset.originalHtml || defaultHtml || btn.innerHTML;
    }
}

function showFormError(el, message) {
    if (!el) return;
    el.textContent = message;
    el.style.display = message ? 'block' : 'none';
}

// --- THEME CLAIR / SOMBRE ---
function setupTheme() {
    const toggleBtn = document.getElementById('theme-toggle');
    const apply = (t) => {
        document.documentElement.classList.toggle('dark', t === 'dark');
        const icon = document.getElementById('theme-icon');
        if (icon) icon.className = t === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
    };
    apply(localStorage.theme || 'light');
    if (toggleBtn) {
        toggleBtn.onclick = () => {
            localStorage.theme = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
            apply(localStorage.theme);
        };
    }
}

// --- NAVIGATION GLOBALE ---

window.logout = () => {
    localStorage.removeItem('chat_token');
    window.location.replace("connexion.html");
};

window.backToList = () => {
    document.getElementById('chat-window')?.classList.add('hidden');
    document.getElementById('sidebar')?.classList.remove('hidden');
};

document.addEventListener('DOMContentLoaded', setupTheme);