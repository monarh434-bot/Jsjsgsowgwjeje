const EMBEDDED_SUPABASE_URL = "https://risrjivdsbcjkumxikrs.supabase.co";
const EMBEDDED_SUPABASE_KEY = "sb_publishable_-9SnJYZnKmXFMXH_s3fJXw_nym6aRp8";

const STORAGE_KEYS = {
  users: "rc_ultra_users",
  session: "rc_ultra_session",
  rooms: "rc_ultra_rooms"
};

const screens = {
  auth: document.getElementById("authScreen"),
  chats: document.getElementById("chatsScreen"),
  setup: document.getElementById("roomSetupScreen"),
  chat: document.getElementById("chatScreen"),
  profile: document.getElementById("profileScreen")
};

const els = {
  loginTab: document.getElementById("loginTab"),
  registerTab: document.getElementById("registerTab"),
  authLogin: document.getElementById("authLogin"),
  authPassword: document.getElementById("authPassword"),
  displayName: document.getElementById("displayName"),
  registerNameWrap: document.getElementById("registerNameWrap"),
  authSubmit: document.getElementById("authSubmit"),
  authDemo: document.getElementById("authDemo"),
  authStatus: document.getElementById("authStatus"),

  userAvatar: document.getElementById("userAvatar"),
  userSub: document.getElementById("userSub"),
  chatSearch: document.getElementById("chatSearch"),
  chatList: document.getElementById("chatList"),
  globalError: document.getElementById("globalError"),
  openProfileBtn: document.getElementById("openProfileBtn"),
  newRoomBtn: document.getElementById("newRoomBtn"),
  quickCreateBtn: document.getElementById("quickCreateBtn"),
  fabRoom: document.getElementById("fabRoom"),

  backFromSetup: document.getElementById("backFromSetup"),
  roomTitleInput: document.getElementById("roomTitleInput"),
  roomIdInput: document.getElementById("roomIdInput"),
  roomPassInput: document.getElementById("roomPassInput"),
  genRoomBtn: document.getElementById("genRoomBtn"),
  genPassBtn: document.getElementById("genPassBtn"),
  saveRoomBtn: document.getElementById("saveRoomBtn"),
  copyInviteBtn: document.getElementById("copyInviteBtn"),
  setupError: document.getElementById("setupError"),

  backToChatsBtn: document.getElementById("backToChatsBtn"),
  roomAvatar: document.getElementById("roomAvatar"),
  chatTitle: document.getElementById("chatTitle"),
  chatSub: document.getElementById("chatSub"),
  copyRoomIdBtn: document.getElementById("copyRoomIdBtn"),
  messagesWrap: document.getElementById("messagesWrap"),
  chatError: document.getElementById("chatError"),
  replyStrip: document.getElementById("replyStrip"),
  replyTextPreview: document.getElementById("replyTextPreview"),
  clearReplyBtn: document.getElementById("clearReplyBtn"),
  messageInput: document.getElementById("messageInput"),
  sendBtn: document.getElementById("sendBtn"),

  backFromProfile: document.getElementById("backFromProfile"),
  profileAvatar: document.getElementById("profileAvatar"),
  profileName: document.getElementById("profileName"),
  profileLogin: document.getElementById("profileLogin"),
  clearRoomsBtn: document.getElementById("clearRoomsBtn"),
  logoutBtn: document.getElementById("logoutBtn")
};

let mode = "login";
let currentUser = null;
let rooms = [];
let currentRoom = null;
let currentReply = null;
let supabase = null;
let roomChannel = null;
let isSending = false;

function showScreen(name) {
  Object.values(screens).forEach(s => s.classList.remove("active"));
  screens[name].classList.add("active");
}

function setStatus(el, text) {
  if (!text) {
    el.classList.remove("show");
    el.textContent = "";
  } else {
    el.classList.add("show");
    el.textContent = text;
  }
}

