document.addEventListener("DOMContentLoaded", () => {
    const generateBtn = document.getElementById("ai-generate-btn");
    const sendBtn = document.getElementById("ai-send");
    const aiInput = document.getElementById("ai-input");
    const chatBox = document.getElementById("ai-chat");
    const modalEl = document.getElementById("ai-modal");

    if (generateBtn) {
        generateBtn.addEventListener("click", () => {
            const modal = new bootstrap.Modal(modalEl);
            modal.show();

            if (chatBox.childElementCount === 0) {
                addMessage("assistant", "👋 Hi! I'm FlowForge AI. Describe your project idea, and I'll help you refine it step by step.");
            }
        });
    }

    if (sendBtn) {
        sendBtn.addEventListener("click", sendMessage);
    }

    if (aiInput) {
        aiInput.addEventListener("keypress", (e) => {
            if (e.key === "Enter") {
                sendMessage();
            }
        });
    }

    async function sendMessage() {
        const text = aiInput.value.trim();
        if (!text) return;

        const projectId = modalEl?.dataset?.projectId;
        if (!projectId) {
            addMessage("assistant", "Error: missing project context (projectId).");
            return;
        }

        addMessage("user", text);
        aiInput.value = "";

        // Show loading animation
        const loadingId = addLoadingMessage();

        const payload = { projectId: projectId, message: text };
        try {
            const tokenInput = document.querySelector('input[name="__RequestVerificationToken"]');
            const token = tokenInput ? tokenInput.value : null;
            const headers = Object.assign({ "Content-Type": "application/json" }, token ? { "RequestVerificationToken": token } : {});

            const res = await fetch("/AI/Refine", {
                method: "POST",
                credentials: 'same-origin',
                headers: headers,
                body: JSON.stringify(payload)
            });

            const bodyText = await res.text();
            let parsed = null;
            try { parsed = JSON.parse(bodyText); } catch (e) {
                throw new Error(`Failed!`);
            }

            if (!res.ok) {
                const errDetail = parsed?.error || parsed?.message || bodyText || 'No details';
                throw new Error(`Server error: ${res.status} - ${errDetail}`);
            }

            const data = parsed || JSON.parse(bodyText || '{}');

            // Remove loading animation
            removeLoadingMessage(loadingId);

            addMessage("assistant", data.reply || '');
            if (data.isComplete) {
                setTimeout(() => location.reload(), 2000);
            }
        } catch (error) {
            console.error("AI request failed:", error.message);

            // Remove loading animation on error
            removeLoadingMessage(loadingId);

            addMessage("assistant", "Error");
        }
    }

    function addMessage(role, content) {
        const msg = document.createElement("div");
        msg.className = role === "user"
            ? "align-self-end bg-info text-dark p-2 px-3 rounded-3"
            : "align-self-start bg-secondary text-white p-2 px-3 rounded-3";
        msg.style.maxWidth = "75%";
        msg.textContent = content;
        chatBox.appendChild(msg);
        scrollToBottom();
    }

    function addLoadingMessage() {
        if (!chatBox) return null;

        const loadingMsg = document.createElement("div");
        loadingMsg.className = "align-self-start bg-secondary text-white p-2 px-3 rounded-3 ai-loading-message";
        loadingMsg.style.maxWidth = "75%";
        loadingMsg.innerHTML = `
            <div class="d-flex align-items-center gap-2">
                <span>AI is thinking</span>
                <div class="typing-indicator">
                    <span></span>
                    <span></span>
                    <span></span>
                </div>
            </div>
        `;
        const loadingId = `loading-${Date.now()}`;
        loadingMsg.id = loadingId;
        chatBox.appendChild(loadingMsg);
        scrollToBottom();
        return loadingId;
    }

    function removeLoadingMessage(loadingId) {
        if (!loadingId) return;
        const loadingMsg = document.getElementById(loadingId);
        if (loadingMsg) {
            loadingMsg.remove();
        }
    }

    function scrollToBottom() {
        if (chatBox && chatBox.parentElement) {
            chatBox.parentElement.scrollTop = chatBox.parentElement.scrollHeight;
        }
    }
});