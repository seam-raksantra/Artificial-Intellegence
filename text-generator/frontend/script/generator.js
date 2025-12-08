const IS_UPGRADED = sessionStorage.getItem('isUpgraded') === 'true';

let mediaRecorder;
let audioChunks = [];
let audioBlob = null;
let isRecording = false;

// --- Helper Functions (Existing) ---

function updatePromptWordCount() {
    const promptText = document.getElementById('prompt').value.trim();
    const wordCount = promptText ? promptText.split(/\s+/).length : 0;
    document.getElementById('promptWordCount').innerText = `${wordCount} Words`;
}

function updateOutputWordCount() {
    const resultText = document.getElementById('result').innerText.trim();
    if (resultText.startsWith("Your generated text will appear here") || resultText.startsWith("Please wait") || resultText.startsWith("Error:")) {
        document.getElementById('outputWordCount').innerText = `0 Words`;
        return;
    }
    const wordCount = resultText.split(/\s+/).filter(word => word.length > 0).length;
    document.getElementById('outputWordCount').innerText = `${wordCount} Words`;
}

function copyOutput() {
    const text = document.getElementById('result').innerText;
    if (!text || text.startsWith("Your generated text") || text.startsWith("Please wait") || text.startsWith("Error:")) {
        alert('Nothing to copy yet!');
        return;
    }
    navigator.clipboard.writeText(text).then(() => alert('Content copied!'));
}

function downloadOutput() {
    const text = document.getElementById('result').innerText;
    if (!text || text.startsWith("Your generated text") || text.startsWith("Please wait") || text.startsWith("Error:")) {
        alert('No generated content to download.');
        return;
    }
    const filename = "TextGen_Output_" + new Date().toISOString().slice(0, 10) + ".txt";
    const el = document.createElement('a');
    el.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(text);
    el.download = filename;
    document.body.appendChild(el);
    el.click();
    document.body.removeChild(el);
}

function getFormData(promptText) {
    const formData = new FormData();
    
    // 1. Add standard text inputs
    formData.append('prompt', promptText);
    formData.append('tone', document.getElementById('tone').value);
    formData.append('length', document.getElementById('length').value);
    formData.append('language', document.getElementById('language').value);

    // 2. Add category (NEW: required by backend for context)
    const activeCategory = document.querySelector('.category-btn.active');
    const category = activeCategory ? activeCategory.getAttribute('data-category') : 'blog'; // Default
    formData.append('category', category);


    // 3. Add image file (if selected)
    const imageInput = document.getElementById('imageUpload');
    if (imageInput && imageInput.files.length > 0) {
        formData.append('image_file', imageInput.files[0]);
    }

    // 4. Add audio file (if recorded)
    if (audioBlob) {
        const audioFile = new File([audioBlob], "voice_prompt.webm", { type: audioBlob.type || 'audio/webm' });
        formData.append('audio_file', audioFile);
    }

    return formData;
}

// --- NEW: Custom Toast Function for Messages ---
function displayCustomToast(message) {
    const toast = document.createElement('div');
    toast.textContent = message;
    toast.style.cssText = `
        position: fixed;
        bottom: 20px;
        left: 50%;
        transform: translateX(-50%) translateY(100px); /* Start off screen */
        background-color: #f72585; /* Primary Color */
        color: white;
        padding: 15px 30px;
        border-radius: 8px;
        box-shadow: 0 5px 15px rgba(0, 0, 0, 0.4);
        z-index: 1000;
        opacity: 0;
        transition: opacity 0.5s, transform 0.5s;
        font-size: 1rem;
        text-align: center;
        white-space: pre-wrap;
    `;
    document.body.appendChild(toast);

    // Animate in
    setTimeout(() => {
        toast.style.opacity = '1';
        toast.style.transform = 'translate(-50%, 0)';
    }, 10);

    // Animate out and remove after 5 seconds
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translate(-50%, 20px)';
        toast.addEventListener('transitionend', () => toast.remove());
    }, 10000);
}

