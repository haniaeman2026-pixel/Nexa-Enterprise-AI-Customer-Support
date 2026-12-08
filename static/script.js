
"use strict";

const $ = id => document.getElementById(id);
const pages = ["overview", "conversations", "analytics", "knowledge", "customers", "settings"];

let conversations = [];
let activeConversationId = null;
let sending = false;
let healthData = null;

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);
}

function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 2800);
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || `Request failed: ${response.status}`);
  return data;
}

function initials(name = "Guest Customer") {
  return name.split(/\s+/).slice(0, 2).map(x => x[0] || "").join("").toUpperCase();
}

function niceDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
}

function timeOnly(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function showPage(name) {
  if (!pages.includes(name)) return;

  pages.forEach(page => {
    $(`page-${page}`).classList.toggle("hidden", page !== name);
    $(`page-${page}`).classList.toggle("active", page === name);
  });

  document.querySelectorAll(".nav-item").forEach(button => {
    button.classList.toggle("active", button.dataset.page === name);
  });

  $("breadcrumb").textContent =
    name.charAt(0).toUpperCase() + name.slice(1);

  if (name === "customers") renderCustomers();
  if (name === "analytics") renderAnalytics();
  if (name === "conversations") renderConversationList();
  if (name === "knowledge") loadKnowledge();
}

function applyTheme(theme) {
  const dark = theme === "dark";
  document.body.classList.toggle("dark", dark);
  localStorage.setItem("nexa-theme", dark ? "dark" : "light");
  $("setting-theme").value = dark ? "dark" : "light";
  $("theme-toggle").textContent = dark ? "☼" : "◐";
  $("sidebar-theme").textContent = dark ? "☼" : "◐";
}

function toggleTheme() {
  applyTheme(document.body.classList.contains("dark") ? "light" : "dark");
}

async function loadHealth() {
  try {
    healthData = await api("/api/health");
    const ready = Boolean(healthData.groq_configured);

    $("status-dot").style.background = ready ? "var(--green)" : "var(--amber)";
    $("ai-status").textContent = ready ? "System operational" : "AI setup required";
    $("sidebar-dot").style.background = ready ? "var(--green)" : "var(--amber)";
    $("sidebar-ai-status").textContent = ready ? "AI assistant configured" : "API key required";
    $("sidebar-model").textContent = healthData.model || "Model unavailable";
    $("insight-model").textContent = ready
      ? `Configured · ${healthData.model}`
      : "Groq API key needs configuration";
    $("settings-ai-status").textContent = ready
      ? "Connected and ready"
      : "Backend online, but Groq API key is not configured.";
    $("settings-model").textContent = healthData.model || "Not available";
  } catch (error) {
    $("status-dot").style.background = "var(--red)";
    $("ai-status").textContent = "Backend unavailable";
    $("sidebar-ai-status").textContent = "Connection unavailable";
    $("insight-model").textContent = "Unable to check AI service";
    $("settings-ai-status").textContent = error.message;
    throw error;
  }
}

async function loadConversations() {
  const data = await api("/api/conversations");
  conversations = Array.isArray(data) ? data : [];

  $("nav-conversation-count").textContent = conversations.length;
  renderOverview();
  renderConversationList();
  renderCustomers();
  renderAnalytics();
}

function statusPill(status) {
  const safe = ["open", "pending", "resolved"].includes(status) ? status : "open";
  return `<span class="status-pill ${safe}">${safe}</span>`;
}

function renderOverview() {
  const total = conversations.length;
  const count = status => conversations.filter(c => c.status === status).length;

  $("total-count").textContent = total;
  $("open-count").textContent = count("open");
  $("pending-count").textContent = count("pending");
  $("resolved-count").textContent = count("resolved");

  const recent = conversations.slice(0, 6);

  $("recent-list").innerHTML = recent.length
    ? recent.map(c => `
      <button class="recent-row" data-open-id="${escapeHTML(c.id)}">
        <span class="customer-avatar">${escapeHTML(initials(c.customer_name))}</span>
        <span class="recent-copy">
          <strong>${escapeHTML(c.customer_name)}</strong>
          <small>${escapeHTML(c.subject)}</small>
        </span>
        <span class="recent-meta">
          ${statusPill(c.status)}
          <time>${niceDate(c.updated_at)}</time>
        </span>
      </button>`).join("")
    : `<div class="empty-state">No conversations yet. Create your first customer conversation.</div>`;
}

function renderConversationList() {
  const target = $("conversation-list");
  if (!target) return;

  const query = $("conversation-search").value.trim().toLowerCase();
  const filter = $("status-filter").value;

  const items = conversations.filter(c => {
    const matchesQuery =
      `${c.customer_name} ${c.subject} ${c.last_message || ""}`.toLowerCase().includes(query);
    return matchesQuery && (filter === "all" || c.status === filter);
  });

  target.innerHTML = items.length
    ? items.map(c => `
      <button class="conversation-item ${c.id === activeConversationId ? "active" : ""}"
        data-open-id="${escapeHTML(c.id)}">
        <span class="customer-avatar">${escapeHTML(initials(c.customer_name))}</span>
        <span class="conversation-item-copy">
          <strong>${escapeHTML(c.subject)}</strong>
          <small>${escapeHTML(c.customer_name)} · ${escapeHTML(c.status)}</small>
        </span>
      </button>`).join("")
    : `<div class="empty-state">No matching conversations found.</div>`;
}

function renderCustomers() {
  const target = $("customer-table");
  if (!target) return;

  const query = $("customer-search").value.trim().toLowerCase();

  // Group existing conversation records by customer name.
  const grouped = new Map();

  conversations.forEach(c => {
    const key = (c.customer_name || "Guest Customer").trim().toLowerCase();
    if (!grouped.has(key)) {
      grouped.set(key, { name: c.customer_name || "Guest Customer", latest: c });
    } else if (new Date(c.updated_at) > new Date(grouped.get(key).latest.updated_at)) {
      grouped.get(key).latest = c;
    }
  });

  const customers = [...grouped.values()].filter(c =>
    `${c.name} ${c.latest.subject}`.toLowerCase().includes(query)
  );

  $("customer-total").textContent = `${customers.length} customers`;

  target.innerHTML = customers.length
    ? customers.map(c => `
      <tr>
        <td><strong>${escapeHTML(c.name)}</strong><small>From saved conversation records</small></td>
        <td>${escapeHTML(c.latest.subject)}</td>
        <td>${statusPill(c.latest.status)}</td>
        <td>${escapeHTML(c.latest.priority || "normal")}</td>
      </tr>`).join("")
    : `<tr><td colspan="4" class="empty-state">No customer records found.</td></tr>`;
}

function renderAnalytics() {
  const total = conversations.length;
  const count = status => conversations.filter(c => c.status === status).length;

  const values = {
    open: count("open"),
    pending: count("pending"),
    resolved: count("resolved")
  };

  $("analytics-total").textContent = total;
  $("analytics-open").textContent = values.open;
  $("analytics-pending").textContent = values.pending;
  $("analytics-resolved").textContent = values.resolved;

  $("analytics-bars").innerHTML = Object.entries(values).map(([name, value]) => {
    const percent = total ? Math.round(value / total * 100) : 0;
    return `
      <div class="bar-line">
        <span>${name.charAt(0).toUpperCase() + name.slice(1)}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${percent}%"></div></div>
        <strong>${percent}%</strong>
      </div>`;
  }).join("");
}

async function loadKnowledge() {
  const target = $("knowledge-list");
  if (!target) return;
  target.innerHTML = `<div class="loading-state">Loading knowledge articles...</div>`;
  try {
    const articles = await api("/api/knowledge");
    $("knowledge-count").textContent = `${articles.length} saved article${articles.length === 1 ? "" : "s"}`;
    target.innerHTML = articles.length ? articles.map(article => `
      <article class="knowledge-item">
        <div class="knowledge-item-top"><span class="knowledge-category">${escapeHTML(article.category)}</span>
          <button class="knowledge-delete" type="button" data-delete-article="${escapeHTML(article.id)}" aria-label="Delete ${escapeHTML(article.title)}">Delete</button></div>
        <h3>${escapeHTML(article.title)}</h3>
        <p>${escapeHTML(article.content)}</p>
        <small>Updated ${niceDate(article.updated_at)}</small>
      </article>`).join("") : `<div class="empty-state">No articles yet. Add your first approved support reference above.</div>`;
  } catch (error) {
    target.innerHTML = `<div class="empty-state">${escapeHTML(error.message)}</div>`;
    toast(error.message);
  }
}

async function saveKnowledgeArticle(event) {
  event.preventDefault();
  const title = $("knowledge-title").value.trim();
  const category = $("knowledge-category").value.trim() || "General";
  const content = $("knowledge-content").value.trim();
  if (title.length < 3 || content.length < 20) {
    toast("Add a title and at least 20 characters of approved guidance.");
    return;
  }
  try {
    await api("/api/knowledge", { method: "POST", body: JSON.stringify({ title, category, content }) });
    $("knowledge-form").reset();
    $("knowledge-category").value = "General";
    await loadKnowledge();
    toast("Knowledge article saved. Nexa can now retrieve it for relevant questions.");
  } catch (error) { toast(error.message); }
}

async function deleteKnowledgeArticle(id) {
  if (!window.confirm("Delete this knowledge article?")) return;
  try {
    await api(`/api/knowledge/${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadKnowledge();
    toast("Knowledge article deleted.");
  } catch (error) { toast(error.message); }
}

function openNewConversationModal() {
  $("new-conversation-form").reset();
  $("new-customer-name").value = "Guest Customer";
  $("modal-backdrop").classList.remove("hidden");
  $("new-subject").focus();
}

function closeModal() {
  $("modal-backdrop").classList.add("hidden");
}

async function createConversation(event) {
  event.preventDefault();

  const customer_name = $("new-customer-name").value.trim();
  const subject = $("new-subject").value.trim();
  const priority = $("new-priority").value;

  if (!customer_name || !subject) {
    toast("Please complete the required fields.");
    return;
  }

  try {
    const result = await api("/api/conversations", {
      method: "POST",
      body: JSON.stringify({ customer_name, subject, priority })
    });

    closeModal();
    await loadConversations();
    await openConversation(result.id);
    showPage("conversations");
    toast("Conversation created successfully.");
  } catch (error) {
    toast(error.message);
  }
}

function appendMessage(role, content, createdAt) {
  const area = $("message-area");
  area.querySelector(".chat-empty")?.remove();

  const isAssistant = role === "assistant";
  const item = document.createElement("div");
  item.className = `message ${isAssistant ? "assistant" : "user"}`;

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = isAssistant ? "✧" : "You";

  const contentWrap = document.createElement("div");
  contentWrap.className = "message-content";

  const bubble = document.createElement("div");
  bubble.className = "message-bubble";
  bubble.textContent = content;

  const time = document.createElement("div");
  time.className = "message-time";
  time.textContent = `${isAssistant ? "Nexa AI" : "You"} · ${timeOnly(createdAt)}`;

  contentWrap.append(bubble, time);
  item.append(avatar, contentWrap);
  area.appendChild(item);
  area.scrollTop = area.scrollHeight;
}

function showTyping() {
  const item = document.createElement("div");
  item.className = "message assistant";
  item.id = "typing-indicator";
  item.innerHTML = `
    <div class="message-avatar">✧</div>
    <div class="message-bubble">Nexa is preparing a response...</div>`;
  $("message-area").appendChild(item);
  $("message-area").scrollTop = $("message-area").scrollHeight;
}

async function openConversation(id) {
  activeConversationId = id;
  const conversation = conversations.find(c => c.id === id);

  if (!conversation) {
    toast("Conversation not found.");
    return;
  }

  $("chat-title").textContent = conversation.customer_name;
  $("chat-subtitle").textContent = conversation.subject;
  $("conversation-status").value = conversation.status;
  $("message-input").disabled = false;
  $("send-button").disabled = false;

  renderConversationList();
  $("message-area").innerHTML = `<div class="loading-state">Loading messages...</div>`;

  try {
    const messages = await api(`/api/conversations/${encodeURIComponent(id)}/messages`);
    $("message-area").innerHTML = "";

    if (!messages.length) {
      $("message-area").innerHTML = `
        <div class="chat-empty"><div class="welcome-orb">✧</div>
        <h2>Start the conversation</h2><p>Send a message to Nexa AI.</p></div>`;
    } else {
      messages.forEach(m => appendMessage(m.role, m.content, m.created_at));
    }

    showPage("conversations");
  } catch (error) {
    $("message-area").innerHTML = `<div class="empty-state">${escapeHTML(error.message)}</div>`;
    toast(error.message);
  }
}

async function sendMessage(event) {
  event.preventDefault();

  const message = $("message-input").value.trim();
  if (!message || sending) return;

  if (!activeConversationId) {
    toast("Create or select a conversation first.");
    return;
  }

  sending = true;
  $("send-button").disabled = true;
  $("message-input").value = "";

  appendMessage("user", message, new Date().toISOString());
  showTyping();

  try {
    const result = await api("/api/chat", {
      method: "POST",
      body: JSON.stringify({
        message,
        conversation_id: activeConversationId
      })
    });

    $("typing-indicator")?.remove();
    appendMessage("assistant", result.reply || "No response generated.", result.created_at);
    await loadConversations();
  } catch (error) {
    $("typing-indicator")?.remove();
    appendMessage("assistant", `Unable to complete the request: ${error.message}`, new Date().toISOString());
    toast(error.message);
  } finally {
    sending = false;
    $("send-button").disabled = false;
    $("message-input").focus();
  }
}

async function changeConversationStatus() {
  if (!activeConversationId) {
    toast("Select a conversation first.");
    return;
  }

  try {
    const status = $("conversation-status").value;
    await api(`/api/conversations/${encodeURIComponent(activeConversationId)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status })
    });

    await loadConversations();
    toast(`Conversation marked ${status}.`);
  } catch (error) {
    toast(error.message);
  }
}