function readJSON(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback));
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function sanitize(s) {
  return String(s || "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function initials(name) {
  return (name || "?").trim().charAt(0).toUpperCase() || "?";
}

function nowTime(dateString) {
  return new Date(dateString || Date.now()).toLocaleTimeString("ru-RU", {hour:"2-digit", minute:"2-digit"});
}

function nowDateLabel(dateString) {
  return new Date(dateString || Date.now()).toLocaleDateString("ru-RU", {day:"2-digit", month:"long"});
}

function genRoomId() {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let out = "room-";
  for (let i = 0; i < 10; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function genStrongPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%_-";
  let out = "";
  for (let i = 0; i < 20; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

async function copyText(text, ok = "Скопировано") {
  try {
    await navigator.clipboard.writeText(text);
    alert(ok);
  } catch {
    alert("Не удалось скопировать");
  }
}

function usersStore() {
  return readJSON(STORAGE_KEYS.users, []);
}

function saveUsers(users) {
  writeJSON(STORAGE_KEYS.users, users);
}

function setSession(user) {
  writeJSON(STORAGE_KEYS.session, user);
  currentUser = user;
  hydrateUser();
}

function clearSession() {
  localStorage.removeItem(STORAGE_KEYS.session);
  currentUser = null;
}

function roomsStore() {
  return readJSON(STORAGE_KEYS.rooms, []);
}

function saveRooms(list) {
  rooms = list;
  writeJSON(STORAGE_KEYS.rooms, list);
}

function hydrateUser() {
  if (!currentUser) return;
  els.userAvatar.textContent = initials(currentUser.name);
  els.userSub.textContent = "@" + currentUser.login;
  els.profileAvatar.textContent = initials(currentUser.name);
  els.profileName.textContent = currentUser.name;
  els.profileLogin.textContent = "@" + currentUser.login;
}

function setupMode(nextMode) {
  mode = nextMode;
  els.loginTab.classList.toggle("active", mode === "login");
  els.registerTab.classList.toggle("active", mode === "register");
  els.registerNameWrap.style.display = mode === "register" ? "" : "none";
  els.authSubmit.textContent = mode === "register" ? "Создать профиль" : "Войти";
  setStatus(els.authStatus, "");
}

async function initSupabase() {
  if (!EMBEDDED_SUPABASE_URL || !EMBEDDED_SUPABASE_KEY) {
    throw new Error("Supabase URL/key не встроены в app.js");
  }
  supabase = window.supabase.createClient(EMBEDDED_SUPABASE_URL, EMBEDDED_SUPABASE_KEY, {
    auth: { persistSession: false }
  });
  return supabase;
}

function registerOrLogin() {
  const login = els.authLogin.value.trim().toLowerCase();
  const password = els.authPassword.value.trim();
  const displayName = (els.displayName.value.trim() || login || "User").slice(0, 30);

  if (!login || !password) {
    setStatus(els.authStatus, "Заполни логин и пароль.");
    return;
  }

  const users = usersStore();
  const found = users.find(u => u.login === login);

  if (mode === "register") {
    if (found) {
      setStatus(els.authStatus, "Такой логин уже есть на этом устройстве.");
      return;
    }
    const user = { login, password, name: displayName };
    users.push(user);
    saveUsers(users);
    setSession(user);
    openChats();
    return;
  }

  if (!found || found.password !== password) {
    setStatus(els.authStatus, "Неверный логин или пароль.");
    return;
  }
  setSession(found);
  openChats();
}

function openChats() {
  hydrateUser();
  rooms = roomsStore();
  renderRooms();
  showScreen("chats");
}

function renderRooms() {
  const q = (els.chatSearch.value || "").trim().toLowerCase();
  const filtered = rooms
    .filter(r => !q || r.title.toLowerCase().includes(q) || r.roomId.toLowerCase().includes(q))
    .sort((a,b) => (b.updatedAt || 0) - (a.updatedAt || 0));

  els.chatList.innerHTML = filtered.length ? filtered.map(r => `
    <div class="chat-item" data-roomid="${sanitize(r.roomId)}">
      <div class="chat-avatar">${sanitize(initials(r.title || r.roomId))}</div>
      <div class="chat-main">
        <div class="row">
          <div class="chat-name">${sanitize(r.title || r.roomId)}</div>
          <div class="chat-time">${r.updatedAt ? sanitize(nowTime(r.updatedAt)) : ""}</div>
        </div>
        <div class="chat-last">${sanitize(r.lastPreview || "Нет сообщений")}</div>
      </div>
      ${r.unread ? `<div class="badge">${r.unread}</div>` : ``}
    </div>
  `).join("") : `
    <div class="menu-card" style="margin-top:12px">
      <div class="menu-row">
        <div class="menu-ico">💬</div>
        <div>
          <div>Пока нет комнат</div>
          <div class="muted tiny">Создай первую комнату кнопкой ниже</div>
        </div>
      </div>
    </div>`;

  [...els.chatList.querySelectorAll(".chat-item")].forEach(item => {
    item.addEventListener("click", () => {
      const room = rooms.find(r => r.roomId === item.dataset.roomid);
      if (room) enterRoom(room);
    });
  });
}

function upsertRoomLocally(room) {
  const list = roomsStore();
  const idx = list.findIndex(r => r.roomId === room.roomId);
  const merged = {
    unread: 0,
    ...list[idx],
    ...room
  };
  if (idx >= 0) list[idx] = merged;
  else list.unshift(merged);
  saveRooms(list);
  renderRooms();
}

function openSetup(prefill = {}) {
  setStatus(els.setupError, "");
  els.roomTitleInput.value = prefill.title || "";
  els.roomIdInput.value = prefill.roomId || "";
  els.roomPassInput.value = prefill.password || "";
  showScreen("setup");
}

function saveRoomAndEnter() {
  const title = els.roomTitleInput.value.trim() || els.roomIdInput.value.trim();
  const roomId = els.roomIdInput.value.trim();
  const password = els.roomPassInput.value.trim();

  if (!roomId || !password) {
    setStatus(els.setupError, "Нужны Room ID и AES‑пароль.");
    return;
  }

  const room = {
    title: title || roomId,
    roomId,
    password,
    updatedAt: Date.now(),
    lastPreview: "Комната сохранена"
  };
  upsertRoomLocally(room);
  enterRoom(room);
}

function setReply(msg) {
  currentReply = msg ? { id: msg.id, text: msg.plainText || msg.sender_name || "сообщение" } : null;
  if (currentReply) {
    els.replyTextPreview.textContent = currentReply.text.slice(0, 80);
    els.replyStrip.classList.add("active");
  } else {
    els.replyStrip.classList.remove("active");
  }
}

async function enterRoom(room) {
  currentRoom = room;
  setReply(null);
  els.roomAvatar.textContent = initials(room.title || room.roomId);
  els.chatTitle.textContent = room.title || room.roomId;
  els.chatSub.textContent = "Комната: " + room.roomId;
  els.messagesWrap.innerHTML = "";
  setStatus(els.chatError, "");
  showScreen("chat");

  const list = roomsStore().map(r => r.roomId === room.roomId ? {...r, unread: 0} : r);
  saveRooms(list);

  if (roomChannel) {
    try { await supabase.removeChannel(roomChannel); } catch {}
    roomChannel = null;
  }

  await loadMessages(room.roomId);

  roomChannel = supabase
    .channel("room-" + room.roomId)
    .on("postgres_changes", {
      event: "INSERT",
      schema: "public",
      table: "room_messages",
      filter: `room_id=eq.${room.roomId}`
    }, payload => {
      const row = payload.new;
      if (!currentRoom || row.room_id !== currentRoom.roomId) return;
      appendMessage(row, true);
      if (document.visibilityState !== "visible") incrementUnread(room.roomId);
    })
    .subscribe(status => {
      els.chatSub.textContent = status === "SUBSCRIBED"
        ? `Комната: ${room.roomId} · онлайн`
        : `Комната: ${room.roomId} · ${status.toLowerCase()}`;
    });
}

function incrementUnread(roomId) {
  const list = roomsStore().map(r => r.roomId === roomId ? {...r, unread: (r.unread || 0) + 1} : r);
  saveRooms(list);
  renderRooms();
}

function strToUint8(str) { return new TextEncoder().encode(str); }
function u8ToB64(bytes) {
  let binary = "";
  bytes.forEach(b => binary += String.fromCharCode(b));
  return btoa(binary);
}
function b64ToU8(base64) {
  const binary = atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i=0;i<binary.length;i++) out[i] = binary.charCodeAt(i);
  return out;
}
async function getKeyMaterial(password) {
  return crypto.subtle.importKey("raw", strToUint8(password), "PBKDF2", false, ["deriveKey"]);
}
async function deriveKey(password, salt) {
  const material = await getKeyMaterial(password);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 120000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}
async function encryptText(plain, password) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey(password, salt);
  const encrypted = await crypto.subtle.encrypt({name:"AES-GCM", iv}, key, strToUint8(plain));
  return {
    cipher_text: u8ToB64(new Uint8Array(encrypted)),
    iv: u8ToB64(iv),
    salt: u8ToB64(salt)
  };
}
async function decryptText(cipher, password, iv, salt) {
  const key = await deriveKey(password, b64ToU8(salt));
  const decrypted = await crypto.subtle.decrypt({name:"AES-GCM", iv:b64ToU8(iv)}, key, b64ToU8(cipher));
  return new TextDecoder().decode(decrypted);
}

async function loadMessages(roomId) {
  setStatus(els.chatError, "");
  const { data, error } = await supabase
    .from("room_messages")
    .select("id, room_id, sender_name, cipher_text, iv, salt, created_at, reply_to_id, reply_preview, client_id, message_type")
    .eq("room_id", roomId)
    .order("created_at", { ascending: true })
    .limit(500);

  if (error) {
    setStatus(els.chatError, error.message);
    return;
  }

  els.messagesWrap.innerHTML = "";
  let lastDate = "";
  for (const msg of data) {
    const label = nowDateLabel(msg.created_at);
    if (label !== lastDate) {
      lastDate = label;
      els.messagesWrap.insertAdjacentHTML("beforeend", `<div class="date-sep"><span>${sanitize(label)}</span></div>`);
    }
    await appendMessage(msg, false);
  }
  scrollBottom();
}

async function appendMessage(msg, fresh) {
  let plain = "[не удалось расшифровать]";
  try {
    plain = await decryptText(msg.cipher_text, currentRoom.password, msg.iv, msg.salt);
  } catch {}
  msg.plainText = plain;
  const isMe = msg.sender_name === currentUser.name;
  const row = document.createElement("div");
  row.className = "msg-row " + (isMe ? "me" : "other");
  row.innerHTML = `
    <div class="bubble">
      ${!isMe ? `<div class="sender">${sanitize(msg.sender_name)}</div>` : ``}
      ${msg.reply_preview ? `<div class="reply-box">${sanitize(msg.reply_preview)}</div>` : ``}
      <div class="msg-text">${sanitize(plain)}</div>
      <div class="meta">${sanitize(nowTime(msg.created_at))}</div>
    </div>
  `;
  row.addEventListener("dblclick", () => setReply(msg));
  row.addEventListener("click", () => setReply(msg));
  els.messagesWrap.appendChild(row);
  if (fresh) {
    const list = roomsStore().map(r => r.roomId === currentRoom.roomId ? {
      ...r,
      updatedAt: Date.now(),
      lastPreview: plain
    } : r);
    saveRooms(list);
  }
  scrollBottom();
}

function scrollBottom() {
  requestAnimationFrame(() => {
    els.messagesWrap.scrollTop = els.messagesWrap.scrollHeight + 200;
  });
}

async function sendMessage() {
  if (isSending) return;
  const text = els.messageInput.value.trim();
  if (!text) return;
  if (!currentRoom) return;
  isSending = true;
  setStatus(els.chatError, "");

  try {
    const encrypted = await encryptText(text, currentRoom.password);
    const payload = {
      room_id: currentRoom.roomId,
      sender_name: currentUser.name,
      cipher_text: encrypted.cipher_text,
      iv: encrypted.iv,
      salt: encrypted.salt,
      reply_to_id: currentReply?.id || null,
      reply_preview: currentReply?.text?.slice(0, 120) || null,
      client_id: crypto.randomUUID(),
      message_type: "text"
    };

    const { error } = await supabase.from("room_messages").insert(payload);
    if (error) throw error;

    els.messageInput.value = "";
    setReply(null);
    upsertRoomLocally({
      ...currentRoom,
      updatedAt: Date.now(),
      lastPreview: text
    });
  } catch (err) {
    setStatus(els.chatError, err.message || "Ошибка отправки");
  } finally {
    isSending = false;
  }
}

function installSW() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("service-worker.js").catch(() => {});
  }
}

