// --- CONFIGURATION ---
// API_BASE_URL, WORKSPACE_KEY et les helpers (getToken, getUserIdFromToken,
// extractArray, extractObject, getDisplayName, getAvatarUrl, escapeHtml,
// setupTheme, logout, backToList) viennent désormais de config.js,
// qui doit être chargé AVANT ce fichier.

let activeConversationId = null;
let activeConversationUser = null;
let currentUser = null;
let allContacts = [];
let contactsById = new Map();
let allConversations = [];
let lastMessagesJSON = "";
let lastMessagesRaw = [];
let replyingToMessage = null;   // { id, authorName, text } — message auquel on répond
let currentView = "contacts";   // "contacts" | "conversations"

// --- INITIALISATION ---
// getToken, getUserIdFromToken, extractArray, extractObject, getDisplayName,
// getAvatarUrl et escapeHtml sont fournis par config.js.
async function init() {
    console.log("App Init...");
    const token = getToken();
    if (!token) {
        window.location.replace("connexion.html");
        return;
    }

    const tokenData = getUserIdFromToken(token);
    if (tokenData) {
        currentUser = { _id: tokenData.userId, email: tokenData.email };
    }

    setupTheme();

    if (document.getElementById('contacts-container')) {
        await fetchContacts();
        setupContactSearch();
        setupContactClickHandler();
        setupMessageActionsHandler();
        setupReplyPreviewHandler();
        setupProfileModalHandler();
        setupViewToggle();

        setInterval(() => {
            if (activeConversationId) fetchMessages(activeConversationId, false);
            if (currentView === "conversations") fetchConversations(false);
        }, 4000);
    }
}

// =====================================================
// 1. SYSTEME DE PROFILS UTILISATEURS
// =====================================================

async function fetchContacts() {
    const container = document.getElementById('contacts-container');
    try {
        const response = await fetch(`${API_BASE_URL}/users`, {
            headers: { "Authorization": `Bearer ${getToken()}`, "x-api-key": WORKSPACE_KEY }
        });
        if (!response.ok) throw new Error(`Erreur HTTP: ${response.status}`);

        const result = await response.json();
        const users = extractArray(result);

        allContacts = users.map(u => ({ ...u, _id: u._id || u.id }));
        const filteredContacts = allContacts.filter(u => u._id !== currentUser?._id);

        contactsById = new Map(allContacts.map(u => [u._id, u]));
        renderContacts(filteredContacts);
    } catch (e) {
        console.error("Erreur critique fetchContacts:", e);
        if (container) container.innerHTML = `<p class="text-center text-red-500 text-xs p-4">Erreur: ${e.message}</p>`;
    }
}

function renderContacts(list) {
    const container = document.getElementById('contacts-container');
    if (!container) return;

    if (list.length === 0) {
        container.innerHTML = `
            <div class="text-center p-6">
                <p class="text-gray-400 text-xs">Aucun autre utilisateur trouvé.</p>
            </div>`;
        return;
    }

    container.innerHTML = list.map(user => `
        <div data-contact-id="${user._id}"
             class="flex items-center gap-3 p-4 rounded-2xl cursor-pointer hover:bg-indigo-50 dark:hover:bg-gray-800 transition-all border border-transparent hover:border-indigo-100 dark:hover:border-gray-700 mb-2">
            <img data-profile-id="${user._id}"
                 src="${getAvatarUrl(user)}"
                 class="profile-trigger w-12 h-12 rounded-full object-cover border-2 border-white dark:border-gray-700 cursor-pointer">
            <div class="flex-1 start-chat-zone">
                <h4 class="text-sm font-bold dark:text-white text-gray-800">${escapeHtml(getDisplayName(user))}</h4>
                <p class="text-xs text-gray-400 truncate">Cliquez pour discuter · avatar pour le profil</p>
            </div>
        </div>`).join('');
}

