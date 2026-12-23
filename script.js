const input = document.getElementById("userInput");
const sendBtn = document.getElementById("sendBtn");
const voiceBtn = document.getElementById("voiceBtn");
const chat = document.getElementById("chat");
const orb = document.querySelector(".orb");
const soundToggleBtn = document.getElementById("soundToggleBtn");

const authOverlay = document.getElementById("authOverlay");
const authForm = document.getElementById("authForm");
const authEmail = document.getElementById("authEmail");
const authPassword = document.getElementById("authPassword");
const authTitle = document.getElementById("authTitle");
const authDescription = document.getElementById("authDescription");
const authMessage = document.getElementById("authMessage");
const authSubmitBtn = document.getElementById("authSubmitBtn");
const switchAuthBtn = document.getElementById("switchAuthBtn");
const closeAuthBtn = document.getElementById("closeAuthBtn");
const accountBtn = document.getElementById("accountBtn");
const newChatBtn = document.getElementById("newChatBtn");
const conversationList = document.getElementById("conversationList");
const menuBtn = document.getElementById("menuBtn");
const sidebar = document.getElementById("sidebar");

let soundEnabled = true;
let sending = false;
let supabaseClient = null;
let currentSession = null;
let activeConversationId = null;
let isSignUp = false;


// Initialisation de Supabase
async function initializeARIA() {
    try {
        const response = await fetch("/config");

        if (!response.ok) {
            throw new Error("Configuration indisponible");
        }

        const config = await response.json();

        if (!config.supabaseUrl || !config.supabaseKey) {
            throw new Error("Configuration Supabase manquante");
        }

        supabaseClient = window.supabase.createClient(
            config.supabaseUrl,
            config.supabaseKey
        );

        const { data, error } = await supabaseClient.auth.getSession();

        if (error) throw error;

        currentSession = data.session;

        updateAccountInterface();

        if (currentSession) {
            await loadConversations();
        } else {
            showWelcomeMessage();
        }

        supabaseClient.auth.onAuthStateChange((event, session) => {
            currentSession = session;
            updateAccountInterface();

            setTimeout(async () => {
                if (session) {
                    await loadConversations();
                } else {
                    activeConversationId = null;
                    conversationList.innerHTML = "";
                    showWelcomeMessage();
                }
            }, 0);
        });

    } catch (error) {
        console.error("Initialisation ARIA :", error);
        addMessage(
            "ARIA",
            "Je n'arrive pas à initialiser la connexion à Supabase. Vérifie la configuration du serveur.",
            "aria"
        );
    }
}


// Affichage du compte
function updateAccountInterface() {
    if (currentSession) {
        accountBtn.textContent = "Se déconnecter";
        newChatBtn.disabled = false;
        input.disabled = false;
        sendBtn.disabled = false;
        voiceBtn.disabled = false;
    } else {
        accountBtn.textContent = "Se connecter";
        newChatBtn.disabled = true;
        input.disabled = true;
        sendBtn.disabled = true;
        voiceBtn.disabled = true;
    }
}


// Fenêtre de connexion
function openAuth() {
    authOverlay.hidden = false;
    authMessage.textContent = "";
    authEmail.value = "";
    authPassword.value = "";
}

function closeAuth() {
    authOverlay.hidden = true;
}

function updateAuthMode() {
    authMessage.textContent = "";

    if (isSignUp) {
        authTitle.textContent = "Créer un compte ARIA";
        authDescription.textContent = "Crée ton compte pour retrouver tes discussions.";
        authSubmitBtn.textContent = "Créer mon compte";
        switchAuthBtn.textContent = "J'ai déjà un compte";
        authPassword.autocomplete = "new-password";
    } else {
        authTitle.textContent = "Connexion à ARIA";
        authDescription.textContent = "Retrouve tes conversations personnelles.";
        authSubmitBtn.textContent = "Se connecter";
        switchAuthBtn.textContent = "Créer un compte";
        authPassword.autocomplete = "current-password";
    }
}

switchAuthBtn.addEventListener("click", () => {
    isSignUp = !isSignUp;
    updateAuthMode();
});

closeAuthBtn.addEventListener("click", closeAuth);

