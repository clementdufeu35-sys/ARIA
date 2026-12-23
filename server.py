import os
import json
import urllib.request
import urllib.error

from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from openai import OpenAI

app = Flask(__name__)
CORS(app)

client = OpenAI()

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
SUPABASE_KEY = os.environ.get("SUPABASE_KEY", "")


@app.route("/<path:filename>")
def frontend_files(filename):
    if filename not in ["style.css", "script.js"]:
        return jsonify({"error": "Fichier introuvable"}), 404

    return send_from_directory(".", filename)


@app.route("/", methods=["GET"])
def home():
    return send_from_directory(".", "index.html")


@app.route("/config", methods=["GET"])
def config():
    return jsonify({
        "supabaseUrl": SUPABASE_URL,
        "supabaseKey": SUPABASE_KEY
    })


def get_authenticated_user():
    token = request.headers.get("Authorization", "")

    if not token.startswith("Bearer "):
        return None

    token = token[7:]

    if not SUPABASE_URL or not SUPABASE_KEY:
        return None

    req = urllib.request.Request(
        SUPABASE_URL + "/auth/v1/user",
        headers={
            "apikey": SUPABASE_KEY,
            "Authorization": "Bearer " + token
        }
    )

    try:
        with urllib.request.urlopen(req, timeout=15) as response:
            return json.loads(response.read().decode("utf-8"))
    except Exception:
        return None


@app.route("/chat", methods=["POST"])
def chat():
    user = get_authenticated_user()

    if not user:
        return jsonify({"error": "Connecte-toi pour utiliser ARIA."}), 401

    data = request.get_json(silent=True) or {}

    message = data.get("message", "").strip()
    conversation_id = data.get("conversation_id", "")

    if not message or not conversation_id:
        return jsonify({"error": "Message ou conversation manquant."}), 400

    token = request.headers.get("Authorization")[7:]

    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": "Bearer " + token,
        "Content-Type": "application/json",
        "Prefer": "return=minimal"
    }

    try:
        # Vérifier que la conversation appartient à l'utilisateur
        check_url = (
            SUPABASE_URL
            + "/rest/v1/conversations?id=eq."
            + conversation_id
            + "&select=id"
        )

        check_req = urllib.request.Request(
            check_url,
            headers=headers
        )

        with urllib.request.urlopen(check_req, timeout=15) as response:
            conversations = json.loads(response.read().decode("utf-8"))

        if not conversations:
            return jsonify({"error": "Conversation introuvable."}), 404

        # Enregistrer le message de l'utilisateur
        user_message = json.dumps({
            "conversation_id": conversation_id,
            "role": "user",
            "content": message
        }).encode("utf-8")

        save_user_req = urllib.request.Request(
            SUPABASE_URL + "/rest/v1/messages",
            data=user_message,
            headers=headers,
            method="POST"
        )

        with urllib.request.urlopen(save_user_req, timeout=15):
            pass

        # Demander une réponse à l'IA
        response = client.responses.create(
            model="gpt-6.2-sol",
            instructions=(
                "Tu es ARIA, une assistante IA utile et prudente. "
                "Tu réponds toujours en français, avec des mots simples."
            ),
            input=message
        )

        answer = response.output_text

        # Enregistrer la réponse d'ARIA
        assistant_message = json.dumps({
            "conversation_id": conversation_id,
            "role": "assistant",
            "content": answer
        }).encode("utf-8")

        save_assistant_req = urllib.request.Request(
            SUPABASE_URL + "/rest/v1/messages",
            data=assistant_message,
            headers=headers,
            method="POST"
        )

        with urllib.request.urlopen(save_assistant_req, timeout=15):
            pass

        return jsonify({"response": answer})

    except Exception:
        app.logger.exception("Erreur ARIA")
        return jsonify({
            "error": "Impossible de traiter le message."
        }), 500


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=False)
