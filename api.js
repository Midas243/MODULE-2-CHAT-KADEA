const API_URL = "https://kadea-chat-api.onrender.com";
const WORKSPACE_ID = "wksp_9cab4ac763eaaac8a7adfab926f41f35";

class KadeaChatAPI {
  constructor(token) {
    this.baseUrl = API_URL;
    this.workspaceId = WORKSPACE_ID;
    this.token = token; // Votre token d'authentification (ex: "Bearer eyJhbG...")
  }

  // Helper pour centraliser les headers requis
  _getHeaders() {
    return {
      "Content-Type": "application/json",
      "x-api-key": this.workspaceId,
      "Authorization": this.token
    };
  }

  // Helper pour gérer les réponses
  async _handleResponse(response) {
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `Erreur HTTP: ${response.status}`);
    }
    if (response.status === 204) return null; // Pas de contenu (ex: DELETE)
    return response.json();
  }

  // ==========================================
  // ENDPOINTS: CONVERSATIONS
  // ==========================================

  // GET /conversations
  async getConversations() {
    const res = await fetch(`${this.baseUrl}/conversations`, {
      method: "GET",
      headers: this._getHeaders()
    });
    return this._handleResponse(res);
  }

  // POST /conversations
  async createConversation(type = "private", name = "Discussion", participantIds = []) {
    const res = await fetch(`${this.baseUrl}/conversations`, {
      method: "POST",
      headers: this._getHeaders(),
      body: JSON.stringify({ type, name, participantIds })
    });
    return this._handleResponse(res);
  }

  // GET /conversations/:id
  async getConversationById(conversationId) {
    const res = await fetch(`${this.baseUrl}/conversations/${conversationId}`, {
      method: "GET",
      headers: this._getHeaders()
    });
    return this._handleResponse(res);
  }

  // DELETE /conversations/:id
  async deleteConversation(conversationId) {
    const res = await fetch(`${this.baseUrl}/conversations/${conversationId}`, {
      method: "DELETE",
      headers: this._getHeaders()
    });
    return this._handleResponse(res);
  }

  // ==========================================
  // ENDPOINTS: MESSAGES
  // ==========================================

  // GET /conversations/:conversationId/messages
  async getMessages(conversationId) {
    const res = await fetch(`${this.baseUrl}/conversations/${conversationId}/messages`, {
      method: "GET",
      headers: this._getHeaders()
    });
    return this._handleResponse(res);
  }

  // POST /conversations/:conversationId/messages
  async sendMessage(conversationId, content) {
    const res = await fetch(`${this.baseUrl}/conversations/${conversationId}/messages`, {
      method: "POST",
      headers: this._getHeaders(),
      body: JSON.stringify({ content })
    });
    return this._handleResponse(res);
  }

  // PATCH /messages/:id
  async editMessage(messageId, newContent) {
    const res = await fetch(`${this.baseUrl}/messages/${messageId}`, {
      method: "PATCH",
      headers: this._getHeaders(),
      body: JSON.stringify({ content: newContent })
    });
    return this._handleResponse(res);
  }

  // DELETE /messages/:id
  async deleteMessage(messageId) {
    const res = await fetch(`${this.baseUrl}/messages/${messageId}`, {
      method: "DELETE",
      headers: this._getHeaders()
    });
    return this._handleResponse(res);
  }
}