// Ouvre la fiche profil d'un utilisateur (à partir du cache local ou d'un fetch frais)
async function openUserProfile(userId) {
    let user = contactsById.get(userId) || (userId === currentUser?._id ? currentUser : null);

    // Si on ne l'a pas en cache, on retente un fetch général (ex: profil hors liste de contacts)
    if (!user) {
        try {
            const response = await fetch(`${API_BASE_URL}/users`, {
                headers: { "Authorization": `Bearer ${getToken()}`, "x-api-key": WORKSPACE_KEY }
            });
            const result = await response.json();
            const users = extractArray(result).map(u => ({ ...u, _id: u._id || u.id }));
            user = users.find(u => u._id === userId);
        } catch (e) {
            console.error("Erreur récupération profil:", e);
        }
    }

    if (!user) {
        alert("Profil introuvable.");
        return;
    }
    renderProfileModal(user);
}

function renderProfileModal(user) {
    const modal = document.getElementById('profile-modal');
    const content = document.getElementById('profile-modal-content');
    if (!modal || !content) {
        console.warn("Ajoutez un élément #profile-modal / #profile-modal-content dans le HTML.");
        return;
    }

    content.innerHTML = `
        <div class="flex flex-col items-center text-center p-6">
            <img src="${getAvatarUrl(user)}" class="w-24 h-24 rounded-full object-cover border-4 border-white dark:border-gray-700 shadow mb-4">
            <h3 class="text-lg font-bold dark:text-white text-gray-800">${escapeHtml(getDisplayName(user))}</h3>
            <p class="text-xs text-gray-400 mb-4">${escapeHtml(user.email || "Email non renseigné")}</p>
            <div class="w-full text-left space-y-2 text-sm">
                <p><span class="font-semibold dark:text-gray-300">Statut : </span>${escapeHtml(user.status || "Non renseigné")}</p>
                <p><span class="font-semibold dark:text-gray-300">Bio : </span>${escapeHtml(user.bio || "Non renseignée")}</p>
            </div>
            ${user._id !== currentUser?._id ? `
            <button data-start-chat="${user._id}" class="mt-5 w-full bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold py-2 rounded-xl transition-all">
                Envoyer un message
            </button>` : ''}
        </div>`;

    modal.classList.remove('hidden');
}

function closeUserProfile() {
    document.getElementById('profile-modal')?.classList.add('hidden');
}

function setupProfileModalHandler() {
    // Clic sur un avatar (liste de contacts, liste de conversations, en-tête du chat) -> profil
    document.body.addEventListener('click', (e) => {
        const trigger = e.target.closest('.profile-trigger');
        if (trigger) {
            e.stopPropagation();
            openUserProfile(trigger.dataset.profileId);
        }
    });

    document.getElementById('profile-modal-close')?.addEventListener('click', closeUserProfile);
    document.getElementById('profile-modal')?.addEventListener('click', (e) => {
        if (e.target.id === 'profile-modal') closeUserProfile();
    });

    document.getElementById('profile-modal-content')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-start-chat]');
        if (btn) {
            closeUserProfile();
            startConversationWith(btn.dataset.startChat);
        }
    });
}

// =====================================================
// 2. SYSTEME DE CONVERSATIONS
// =====================================================

async function fetchConversations(render = true) {
    try {
        const res = await fetch(`${API_BASE_URL}/conversations`, {
            headers: { "Authorization": `Bearer ${getToken()}`, "x-api-key": WORKSPACE_KEY }
        });
        const result = await res.json();
        allConversations = extractArray(result);
        if (render) renderConversations(allConversations);
        return allConversations;
    } catch (e) {
        console.error("Erreur fetchConversations:", e);
        return [];
    }
}

