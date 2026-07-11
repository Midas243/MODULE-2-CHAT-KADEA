let userData = null; // Stockage global des données utilisateur

        // Avatar par défaut en SVG local (aucune dépendance externe, ne peut pas échouer)
        const DEFAULT_AVATAR = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 150 150'%3E%3Crect width='150' height='150' fill='%23e2e8f0'/%3E%3Ccircle cx='75' cy='58' r='30' fill='%2394a3b8'/%3E%3Cellipse cx='75' cy='150' rx='55' ry='55' fill='%2394a3b8'/%3E%3C/svg%3E";

        // 1. CHARGER LES DONNÉES
        async function loadProfileData() {
            const token = getToken();

            if (!token) {
                showProfileError("Session expirée ou introuvable. Merci de te reconnecter.");
                return;
            }

            try {
                const response = await fetch(`${API_BASE_URL}/auth/me`, {
                    headers: { 
                        "Authorization": `Bearer ${token}`, 
                        "x-api-key": WORKSPACE_KEY 
                    }
                });

                if (response.status === 404) {
                    console.error(`Endpoint introuvable: ${API_BASE_URL}/auth/me (404)`);
                    showProfileError("Impossible de trouver le profil (404). Vérifie l'URL de l'API et la route côté serveur.");
                    return;
                }

                if (!response.ok) {
                    showProfileError(`Erreur serveur (${response.status}). Réessaie plus tard.`);
                    return;
                }

                let result;
                try {
                    result = await response.json();
                } catch (parseErr) {
                    showProfileError("Réponse du serveur illisible (pas du JSON valide).");
                    return;
                }

                console.log("[/auth/me] réponse brute reçue :", result);

                // On essaie plusieurs formats courants d'API pour retrouver l'objet utilisateur
                const user =
                    (result && result.email) ? result :
                    (result && result.data && result.data.email) ? result.data :
                    (result && result.data && result.data.user && result.data.user.email) ? result.data.user :
                    (result && result.user && result.user.email) ? result.user :
                    null;

                if ((result && result.success === false) || !user || !user.email) {
                    showProfileError((result && result.message) || "Données de profil invalides ou incomplètes.");
                    return;
                }

                userData = user;
                renderProfile(userData);
            } catch (e) {
                console.error("Erreur lors du chargement du profil", e);
                showProfileError("Impossible de communiquer avec le serveur.");
            }
        }

        function showProfileError(message) {
            document.getElementById('profile-name').innerText = "Erreur de chargement";
            document.getElementById('profile-email').innerText = message;
        }

        // 2. AFFICHER LES DONNÉES DANS LE HTML
        function renderProfile(user) {
            const firstName = user.firstName || "";
            const lastName = user.lastName || "";
            const email = user.email || "";

            document.getElementById('profile-name').innerText = `${firstName} ${lastName}`.trim() || "Utilisateur";
            document.getElementById('profile-email').innerText = email || "Email non disponible";
            document.getElementById('detail-username').innerText = email.includes('@') ? "@" + email.split('@')[0] : "---";
            
            const avatarImg = document.getElementById('profile-avatar');
            avatarImg.onerror = () => { avatarImg.onerror = null; avatarImg.src = DEFAULT_AVATAR; };
            if (user.avatarUrl) {
                avatarImg.src = user.avatarUrl;
            }

            if (user.createdAt) {
                const date = new Date(user.createdAt);
                if (!isNaN(date.getTime())) {
                    document.getElementById('profile-date').innerText = date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
                }
            }
        }

        // Helpers génériques pour boutons "loading"
        function setButtonLoading(btn, isLoading, loadingText, defaultHtml) {
            if (isLoading) {
                btn.dataset.originalHtml = defaultHtml;
                btn.disabled = true;
                btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${loadingText}`;
            } else {
                btn.disabled = false;
                btn.innerHTML = btn.dataset.originalHtml || defaultHtml;
            }
        }

        function showFormError(el, message) {
            el.textContent = message;
            el.style.display = message ? 'block' : 'none';
        }

        // 3. LOGIQUE DE LA MODALE "MODIFIER LE PROFIL"
        function openEditModal() {
            if (!userData) return;
            
            // Pré-remplir le formulaire
            document.getElementById('edit-firstname').value = userData.firstName;
            document.getElementById('edit-lastname').value = userData.lastName;
            document.getElementById('edit-avatar').value = userData.avatarUrl || "";
            showFormError(document.getElementById('edit-form-error'), '');

            const modal = document.getElementById('edit-modal');
            modal.classList.remove('hidden');
            requestAnimationFrame(() => modal.querySelector('.modal-content').classList.remove('scale-95'));
        }

        function closeEditModal() {
            const modal = document.getElementById('edit-modal');
            modal.querySelector('.modal-content').classList.add('scale-95');
            setTimeout(() => modal.classList.add('hidden'), 200);
        }

        // 4. SAUVEGARDER LES MODIFICATIONS DU PROFIL
        document.getElementById('edit-profile-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const token = getToken();
            const errorEl = document.getElementById('edit-form-error');
            const submitBtn = document.getElementById('edit-submit-btn');
            showFormError(errorEl, '');

            const firstName = document.getElementById('edit-firstname').value.trim();
            const lastName = document.getElementById('edit-lastname').value.trim();

            if (!firstName || !lastName) {
                showFormError(errorEl, "Le prénom et le nom sont obligatoires.");
                return;
            }

            const updatedInfo = {
                firstName,
                lastName,
                avatarUrl: document.getElementById('edit-avatar').value.trim()
            };

            setButtonLoading(submitBtn, true, "Enregistrement...", "Enregistrer");

            try {
                const response = await fetch(`${API_BASE_URL}/auth/me`, {
                    method: 'PUT', // Vérifie si ton API utilise PUT ou PATCH
                    headers: { 
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${token}`, 
                        "x-api-key": WORKSPACE_KEY 
                    },
                    body: JSON.stringify(updatedInfo)
                });

                const result = await response.json();

                if (response.ok && result.success) {
                    userData = result.data; // Mettre à jour les données locales
                    renderProfile(userData); // Rafraîchir l'affichage
                    closeEditModal(); // Fermer la fenêtre
                } else {
                    showFormError(errorEl, result.message || "Une erreur est survenue lors de la mise à jour.");
                }
            } catch (error) {
                console.error("Erreur de sauvegarde", error);
                showFormError(errorEl, "Impossible de communiquer avec le serveur. Réessaie plus tard.");
            } finally {
                setButtonLoading(submitBtn, false, "", "Enregistrer");
            }
        });

        // 5. LOGIQUE DE LA MODALE "CHANGER DE MOT DE PASSE" (flux en 2 étapes)
        function openPasswordModal() {
            if (!userData || !userData.email) return;

            // Réinitialiser l'état de la modale sur l'étape 1
            document.getElementById('password-step-1').classList.remove('hidden');
            document.getElementById('password-form').classList.add('hidden');
            document.getElementById('password-form').reset();
            document.getElementById('password-step-1-email').innerText = userData.email;
            document.getElementById('password-step-2-email').innerText = userData.email;
            showFormError(document.getElementById('password-step-1-error'), '');
            showFormError(document.getElementById('password-form-error'), '');

            const modal = document.getElementById('password-modal');
            modal.classList.remove('hidden');
            requestAnimationFrame(() => modal.querySelector('.modal-content').classList.remove('scale-95'));
        }

        function closePasswordModal() {
            const modal = document.getElementById('password-modal');
            modal.querySelector('.modal-content').classList.add('scale-95');
            setTimeout(() => modal.classList.add('hidden'), 200);
        }

        // ÉTAPE 1 : demander l'envoi du code de vérification
        async function sendResetCode(isResend = false) {
            const errorEl = document.getElementById(isResend ? 'password-form-error' : 'password-step-1-error');
            const btn = document.getElementById('send-code-btn');
            showFormError(errorEl, '');

            if (!isResend && btn) {
                setButtonLoading(btn, true, "Envoi...", "Envoyer le code");
            }

            try {
                const response = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
                    method: 'POST',
                    headers: {
                        "Content-Type": "application/json",
                        "x-api-key": WORKSPACE_KEY
                    },
                    body: JSON.stringify({ email: userData.email })
                });

                let result = {};
                try { result = await response.json(); } catch (_) {}

                if (!response.ok || result.success === false) {
                    showFormError(errorEl, result.message || `Impossible d'envoyer le code (${response.status}).`);
                    return;
                }

                // Passer à l'étape 2
                document.getElementById('password-step-1').classList.add('hidden');
                document.getElementById('password-form').classList.remove('hidden');
            } catch (error) {
                console.error("Erreur lors de l'envoi du code", error);
                showFormError(errorEl, "Impossible de communiquer avec le serveur. Réessaie plus tard.");
            } finally {
                if (!isResend && btn) {
                    setButtonLoading(btn, false, "", "Envoyer le code");
                }
            }
        }

        // ÉTAPE 2 : valider le code + définir le nouveau mot de passe
        document.getElementById('password-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const errorEl = document.getElementById('password-form-error');
            const submitBtn = document.getElementById('password-submit-btn');
            showFormError(errorEl, '');

            const code = document.getElementById('reset-code').value.trim();
            const newPassword = document.getElementById('new-password').value;
            const confirmPassword = document.getElementById('confirm-password').value;

            if (!/^\d{6}$/.test(code)) {
                showFormError(errorEl, "Le code doit contenir exactement 6 chiffres.");
                return;
            }
            if (newPassword.length < 8) {
                showFormError(errorEl, "Le nouveau mot de passe doit contenir au moins 8 caractères.");
                return;
            }
            if (newPassword !== confirmPassword) {
                showFormError(errorEl, "Les deux mots de passe ne correspondent pas.");
                return;
            }

            setButtonLoading(submitBtn, true, "Envoi...", "Confirmer");

            try {
                const response = await fetch(`${API_BASE_URL}/auth/reset-password`, {
                    method: 'POST',
                    headers: {
                        "Content-Type": "application/json",
                        "x-api-key": WORKSPACE_KEY
                    },
                    body: JSON.stringify({ code, newPassword })
                });

                let result = {};
                try { result = await response.json(); } catch (_) {}

                if (response.ok && result.success !== false) {
                    closePasswordModal();
                    alert("Mot de passe mis à jour avec succès !");
                } else {
                    showFormError(errorEl, result.message || `Code invalide ou expiré (${response.status}).`);
                }
            } catch (error) {
                console.error("Erreur lors du changement de mot de passe", error);
                showFormError(errorEl, "Impossible de communiquer avec le serveur. Réessaie plus tard.");
            } finally {
                setButtonLoading(submitBtn, false, "", "Confirmer");
            }
        });

        // Fermer les modales en cliquant sur l'arrière-plan
        document.getElementById('edit-modal').addEventListener('click', (e) => {
            if (e.target.id === 'edit-modal') closeEditModal();
        });
        document.getElementById('password-modal').addEventListener('click', (e) => {
            if (e.target.id === 'password-modal') closePasswordModal();
        });

        // Le thème (dark/light) est déjà géré par setupTheme() dans app2.js,
        // pas besoin de dupliquer la logique ici (ça causait un double-toggle au clic).

        // Initialisation
        loadProfileData();