async function exportData() {
  try {
    const data = await api("/api/export");
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "nexa-conversations-export.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast("Conversation data exported.");
  } catch (error) {
    toast(error.message);
  }
}

async function refreshWorkspace() {
  try {
    await Promise.all([loadConversations(), loadHealth()]);
    toast("Workspace refreshed.");
  } catch {
    toast("Could not refresh. Check the backend.");
  }
}

/* NAVIGATION */
document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => showPage(button.dataset.page));
});

/* CREATE CONVERSATION */
[
  "create-conversation",
  "quick-create",
  "conversation-new"
].forEach(id => $(id).addEventListener("click", openNewConversationModal));

$("new-conversation-form").addEventListener("submit", createConversation);
$("modal-close").addEventListener("click", closeModal);
$("modal-cancel").addEventListener("click", closeModal);
$("modal-backdrop").addEventListener("click", event => {
  if (event.target === $("modal-backdrop")) closeModal();
});

/* CHAT */
$("chat-form").addEventListener("submit", sendMessage);
$("conversation-status").addEventListener("change", changeConversationStatus);

$("message-input").addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    $("chat-form").requestSubmit();
  }
});

$("message-input").addEventListener("input", event => {
  event.target.style.height = "auto";
  event.target.style.height = `${Math.min(event.target.scrollHeight, 110)}px`;
});