function renderConversations(list) {
    const container = document.getElementById('conversations-container');
    if (!container) return;

    if (list.length === 0) {
        container.innerHTML = `<div class="text-center p-6"><p class="text-gray-400 text-xs">Aucune conversation pour le moment.</p></div>`;
        return;
    }

    container.innerHTML = list.map(conv => {
        const otherId = (conv.participantIds || []).find(id => id !== currentUser?._id);
        const otherUser = contactsById.get(otherId);
        const convId = conv._id || conv.id;
        return `
            <div data-conv-id="${convId}" data-other-id="${otherId || ''}"
                 class="flex items-center gap-3 p-4 rounded-2xl cursor-pointer hover:bg-indigo-50 dark:hover:bg-gray-800 transition-all border border-transparent hover:border-indigo-100 dark:hover:border-gray-700 mb-2 open-conv-zone">
                <img data-profile-id="${otherId || ''}"
                     src="${getAvatarUrl(otherUser)}"
                     class="profile-trigger w-12 h-12 rounded-full object-cover border-2 border-white dark:border-gray-700 cursor-pointer">
                <div class="flex-1">
                    <h4 class="text-sm font-bold dark:text-white text-gray-800">${escapeHtml(getDisplayName(otherUser) || conv.name || "Conversation")}</h4>
                    <p class="text-xs text-gray-400 truncate">${escapeHtml(conv.lastMessage?.content ? decodeMessageContent(conv.lastMessage.content).text : "Cliquez pour ouvrir")}</p>
                </div>
            </div>`;
    }).join('');

    container.addEventListener('click', (e) => {
        const zone = e.target.closest('.open-conv-zone');
        if (!zone || e.target.closest('.profile-trigger')) return;
        const otherId = zone.dataset.otherId;
        const user = contactsById.get(otherId) || { _id: otherId };
        openChat(zone.dataset.convId, user);
    }, { once: false });
}

function setupViewToggle() {
    const contactsBtn = document.getElementById('view-contacts-btn');
    const conversationsBtn = document.getElementById('view-conversations-btn');
    const contactsContainer = document.getElementById('contacts-container');
    const conversationsContainer = document.getElementById('conversations-container');

    if (!contactsBtn || !conversationsBtn) return; // toggle optionnel selon le HTML

    contactsBtn.addEventListener('click', () => {
        currentView = "contacts";
        contactsContainer?.classList.remove('hidden');
        conversationsContainer?.classList.add('hidden');
        contactsBtn.classList.add('font-bold');
        conversationsBtn.classList.remove('font-bold');
    });

    conversationsBtn.addEventListener('click', async () => {
        currentView = "conversations";
        contactsContainer?.classList.add('hidden');
        conversationsContainer?.classList.remove('hidden');
        conversationsBtn.classList.add('font-bold');
        contactsBtn.classList.remove('font-bold');
        await fetchConversations();
    });
}