// --- NEW: Category Selection Handler ---
function handleCategorySelection() {
    const categoryButtons = document.getElementById('categoryButtons');
    const promptArea = document.getElementById('prompt');

    if (!categoryButtons) return;

    categoryButtons.addEventListener('click', (e) => {
        const target = e.target;
        if (target.classList.contains('category-btn')) {
            // Remove 'active' from all buttons
            document.querySelectorAll('.category-btn').forEach(btn => btn.classList.remove('active'));
            // Add 'active' to the clicked button
            target.classList.add('active');

            // Update prompt placeholder based on category
            const category = target.getAttribute('data-category');
            let placeholderText = "E.g., Write a 500-word blog post about the benefits of remote work...";

            if (category === 'story') {
                placeholderText = "E.g., Write a short, exciting sci-fi story about a rogue AI protecting Earth.";
            } else if (category === 'business') {
                placeholderText = "E.g., Draft a professional email proposing a new marketing strategy.";
            } else if (category === 'poem') {
                placeholderText = "E.g., Compose a haiku about the first snowfall.";
            }

            promptArea.placeholder = placeholderText;
        }
    });

      // Ensure a default category is active on load
    if (document.querySelector('.category-btn') && !document.querySelector('.category-btn.active')) {
        document.querySelector('.category-btn').classList.add('active');
    }
}

// --- NEW: Feature Toggler based on Upgrade Status ---
function toggleAdvancedFeatures(isUpgraded) {
    const advancedPanel = document.getElementById('advancedInputPanel');
    const upgradeBtn = document.getElementById('upgradeBtn');
    const generateBtn = document.getElementById('generateBtn');

    if (!advancedPanel || !upgradeBtn || !generateBtn) return;
    
    if (isUpgraded) {
        advancedPanel.classList.remove('hidden');
        upgradeBtn.style.display = 'none'; // Hide upgrade button
        generateBtn.style.width = '100%'; // Make generate button full width

        // Enable advanced features
        document.getElementById('imageUpload').disabled = false;
        document.getElementById('startRecordingBtn').disabled = false;
    } else {
        advancedPanel.classList.add('hidden');
        upgradeBtn.style.display = 'inline-block';
        generateBtn.style.width = 'auto';
        
        // Disable advanced features for non-upgraded users
        document.getElementById('imageUpload').disabled = true;
        document.getElementById('startRecordingBtn').disabled = true;
    }
}


