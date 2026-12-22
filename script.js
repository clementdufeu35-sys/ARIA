
const input = document.getElementById("userInput");
const sendBtn = document.getElementById("sendBtn");
const voiceBtn = document.getElementById("voiceBtn");
const chat = document.getElementById("chat");
const orb = document.querySelector(".orb");
const soundToggleBtn = document.getElementById("soundToggleBtn");

let soundEnabled = true;

// Animation de la sphère ARIA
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

// Activer / désactiver le son
if (soundToggleBtn) {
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
}

// Ajouter un message dans la discussion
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

// Réponses temporaires
function getResponse(text) {
    const message = text.toLowerCase();

    if (message.includes("bonjour") || message.includes("salut")) {
        return "Bonjour ! Je suis ARIA. Comment puis-je t'aider ?";
    }

    if (message.includes("comment tu t'appelles")) {
        return "Je m'appelle ARIA, ton intelligence artificielle personnelle.";
    }

    if (message.includes("heure")) {
        return "Je pourrai bientôt te donner l'heure exacte !";
    }

    if (message.includes("qui es-tu")) {
        return "Je suis ARIA, ton assistante intelligente.";
    }

    if (message.includes("merci")) {
        return "Avec plaisir !";
    }

    return "J'ai bien reçu ton message.";
}

// Envoyer un message au serveur IA
async function sendMessage() {
    const text = input.value.trim();

    if (text === "") return;

    addMessage("TOI", text, "user");
    input.value = "";

    try {
        const result = await fetch("http://127.0.0.1:5000/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                message: text
            })
        });

        if (!result.ok) {
            throw new Error("Erreur du serveur");
        }

        const data = await result.json();
        const response = data.response;

        if (!response) {
            throw new Error("Réponse vide du serveur");
        }

        addMessage("ARIA", response, "aria");

        setOrbState("speaking");
        speak(response);

    } catch (error) {
        addMessage(
            "ARIA",
            "Je n'arrive pas à contacter mon serveur. Vérifie qu'il est démarré.",
            "aria"
        );

        setOrbState("idle");
    }
}

// Bouton envoyer
if (sendBtn) {
    sendBtn.addEventListener("click", sendMessage);
}

// Envoyer avec la touche Entrée
if (input) {
    input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
            sendMessage();
        }
    });
}

// Synthèse vocale
function speak(text) {
    if (!soundEnabled) {
        setOrbState("idle");
        return;
    }

    if (!("speechSynthesis" in window)) {
        setOrbState("idle");
        return;
    }

    speechSynthesis.cancel();

    const voice = new SpeechSynthesisUtterance(text);

    voice.lang = "fr-FR";
    voice.rate = 1;
    voice.pitch = 1;

    voice.onend = () => {
        setOrbState("idle");
    };

    voice.onerror = () => {
        setOrbState("idle");
    };

    speechSynthesis.speak(voice);
}

// Reconnaissance vocale
if (voiceBtn) {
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
            addMessage(
                "ARIA",
                "Je n'ai pas réussi à comprendre. Réessaie.",
                "aria"
            );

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
}
