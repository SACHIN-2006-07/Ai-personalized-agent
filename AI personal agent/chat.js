// chat.js — AI Chat engine for ARIA (Anthropic API powered)

const Chat = (() => {
  const messagesEl = document.getElementById('chatMessages');
  const inputEl    = document.getElementById('chatInput');
  const sendBtn    = document.getElementById('sendBtn');
  const clearBtn   = document.getElementById('clearBtn');
  const voiceBtn   = document.getElementById('voiceBtn');
  const charCount  = document.getElementById('charCount');
  const sessionInfo = document.getElementById('sessionInfo');

  let history = [];       // [{role, content}]
  let msgCount = 0;
  let isLoading = false;
  let recognition = null;

  // ── System prompt builder ──────────────────────────────────────
  const buildSystem = () => {
    const s = Storage.get('settings', {});
    const tone = s.ariaTone || 'friendly';
    const lang = s.ariaLang || 'English';
    const name = s.userName  || 'there';

    const toneMap = {
      professional: 'professional, precise, and formal',
      friendly:     'warm, friendly, and encouraging',
      concise:      'concise, direct, and to the point — minimal words, maximum value',
      creative:     'creative, playful, and imaginative — use metaphors and wit',
    };

    return `You are ARIA (Adaptive & Responsive Intelligent Assistant), a sophisticated AI personal assistant embedded in a sleek productivity dashboard.

User's name: ${name}
Tone: Be ${toneMap[tone] || toneMap.friendly}.
Language: Always respond in ${lang}.

You help with tasks, scheduling, brainstorming, writing, coding, answering questions, and anything else the user needs. You have access to context about their tasks, notes, and schedule within this session. Keep responses clear and well-structured. Use markdown when it improves readability (code blocks, bullet lists, bold text). Be genuinely helpful — not just technically correct.

Current date/time: ${new Date().toLocaleString()}`;
  };

  // ── Render helpers ─────────────────────────────────────────────
  const md = (text) => {
    // Lightweight markdown: code blocks, inline code, bold, italic, bullets
    return text
      .replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) =>
        `<pre><code class="lang-${lang}">${escHtml(code.trim())}</code></pre>`)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/^### (.+)$/gm, '<h4>$1</h4>')
      .replace(/^## (.+)$/gm, '<h3>$1</h3>')
      .replace(/^# (.+)$/gm, '<h2>$1</h2>')
      .replace(/^[-*] (.+)$/gm, '<li>$1</li>')
      .replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>')
      .replace(/\n\n/g, '</p><p>')
      .replace(/^(?!<[huplo])/gm, '')
      .trim();
  };

  const escHtml = (t) => t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

  const removeWelcome = () => {
    const w = messagesEl.querySelector('.chat-welcome');
    if (w) w.remove();
  };

  const appendMessage = (role, content, isStreaming = false) => {
    const div = document.createElement('div');
    div.className = `message ${role}${isStreaming ? ' streaming' : ''}`;

    const bubble = document.createElement('div');
    bubble.className = 'bubble';

    if (role === 'assistant') {
      const icon = document.createElement('div');
      icon.className = 'msg-icon';
      icon.textContent = '✦';
      div.appendChild(icon);
      bubble.innerHTML = isStreaming ? '<span class="typing-cursor"></span>' : md(content);
    } else {
      bubble.textContent = content;
    }

    const meta = document.createElement('div');
    meta.className = 'msg-meta';
    meta.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    div.appendChild(bubble);
    div.appendChild(meta);
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return { div, bubble };
  };

  const showError = (text) => {
    const err = document.createElement('div');
    err.className = 'message error-msg';
    err.innerHTML = `<div class="bubble">⚠ ${escHtml(text)}</div>`;
    messagesEl.appendChild(err);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  };

  // ── API call ───────────────────────────────────────────────────
  const callAPI = async (messages) => {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1000,
        system: buildSystem(),
        messages,
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err?.error?.message || `API error ${response.status}`);
    }

    const data = await response.json();
    return data.content?.map(b => b.text || '').join('') || '';
  };

  // ── Send message ───────────────────────────────────────────────
  const send = async () => {
    if (isLoading) return;
    const text = inputEl.value.trim();
    if (!text) return;

    removeWelcome();
    isLoading = true;
    sendBtn.disabled = true;
    sendBtn.classList.add('loading');
    inputEl.value = '';
    inputEl.style.height = 'auto';
    updateCharCount();

    appendMessage('user', text);
    history.push({ role: 'user', content: text });
    msgCount++;
    updateSession();

    const { div: aDiv, bubble } = appendMessage('assistant', '', true);

    try {
      const reply = await callAPI(history);
      bubble.innerHTML = md(reply);
      aDiv.classList.remove('streaming');
      history.push({ role: 'assistant', content: reply });
      msgCount++;
      updateSession();
      Storage.set('chat_history', history.slice(-40)); // keep last 40 msgs
    } catch (e) {
      aDiv.remove();
      showError(e.message);
    } finally {
      isLoading = false;
      sendBtn.disabled = false;
      sendBtn.classList.remove('loading');
      inputEl.focus();
    }
  };

  // ── Quick action buttons ───────────────────────────────────────
  const bindQuickActions = () => {
    document.querySelectorAll('.quick-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        inputEl.value = btn.dataset.prompt;
        send();
      });
    });
  };

  // ── Voice input ───────────────────────────────────────────────
  const initVoice = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      voiceBtn.title = 'Voice not supported in this browser';
      voiceBtn.style.opacity = '0.4';
      return;
    }
    recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;

    recognition.onresult = (e) => {
      inputEl.value = e.results[0][0].transcript;
      updateCharCount();
      voiceBtn.classList.remove('active');
    };
    recognition.onerror = () => voiceBtn.classList.remove('active');
    recognition.onend   = () => voiceBtn.classList.remove('active');

    voiceBtn.addEventListener('click', () => {
      if (voiceBtn.classList.contains('active')) {
        recognition.stop();
      } else {
        recognition.start();
        voiceBtn.classList.add('active');
      }
    });
  };

  // ── Helpers ────────────────────────────────────────────────────
  const updateCharCount = () => {
    const len = inputEl.value.length;
    if (charCount) charCount.textContent = `${len} / 4000`;
  };

  const updateSession = () => {
    if (sessionInfo) sessionInfo.textContent = `Session: ${msgCount} msgs`;
  };

  const clearChat = () => {
    history = [];
    msgCount = 0;
    updateSession();
    messagesEl.innerHTML = `
      <div class="chat-welcome">
        <div class="welcome-orb">
          <div class="orb-ring r1"></div><div class="orb-ring r2"></div><div class="orb-ring r3"></div>
          <span class="orb-icon">✦</span>
        </div>
        <h2 class="welcome-title">I'm ARIA</h2>
        <p class="welcome-subtitle">Your Adaptive & Responsive Intelligent Assistant</p>
        <div class="quick-actions">
          <button class="quick-btn" data-prompt="What can you help me with today?">Explore Capabilities</button>
          <button class="quick-btn" data-prompt="Give me a productivity tip for today">Productivity Tip</button>
          <button class="quick-btn" data-prompt="Help me brainstorm ideas for a creative project">Brainstorm Ideas</button>
          <button class="quick-btn" data-prompt="Tell me something interesting I might not know">Surprise Me</button>
        </div>
      </div>`;
    bindQuickActions();
    Storage.remove('chat_history');
  };

  // ── Init ───────────────────────────────────────────────────────
  const init = () => {
    // Restore history
    const saved = Storage.get('chat_history', []);
    if (saved.length) {
      removeWelcome();
      history = saved;
      msgCount = saved.length;
      updateSession();
      saved.forEach(m => appendMessage(m.role, m.content));
    }

    bindQuickActions();
    initVoice();

    sendBtn.addEventListener('click', send);
    clearBtn.addEventListener('click', clearChat);

    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
    });

    inputEl.addEventListener('input', () => {
      inputEl.style.height = 'auto';
      inputEl.style.height = Math.min(inputEl.scrollHeight, 160) + 'px';
      updateCharCount();
    });

    // Expose for notes AI summarize
    window._ariaChat = { callAPI, buildSystem };
  };

  return { init };
})();

document.addEventListener('DOMContentLoaded', () => Chat.init());