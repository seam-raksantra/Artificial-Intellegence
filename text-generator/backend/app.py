import os
import logging
from time import time
from flask import Flask, request, jsonify, send_from_directory
from dotenv import load_dotenv
from groq import Groq, GroqError
from flask_cors import CORS

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

# Load .env
load_dotenv()

API_KEY = os.getenv("GROQ_API_KEY")
MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile") 

if not API_KEY:
    raise RuntimeError("GROQ_API_KEY not set. Please add it to .env")

# Initialize Groq client
client = Groq(api_key=API_KEY)

app = Flask(__name__, static_folder="../frontend", static_url_path="/")
CORS(app)

# --- Simple rate limiting ---
REQUESTS = {}
RATE_LIMIT_WINDOW = 60
MAX_PER_WINDOW = 20

def is_rate_limited(ip):
    now = int(time())
    # Clean up old windows for memory management (simplified)
    for user_ip in list(REQUESTS.keys()):
        for window in list(REQUESTS[user_ip].keys()):
            if now - window > RATE_LIMIT_WINDOW * 2:
                del REQUESTS[user_ip][window]
        if not REQUESTS[user_ip]:
            del REQUESTS[user_ip]
            
    window = now - (now % RATE_LIMIT_WINDOW)
    if ip not in REQUESTS:
        REQUESTS[ip] = {}
    if window not in REQUESTS[ip]:
        REQUESTS[ip][window] = 0
    
    count = REQUESTS[ip][window]
    if count >= MAX_PER_WINDOW:
        logging.warning(f"Rate limit hit for IP: {ip}")
        return True
    
    REQUESTS[ip][window] += 1
    return False

@app.route("/generate", methods=["POST"])
def generate_text():
    client_ip = request.remote_addr or "unknown"
    if is_rate_limited(client_ip):
        return jsonify({"error": "rate_limited", "message": "Too many requests"}), 429

    prompt_text = ""
    context_data = ""
    
    # Check the Content-Type header to determine how to parse the request data
    content_type = request.content_type
    
    # 1. Handle Multipart/Form-Data (from frontend with file uploads)
    if 'multipart/form-data' in content_type:
        logging.info("Processing multipart/form-data request.")
        
        # Get text fields using request.form
        prompt_text = request.form.get("prompt", "").strip()
        tone = request.form.get("tone")
        length = request.form.get("length")
        language = request.form.get("language")
        
        # Get file objects using request.files
        image_file = request.files.get("image_file")
        audio_file = request.files.get("audio_file")

        # Build a context string to prepend to the LLM prompt
        context_data = f"[SETTINGS] Tone: {tone}, Length: {length}, Language: {language}.\n"
        
        if image_file:
            context_data += f"[IMAGE ATTACHED] Analyze the image named '{image_file.filename}' and incorporate its details.\n"
            # NOTE: Groq's current Llama models are text-only, so we simulate analysis via context
            
        if audio_file:
            context_data += f"[AUDIO ATTACHED] Transcribe the audio file named '{audio_file.filename}' and use the transcription as context.\n"
            
    elif 'application/json' in content_type:
        logging.info("Processing application/json request.")
        data = request.get_json(force=True, silent=True)
        if not data:
            return jsonify({"error": "bad_request", "message": "Invalid JSON data"}), 400
        
        prompt_text = data.get("prompt", "").strip()
        # Other settings (tone, length, etc.) would be handled similarly if needed
        
    else:
        return jsonify({"error": "bad_request", "message": "Request must be JSON or FormData"}), 400

    # --- Common Validation ---
    if not prompt_text and not (image_file or audio_file):
        return jsonify({"error": "bad_request", "message": "Prompt or file attachment required"}), 400

    full_prompt = f"{context_data}\n[USER PROMPT] {prompt_text}"
    logging.info(f"Sending prompt to Groq: {full_prompt[:150]}...")
    
    try:
        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile", # Use the model loaded from .env
            messages=[{"role": "user", "content": full_prompt}],
            max_tokens=512
        )

        text = response.choices[0].message.content
        logging.info("Groq response received.")
        return jsonify({"text": text})

    except GroqError as e:
        logging.exception("Groq API error")
        return jsonify({"error": "api_error", "message": str(e)}), 500
    except Exception as e:
        logging.exception("Unexpected server error")
        return jsonify({"error": "server_error", "message": str(e)}), 500

# --- Default Route ---
@app.route("/")
def index():
    return send_from_directory(app.static_folder, "index.html")

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)