// --- MAIN GENERATOR LOGIC ---
document.addEventListener('DOMContentLoaded', function() {
    const btn = document.getElementById('generateBtn');
    const promptArea = document.getElementById('prompt');
    const resultArea = document.getElementById('result');
    const loadingIndicator = document.getElementById('loadingIndicator');
    const outputStatus = document.getElementById('outputStatus');
    const startRecordingBtn = document.getElementById('startRecordingBtn');

    // Modal References
    const modal = document.getElementById('upgradeModal');
    const upgradeBtn = document.getElementById('upgradeBtn');
    const closeBtn = document.querySelector('.close-btn');
    const openAdvancedBtn = document.getElementById('openAdvancedBtn');


    // --- 1. Initial Setup and Feature Toggles ---
    updatePromptWordCount();
    promptArea.addEventListener('input', updatePromptWordCount);
    document.getElementById('copyBtn').addEventListener('click', copyOutput);
    document.getElementById('downloadBtn').addEventListener('click', downloadOutput);
    
    handleCategorySelection();
    toggleAdvancedFeatures(IS_UPGRADED);

    // --- 2. Upgrade Modal Logic (UPDATED) ---
    if (upgradeBtn && modal && closeBtn && openAdvancedBtn) {
        upgradeBtn.addEventListener('click', () => {
            modal.style.display = 'block';
        });

        closeBtn.addEventListener('click', () => {
            modal.style.display = 'none';
        });

        window.addEventListener('click', (event) => {
            if (event.target === modal) {
                modal.style.display = 'none';
            }
        });
        
        // 💥 SIMULATED UNLOCK LOGIC WITH CUSTOM MESSAGE 💥
        openAdvancedBtn.addEventListener('click', () => {
            // 1. Save upgrade status
            sessionStorage.setItem('isUpgraded', 'true');
            
            // 2. Display the custom message
            const message = "Sombo luy mles ke oy scan scan man!";
            displayCustomToast(message);
            
            // 3. Close modal and reload page after a short delay to allow toast to appear
            setTimeout(() => {
                modal.style.display = 'none';
                window.location.reload(); 
            }, 3000); 
        });
    }


    // --- Voice Recording Logic (Existing) ---
    if (startRecordingBtn) {
        startRecordingBtn.addEventListener('click', async () => {
            if (!isRecording) {
                try {
                    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                    mediaRecorder = new MediaRecorder(stream);
                    audioChunks = [];
                    audioBlob = null; 

                    mediaRecorder.ondataavailable = event => {
                        audioChunks.push(event.data);
                    };

                    mediaRecorder.onstop = () => {
                        const mimeType = audioChunks[0] ? audioChunks[0].type : 'audio/webm';
                        audioBlob = new Blob(audioChunks, { type: mimeType });
                        stream.getTracks().forEach(track => track.stop());

                        startRecordingBtn.innerText = 'Voice Recorded! (Click to re-record)';
                        startRecordingBtn.classList.remove('recording');
                        outputStatus.innerText = "Audio Ready";
                        outputStatus.style.color = '#00cc99';
                    };

                    mediaRecorder.start();
                    isRecording = true;
                    startRecordingBtn.innerText = 'Stop Recording (3s Max)';
                    startRecordingBtn.classList.add('recording');
                    outputStatus.innerText = "Recording...";
                    outputStatus.style.color = '#ffcc00';

                    setTimeout(() => {
                        if (isRecording) {
                            mediaRecorder.stop();
                            isRecording = false;
                        }
                    }, 3000); 

                } catch (e) {
                    alert('Could not access microphone. Ensure permissions are granted.');
                    console.error('Mic access error:', e);
                    outputStatus.innerText = "Idle";
                    outputStatus.style.color = '#888';
                }
            } else {
                mediaRecorder.stop();
                isRecording = false;
            }
        });
    }


    // --- Generate Button Logic (Existing) ---
    btn.addEventListener('click', async () => {
        const prompt = promptArea.value.trim();
        const imageInput = document.getElementById('imageUpload');
        
        if (!prompt && (!imageInput || imageInput.files.length === 0) && !audioBlob) { 
            alert("Please enter a text prompt, upload an image, or record a voice note."); 
            return; 
        }

        // --- UI Loading State ---
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Generating...';
        resultArea.innerText = "Please wait, the AI is drafting your content...";
        outputStatus.innerText = "Generating...";
        outputStatus.style.color = '#ffcc00';
        loadingIndicator.style.display = 'block';

        try {
            const formData = getFormData(prompt);
            
            // Reset temporary media states after getting them in formData
            audioBlob = null; 
            if (startRecordingBtn) {
                startRecordingBtn.innerText = '<i class="fas fa-microphone"></i> Start Recording';
                startRecordingBtn.classList.remove('recording');
            }

            // NOTE: Replace with your actual API endpoint if different
            const res = await fetch('http://127.0.0.1:5000/generate', {
                method: 'POST',
                body: formData
            });

            if (!res.ok) {
                let errorMessage = `Server error: ${res.status} ${res.statusText || ''}`;
                try {
                    const errorBody = await res.json();
                    errorMessage = errorBody.message || errorMessage;
                } catch(e){
                    errorMessage = `Server error (${res.status}): Response was not valid JSON.`;
                }
                throw new Error(errorMessage);
            }

            const data = await res.json();
            resultArea.innerText = data.text || "[No text returned from the API.]";
            outputStatus.innerText = "Finished";
            outputStatus.style.color = '#00cc99';
        } catch(e) {
            resultArea.innerText = "Error: Failed to generate content. " + e.message;
            outputStatus.innerText = "Error";
            outputStatus.style.color = '#ff0000';
        } finally {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-magic"></i> Generate Content';
            loadingIndicator.style.display = 'none';
            updateOutputWordCount();
            
            // Clear image input field after submission
            const imageInput = document.getElementById('imageUpload');
            if (imageInput) imageInput.value = ''; 
        }
    });
});