// --- ENTAMER UNE CONVERSATION ---
async function startConversationWith(contactId) {
    const user = contactsById.get(contactId);
    if (!user) return;

    try {
        const res = await fetch(`${API_BASE_URL}/conversations`, {
            headers: { "Authorization": `Bearer ${getToken()}`, "x-api-key": WORKSPACE_KEY }
        });
        const result = await res.json();
        const convList = extractArray(result);

        let existing = convList.find(c =>
            c.type === "private" && c.participantIds?.includes(contactId)
        );

        if (existing) {
            openChat(existing._id || existing.id, user);
        } else {
            const createRes = await fetch(`${API_BASE_URL}/conversations`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${getToken()}`,
                    "x-api-key": WORKSPACE_KEY
                },
                body: JSON.stringify({
                    type: "private",
                    name: `Discussion avec ${getDisplayName(user)}`,
                    participantIds: [currentUser._id, contactId]
                })
            });
            const newConv = extractObject(await createRes.json());
            const newId = newConv._id || newConv.id;

            if (newId) openChat(newId, user);
            else alert("Erreur lors de la création de la discussion.");
        }
    } catch (e) {
        console.error("Erreur startConversation:", e);
    }
}

function openChat(convId, user) {
    activeConversationId = convId;
    activeConversationUser = user;
    lastMessagesJSON = "";
    replyingToMessage = null;
    hideReplyPreview();

    document.getElementById('chat-window').classList.remove('hidden');
    document.getElementById('input-area').classList.remove('hidden');
    document.getElementById('sidebar').classList.add('hidden', 'md:flex');

    document.getElementById('active-chat-name').innerText = getDisplayName(user);
    const avatarEl = document.getElementById('active-chat-avatar');
    if (avatarEl) {
        avatarEl.src = getAvatarUrl(user);
        avatarEl.classList.remove('hidden');
        avatarEl.classList.add('profile-trigger', 'cursor-pointer');
        avatarEl.dataset.profileId = user._id;
    }

    fetchMessages(convId, true);
}

// =====================================================
// 3. SYSTEME DE MESSAGES (écrire / répondre / supprimer)
// =====================================================

// On encode le message en JSON quand il répond à un autre message,
// pour que l'interlocuteur voie aussi la citation (le champ `content`
// de l'API reste une simple chaîne de caractères).
function encodeMessageContent(text, replyTo) {
    if (!replyTo) return text;
    return JSON.stringify({
        __reply: true,
        replyToId: replyTo.id,
        replyAuthor: replyTo.authorName,
        replyText: replyTo.text,
        text
    });
}

function decodeMessageContent(raw) {
    if (typeof raw !== "string") return { text: "", reply: null };
    if (raw.startsWith("{") && raw.includes("__reply")) {
        try {
            const parsed = JSON.parse(raw);
            if (parsed.__reply) {
                return {
                    text: parsed.text || "",
                    reply: { id: parsed.replyToId, author: parsed.replyAuthor, text: parsed.replyText }
                };
            }
        } catch (_) { /* pas un JSON de réponse valide, on retombe sur le texte brut */ }
    }
    return { text: raw, reply: null };
}

async function fetchMessages(convId, forceScroll = true) {
    const container = document.getElementById('messages-container');
    if (!container || !convId) return;

    try {
        const response = await fetch(`${API_BASE_URL}/conversations/${convId}/messages`, {
            headers: { "Authorization": `Bearer ${getToken()}`, "x-api-key": WORKSPACE_KEY }
        });
        const result = await response.json();
        const messages = extractArray(result);

        const currentJSON = JSON.stringify(messages);
        if (currentJSON === lastMessagesJSON) return;
        lastMessagesJSON = currentJSON;
        lastMessagesRaw = messages;

        const isAtBottom = container.scrollHeight - container.scrollTop <= container.clientHeight + 100;

        container.innerHTML = messages.length === 0
            ? `<div class="flex h-full items-center justify-center text-gray-400 italic text-xs">Aucun message.</div>`
            : messages.map(msg => {
                const senderId = msg.senderId || msg.sender;
                const isMe = senderId === currentUser?._id;
                const msgId = msg._id || msg.id;
                const { text, reply } = decodeMessageContent(msg.content);

                const replyBlock = reply ? `
                    <div class="mb-1 px-3 py-1.5 rounded-lg text-xs border-l-4 ${isMe ? 'border-indigo-300 bg-indigo-500/30 text-indigo-50' : 'border-indigo-400 bg-indigo-50 dark:bg-gray-700 text-gray-500 dark:text-gray-300'}">
                        <span class="font-semibold">${escapeHtml(reply.author || 'Message')}</span> : ${escapeHtml((reply.text || '').slice(0, 80))}
                    </div>` : '';

                return `
                    <div class="group flex ${isMe ? 'justify-end' : 'justify-start'} mb-4">
                        <div class="max-w-[80%] relative message-in">
                            <div class="p-3 px-4 rounded-2xl text-sm ${isMe ? 'bg-indigo-600 text-white rounded-tr-none' : 'bg-white dark:bg-gray-800 dark:text-white rounded-tl-none border border-gray-100 dark:border-gray-700 shadow-sm'}">
                                ${replyBlock}
                                ${escapeHtml(text)}
                            </div>
                            <div class="absolute ${isMe ? '-left-16' : '-right-16'} top-1/2 -translate-y-1/2 flex gap-1 opacity-0 group-hover:opacity-100 transition-all">
                                <button data-reply-id="${msgId}" class="reply-btn p-2 text-indigo-400 hover:text-indigo-600" title="Répondre">
                                    <i class="fa-solid fa-reply text-xs"></i>
                                </button>
                                ${isMe ? `<button data-id="${msgId}" class="delete-btn p-2 text-red-400 hover:text-red-600" title="Supprimer"><i class="fa-solid fa-trash-can text-xs"></i></button>` : ''}
                            </div>
                        </div>
                    </div>`;
            }).join('');

        if (forceScroll || isAtBottom) container.scrollTop = container.scrollHeight;
    } catch (e) { console.error("Erreur fetchMessages:", e); }
}

// --- ENVOYER ---
const chatForm = document.getElementById('chat-form');
chatForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('message-input');
    const content = input.value.trim();
    if (!content || !activeConversationId) return;

    const payloadContent = encodeMessageContent(content, replyingToMessage);
    input.value = "";
    const replySnapshot = replyingToMessage;
    replyingToMessage = null;
    hideReplyPreview();

    try {
        await fetch(`${API_BASE_URL}/conversations/${activeConversationId}/messages`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${getToken()}`, "x-api-key": WORKSPACE_KEY },
            body: JSON.stringify({ content: payloadContent })
        });
        lastMessagesJSON = ""; // force le re-rendu même si le polling n'a pas encore tourné
        fetchMessages(activeConversationId, true);
    } catch (e) {
        console.error("Erreur envoi", e);
        replyingToMessage = replySnapshot; // on restaure la réponse en cas d'échec
    }
});

