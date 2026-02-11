let KEY = "";

const $ = (id) => document.getElementById(id);

function setStatus(text) {
  $("status").textContent = text;
}

function headers() {
  return {
    "Content-Type": "application/json",
    "x-dashboard-key": KEY
  };
}

async function api(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: { ...(options.headers || {}), ...headers() }
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed: ${res.status}`);
  return data;
}

function fillSelect(selectEl, items, getValue, getLabel) {
  selectEl.innerHTML = "";
  for (const item of items) {
    const opt = document.createElement("option");
    opt.value = getValue(item);
    opt.textContent = getLabel(item);
    selectEl.appendChild(opt);
  }
}

async function loadGuilds() {
  const { guilds } = await api("/api/guilds");
  const sel = $("guilds");
  fillSelect(sel, guilds, (g) => g.id, (g) => `${g.name} (${g.id})`);
}

async function loadChannels(guildId) {
  const { channels } = await api(`/api/channels/${guildId}`);
  const sel = $("channels");
  fillSelect(sel, channels, (c) => c.id, (c) => `#${c.name} (${c.id})`);
}

$("connect").onclick = async () => {
  try {
    KEY = $("key").value.trim();
    if (!KEY) {
      setStatus("❌ Enter your dashboard key first.");
      return;
    }
    setStatus("Connecting...");
    await loadGuilds();
    const gid = $("guilds").value;
    if (gid) await loadChannels(gid);
    setStatus("✅ Connected.");
  } catch (e) {
    setStatus(`❌ ${e.message}`);
  }
};

$("guilds").onchange = async () => {
  try {
    const gid = $("guilds").value;
    if (!gid) return;
    await loadChannels(gid);
  } catch (e) {
    setStatus(`❌ ${e.message}`);
  }
};

$("sendBtn").onclick = async () => {
  const outEl = $("sendResult");
  outEl.textContent = "";
  try {
    const channelId = $("channels").value;
    const content = $("sendText").value;

    const out = await api("/api/send", {
      method: "POST",
      body: JSON.stringify({ channelId, content })
    });

    outEl.textContent = JSON.stringify(out, null, 2);

    // convenience: copy message id into edit/delete boxes
    if (out.messageId) {
      $("editId").value = out.messageId;
      $("delId").value = out.messageId;
    }
  } catch (e) {
    outEl.textContent = e.message;
  }
};

$("editBtn").onclick = async () => {
  const outEl = $("editResult");
  outEl.textContent = "";
  try {
    const channelId = $("channels").value;
    const messageId = $("editId").value.trim();
    const content = $("editText").value;

    const out = await api("/api/edit", {
      method: "POST",
      body: JSON.stringify({ channelId, messageId, content })
    });

    outEl.textContent = JSON.stringify(out, null, 2);
  } catch (e) {
    outEl.textContent = e.message;
  }
};

$("delBtn").onclick = async () => {
  const outEl = $("delResult");
  outEl.textContent = "";
  try {
    const channelId = $("channels").value;
    const messageId = $("delId").value.trim();

    const out = await api("/api/delete", {
      method: "POST",
      body: JSON.stringify({ channelId, messageId })
    });

    outEl.textContent = JSON.stringify(out, null, 2);
  } catch (e) {
    outEl.textContent = e.message;
  }
};