accountBtn.addEventListener("click", async () => {
    if (currentSession) {
        const { error } = await supabaseClient.auth.signOut();

        if (error) {
            alert("Impossible de se déconnecter.");
        }
    } else {
        isSignUp = false;
        updateAuthMode();
        openAuth();
    }
});

authForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!supabaseClient) return;

    authSubmitBtn.disabled = true;
    authMessage.textContent = "Chargement...";

    const email = authEmail.value.trim();
    const password = authPassword.value;

    try {
        if (isSignUp) {
            const { data, error } = await supabaseClient.auth.signUp({
                email,
                password
            });

            if (error) throw error;

            if (!data.session) {
                authMessage.textContent =
                    "Compte créé ! Vérifie ta boîte mail pour confirmer ton adresse.";
            } else {
                authMessage.textContent = "Compte créé avec succès !";
                closeAuth();
            }

        } else {
            const { error } = await supabaseClient.auth.signInWithPassword({
                email,
                password
            });

            if (error) throw error;

            closeAuth();
        }

    } catch (error) {
        authMessage.textContent = error.message || "Une erreur est survenue.";
    } finally {
        authSubmitBtn.disabled = false;
    }
});


// Affichage des messages
function addMessage(author, text, type) {
    const message = document.createElement("div");
    message.className = "message " + type;

    const name = document.createElement("strong");
    name.textContent = author;

    const content = document.createElement("p");
    content.textContent = text;

    message.appendChild(name);
    message.appendChild(content);
    chat.appendChild(message);

    chat.scrollTop = chat.scrollHeight;
}

function showWelcomeMessage() {
    chat.innerHTML = "";

    addMessage(
        "ARIA",
        "Bonjour ! Connecte-toi pour créer et retrouver tes conversations.",
        "aria"
    );
}

function clearChat() {
    chat.innerHTML = "";
}


// Charger les conversations
async function loadConversations() {
    if (!currentSession || !supabaseClient) return;

    const { data, error } = await supabaseClient
        .from("conversations")
        .select("id, title, updated_at")
        .order("updated_at", { ascending: false });

    if (error) {
        console.error("Chargement des conversations :", error);
        addMessage("ARIA", "Impossible de charger tes conversations.", "aria");
        return;
    }

    conversationList.innerHTML = "";

    data.forEach((conversation) => {
        const button = document.createElement("button");

        button.className = "conversation-item";
        button.textContent = conversation.title;
        button.classList.toggle(
            "active",
            conversation.id === activeConversationId
        );

        button.addEventListener("click", () => {
            openConversation(conversation.id);
        });

        conversationList.appendChild(button);
    });
}


// Créer une conversation
async function createConversation() {
    if (!currentSession) {
        openAuth();
        return;
    }

    const { data, error } = await supabaseClient
        .from("conversations")
        .insert({
            user_id: currentSession.user.id,
            title: "Nouvelle conversation"
        })
        .select()
        .single();

    if (error) {
        console.error("Création conversation :", error);
        addMessage("ARIA", "Impossible de créer une conversation.", "aria");
        return;
    }

    activeConversationId = data.id;

    clearChat();
    addMessage("ARIA", "Bonjour ! Que veux-tu faire aujourd'hui ?", "aria");

    await loadConversations();

    sidebar.classList.remove("open");
    input.focus();
}

newChatBtn.addEventListener("click", createConversation);


// Ouvrir une conversation existante
async function openConversation(id) {
    if (!currentSession) return;

    activeConversationId = id;
    clearChat();

    const { data, error } = await supabaseClient
        .from("messages")
        .select("role, content")
        .eq("conversation_id", id)
        .order("created_at", { ascending: true });

    if (error) {
        console.error("Chargement des messages :", error);
        addMessage("ARIA", "Impossible de charger cette conversation.", "aria");
        return;
    }

    if (data.length === 0) {
        addMessage("ARIA", "Bonjour ! Que veux-tu faire aujourd'hui ?", "aria");
    }

    data.forEach((message) => {
        if (message.role === "user") {
            addMessage("TOI", message.content, "user");
        } else {
            addMessage("ARIA", message.content, "aria");
        }
    });

    await loadConversations();
    sidebar.classList.remove("open");
}