// --- REPONDRE / SUPPRIMER ---
function setupMessageActionsHandler() {
    document.getElementById('messages-container')?.addEventListener('click', async (e) => {
        const deleteBtn = e.target.closest('.delete-btn');
        const replyBtn = e.target.closest('.reply-btn');

        if (deleteBtn) {
            if (!confirm("Supprimer ce message ?")) return;
            try {
                await fetch(`${API_BASE_URL}/messages/${deleteBtn.dataset.id}`, {
                    method: "DELETE",
                    headers: { "Authorization": `Bearer ${getToken()}`, "x-api-key": WORKSPACE_KEY }
                });
                lastMessagesJSON = "";
                fetchMessages(activeConversationId, false);
            } catch (err) { console.error("Erreur suppression", err); }
            return;
        }

        if (replyBtn) {
            const msg = lastMessagesRaw.find(m => (m._id || m.id) === replyBtn.dataset.replyId);
            if (!msg) return;
            const senderId = msg.senderId || msg.sender;
            const isMe = senderId === currentUser?._id;
            const authorName = isMe ? "Vous" : getDisplayName(activeConversationUser);
            const { text } = decodeMessageContent(msg.content);

            replyingToMessage = { id: replyBtn.dataset.replyId, authorName, text };
            showReplyPreview();
        }
    });
}

function showReplyPreview() {
    const bar = document.getElementById('reply-preview');
    const textEl = document.getElementById('reply-preview-text');
    if (!bar || !textEl || !replyingToMessage) {
        console.warn("Ajoutez un élément #reply-preview / #reply-preview-text dans le HTML.");
        return;
    }
    textEl.innerText = `${replyingToMessage.authorName} : ${replyingToMessage.text.slice(0, 100)}`;
    bar.classList.remove('hidden');
    document.getElementById('message-input')?.focus();
}

function hideReplyPreview() {
    document.getElementById('reply-preview')?.classList.add('hidden');
}

function setupReplyPreviewHandler() {
    document.getElementById('reply-preview-cancel')?.addEventListener('click', () => {
        replyingToMessage = null;
        hideReplyPreview();
    });
}

// --- RECHERCHE ET NAVIGATION ---
function setupContactClickHandler() {
    document.getElementById('contacts-container')?.addEventListener('click', (e) => {
        if (e.target.closest('.profile-trigger')) return; // géré par setupProfileModalHandler
        const item = e.target.closest('[data-contact-id]');
        if (item) startConversationWith(item.dataset.contactId);
    });
}

function setupContactSearch() {
    document.getElementById('contact-search')?.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase();
        const filtered = allContacts.filter(u => getDisplayName(u).toLowerCase().includes(query) && u._id !== currentUser?._id);
        renderContacts(filtered);
    });
}

// setupTheme, logout et backToList sont fournis par config.js.

init();