/* LIST ACTIONS */
document.addEventListener("click", event => {
  const button = event.target.closest("[data-open-id]");
  if (button) openConversation(button.dataset.openId);
  const deleteButton = event.target.closest("[data-delete-article]");
  if (deleteButton) deleteKnowledgeArticle(deleteButton.dataset.deleteArticle);
});

$("conversation-search").addEventListener("input", renderConversationList);
$("status-filter").addEventListener("change", renderConversationList);
$("customer-search").addEventListener("input", renderCustomers);
$("knowledge-form").addEventListener("submit", saveKnowledgeArticle);

/* THEME + EXPORT + REFRESH */
$("theme-toggle").addEventListener("click", toggleTheme);
$("sidebar-theme").addEventListener("click", toggleTheme);
$("setting-theme").addEventListener("change", event => applyTheme(event.target.value));
$("refresh-button").addEventListener("click", refreshWorkspace);
$("analytics-refresh").addEventListener("click", refreshWorkspace);
$("export-button").addEventListener("click", exportData);
$("settings-export").addEventListener("click", exportData);
$("check-services").addEventListener("click", async () => {
  try {
    await loadHealth();
    toast("AI service checked.");
  } catch {
    toast("Backend is unavailable.");
  }
});
$("profile-button").addEventListener("click", () => {
  toast("Signed in as Workspace Admin.");
});
$("workspace-switch").addEventListener("click", () => {
  toast("Acme Workspace is currently active.");
});

/* INITIALIZE */
(async function init() {
  applyTheme(localStorage.getItem("nexa-theme") || "light");
  showPage("overview");

  try {
    await Promise.all([loadConversations(), loadHealth()]);
  } catch {
    toast("Nexa loaded, but the backend connection needs attention.");
  }
})();