// Envoyer un message
async function sendMessage() {
    if (!input || sending || !currentSession) return;

    const text = input.value.trim();

    if (!text) return;

    if (!activeConversationId) {
        await createConversation();

        if (!activeConversationId) return;
    }

    addMessage("TOI", text, "user");
    input.value = "";

    sending = true;
    sendBtn.disabled = true;

    try {
        const { data } = await supabaseClient.auth.getSession();

        if (!data.session) {
            throw new Error("Ta session a expiré. Reconnecte-toi.");
        }

        const response = await fetch("/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": "Bearer " + data.session.access_token
            },
            body: JSON.stringify({
                message: text,
                conversation_id: activeConversationId
            })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Erreur du serveur");
        }

        addMessage("ARIA", result.response, "aria");

        setOrbState("speaking");
        speak(result.response);

        // Mettre à jour le titre de la conversation
        const { data: conversation } = await supabaseClient
            .from("conversations")
            .select("title")
            .eq("id", activeConversationId)
            .single();

        if (conversation && conversation.title === "Nouvelle conversation") {
            await supabaseClient
                .from("conversations")
                .update({
                    title: text.slice(0, 45),
                    updated_at: new Date().toISOString()
                })
                .eq("id", activeConversationId);
        } else {
            await supabaseClient
                .from("conversations")
                .update({
                    updated_at: new Date().toISOString()
                })
                .eq("id", activeConversationId);
        }

        await loadConversations();

    } catch (error) {
        console.error("Erreur ARIA :", error);

        addMessage(
            "ARIA",
            "Je n'arrive pas à traiter ton message. " + error.message,
            "aria"
        );

        setOrbState("idle");

    } finally {
        sending = false;
        sendBtn.disabled = !currentSession;
    }
}

sendBtn.addEventListener("click", sendMessage);

input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        sendMessage();
    }
});


// Animation de la sphère
function setOrbState(state) {
    if (!orb) return;

    orb.classList.remove("listening", "speaking");

    if (state === "listening") {
        orb.classList.add("listening");
    }

    if (state === "speaking") {
        orb.classList.add("speaking");
    }
}


// Son activé / désactivé
soundToggleBtn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;

    soundToggleBtn.textContent = soundEnabled
        ? "🔊 Son activé"
        : "🔇 Son désactivé";

    if (!soundEnabled && "speechSynthesis" in window) {
        speechSynthesis.cancel();
        setOrbState("idle");
    }
});


// Lecture vocale
function speak(text) {
    if (!soundEnabled || !("speechSynthesis" in window)) {
        setOrbState("idle");
        return;
    }

    speechSynthesis.cancel();

    const voice = new SpeechSynthesisUtterance(text);

    voice.lang = "fr-FR";
    voice.rate = 1;
    voice.pitch = 1;

    voice.onend = () => setOrbState("idle");
    voice.onerror = () => setOrbState("idle");

    speechSynthesis.speak(voice);
}


// Reconnaissance vocale
voiceBtn.addEventListener("click", () => {
    const Recognition =
        window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    if (!Recognition) {
        addMessage(
            "ARIA",
            "La reconnaissance vocale n'est pas disponible dans ce navigateur.",
            "aria"
        );
        return;
    }

    const recognition = new Recognition();

    recognition.lang = "fr-FR";
    recognition.interimResults = false;

    setOrbState("listening");

    recognition.onresult = (event) => {
        input.value = event.results[0][0].transcript;
        sendMessage();
    };

    recognition.onerror = () => {
        addMessage("ARIA", "Je n'ai pas réussi à comprendre. Réessaie.", "aria");
        setOrbState("idle");
    };

    recognition.onend = () => {
        if (!speechSynthesis.speaking) {
            setOrbState("idle");
        }
    };

    try {
        recognition.start();
    } catch (error) {
        setOrbState("idle");
    }
});


// Menu sur téléphone
menuBtn.addEventListener("click", () => {
    sidebar.classList.toggle("open");
});


// Démarrage
updateAuthMode();
initializeARIA();