function bindEvents() {
  els.loginTab.addEventListener("click", () => setupMode("login"));
  els.registerTab.addEventListener("click", () => setupMode("register"));
  els.authSubmit.addEventListener("click", registerOrLogin);
  els.authDemo.addEventListener("click", () => {
    els.authLogin.value = "alex";
    els.authPassword.value = "123456";
    els.displayName.value = "Alex";
    setupMode("register");
  });

  els.chatSearch.addEventListener("input", renderRooms);
  els.openProfileBtn.addEventListener("click", () => showScreen("profile"));
  els.newRoomBtn.addEventListener("click", () => openSetup({ roomId: genRoomId() }));
  els.quickCreateBtn.addEventListener("click", () => openSetup({ roomId: genRoomId() }));
  els.fabRoom.addEventListener("click", () => openSetup({ roomId: genRoomId() }));

  els.backFromSetup.addEventListener("click", () => showScreen("chats"));
  els.genRoomBtn.addEventListener("click", () => els.roomIdInput.value = genRoomId());
  els.genPassBtn.addEventListener("click", () => els.roomPassInput.value = genStrongPassword());
  els.saveRoomBtn.addEventListener("click", saveRoomAndEnter);
  els.copyInviteBtn.addEventListener("click", () => {
    const roomId = els.roomIdInput.value.trim();
    const pass = els.roomPassInput.value.trim();
    copyText(`Room ID: ${roomId}\nAES пароль: ${pass}`, "Invite скопирован");
  });

  els.backToChatsBtn.addEventListener("click", async () => {
    if (roomChannel) {
      try { await supabase.removeChannel(roomChannel); } catch {}
      roomChannel = null;
    }
    renderRooms();
    showScreen("chats");
  });
  els.copyRoomIdBtn.addEventListener("click", () => {
    if (currentRoom) copyText(`Room ID: ${currentRoom.roomId}\nAES пароль: ${currentRoom.password}`, "Данные комнаты скопированы");
  });
  els.sendBtn.addEventListener("click", sendMessage);
  els.messageInput.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });
  els.clearReplyBtn.addEventListener("click", () => setReply(null));

  els.backFromProfile.addEventListener("click", () => showScreen("chats"));
  els.clearRoomsBtn.addEventListener("click", () => {
    if (confirm("Удалить список комнат только на этом устройстве?")) {
      saveRooms([]);
      renderRooms();
    }
  });
  els.logoutBtn.addEventListener("click", () => {
    clearSession();
    showScreen("auth");
  });
}

async function boot() {
  installSW();
  bindEvents();
  setupMode("login");

  try {
    await initSupabase();
  } catch (err) {
    setStatus(els.authStatus, err.message);
  }

  const session = readJSON(STORAGE_KEYS.session, null);
  if (session) {
    currentUser = session;
    hydrateUser();
    openChats();
  }
}

boot();
