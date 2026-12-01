// 前のチャットアプリの Service Worker とキャッシュを消す
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister()));
}
if (window.caches) {
  caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)));
}

// ==========================================
// 設定・テキストデータ（本番前に部屋名等を変更可能）
// ==========================================
const GOAL_ROOM_NAME = "【PC室】"; // ★当日のゴール部屋名に書き換えてください
const GOAL_DEVICE_NAME = "【HCS管理端末（PC）】"; // ★当日の機材名に書き換えてください

const CRIMINAL_NAME = "Unknown（サイバー犯罪者）";
const CLIENT_NAME = "依頼人（システム管理者）";

const FIRST_MESSAGE = `ようこそ。私はこの学校のネットワークに侵入した者だ。
お前たちには私の正体を暴くゲームに参加してもらおう。

まずは 11:00から始まる体験授業 に参加しろ。
教室のどこかに、私に関する手がかりが「2つ」隠されている。授業の邪魔にならないよう見つけ出し、スマホで写真を撮るかメモして持ち帰れ。

※今はまだ謎を解く必要はない。解読は昼休みにゆっくりやれ。`;

// 「ヒント」と送ったときの文（進み具合で変わる）
const HINTS = {
  q1: `【ヒント：謎1】
教室で見つけた2つの資料（ブログの数字と、調査メモの五十音表）を照らし合わせてみよう。
答えは、学校の中の場所の名前だ。`,
  q2: `【ヒント：謎2】
図書室の写真のアルファベットを、逆順（A↔Z, B↔Y...）で読み解いてみよう。
答えは英語ではなく、ローマ字の日本語だ。`,
  done: `【ヒント】
もう謎はない。14:00になったら ${GOAL_ROOM_NAME} へ向かえ。`,
};

// ==========================================
// チャット状態管理
// ==========================================
const STORAGE_KEY = "oc_arg_chat_history_v2";
const PROGRESS_KEY = "oc_arg_progress_v1";

let chatHistory = [];
// どこまで解いたか（開き直しても残る）
let progress = { q1: false, q2: false, ex: false };

function loadChat() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    chatHistory = Array.isArray(saved) ? saved : [];
  } catch (e) {
    chatHistory = [];
  }
  try {
    const p = JSON.parse(localStorage.getItem(PROGRESS_KEY));
    if (p) progress = { q1: !!p.q1, q2: !!p.q2, ex: !!p.ex };
  } catch (e) { /* 読めなければ最初から */ }

  if (chatHistory.length === 0) {
    addMessage("criminal", FIRST_MESSAGE);   // 最初の1通（時刻は開いたときの時刻）
  }
  updatePhase();
  renderChat();
}

function saveChat() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(chatHistory));
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch (e) { /* 保存できなくても動く */ }
}

function resetChat() {
  if (confirm("会話履歴を初期状態に戻しますか？")) {
    chatHistory = [];
    progress = { q1: false, q2: false, ex: false };
    addMessage("criminal", FIRST_MESSAGE);
    updatePhase();
    renderChat();
  }
}

function getCurrentTimeStr() {
  const now = new Date();
  return String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
}

function addMessage(sender, text) {
  const name = sender === "criminal" ? CRIMINAL_NAME : sender === "client" ? CLIENT_NAME : "";
  chatHistory.push({ sender, name, text, time: getCurrentTimeStr() });
  saveChat();
}

// 進み具合から Phase の表示を決める（開き直しても同じ表示になる）
function updatePhase() {
  let label = "Phase 1: 潜入捜査中";
  if (progress.q2 && progress.ex) label = "Phase 3: 最終決戦待機（120%）";
  else if (progress.q2) label = "Phase 3: 最終決戦待機（100%）";
  else if (progress.q1) label = "Phase 2: 図書室捜索中";
  document.getElementById("mission-phase").textContent = label;
}

// ==========================================
// 表示（文字は textContent で入れる → HTMLとして解釈されない）
// ==========================================
function makeEl(tag, className, text) {
  const el = document.createElement(tag);
  el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function makeMessageEl(msg) {
  const isUser = msg.sender === "user";
  const wrapper = makeEl("div", "flex flex-col " + (isUser ? "items-end" : "items-start"));

  if (isUser) {
    wrapper.append(
      makeEl("div", "bg-cyan-600 text-white px-4 py-2.5 rounded-2xl rounded-tr-sm max-w-[82%] text-sm shadow whitespace-pre-line break-words", msg.text),
      makeEl("span", "text-[10px] text-slate-500 mt-1 mr-1", msg.time)
    );
  } else {
    const isCriminal = msg.sender === "criminal";
    const badgeClass = isCriminal ? "text-red-400" : "text-emerald-400";
    const bubbleClass = isCriminal
      ? "bg-slate-800/95 border border-red-900/60 text-slate-100"
      : "bg-slate-800/95 border border-emerald-800/60 text-slate-100";
    wrapper.append(
      makeEl("span", `text-[11px] font-bold ${badgeClass} mb-1 ml-1`, msg.name),
      makeEl("div", `${bubbleClass} px-4 py-3 rounded-2xl rounded-tl-sm max-w-[88%] text-sm leading-relaxed whitespace-pre-line break-words shadow`, msg.text),
      makeEl("span", "text-[10px] text-slate-500 mt-1 ml-1", msg.time)
    );
  }
  return wrapper;
}

function renderChat() {
  const container = document.getElementById("chat-messages");
  container.textContent = "";
  chatHistory.forEach((msg) => container.appendChild(makeMessageEl(msg)));
  container.scrollTop = container.scrollHeight;
}

// 新しい1通だけを、アニメーションつきで足す
function appendMessage(sender, text) {
  addMessage(sender, text);
  const container = document.getElementById("chat-messages");
  const el = makeMessageEl(chatHistory[chatHistory.length - 1]);
  el.classList.add("msg-animate");
  container.appendChild(el);
  container.scrollTop = container.scrollHeight;
}

// ==========================================
// キーワード正誤判定ロジック（昼休み謎1・謎2・EX）
// ==========================================
// 全角→半角、英字→小文字、カタカナ→ひらがな、スペースを消す
function normalizeText(text) {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

function has(text, words) {
  return words.some((w) => text.includes(w));
}

// ローマ字の書き方のちがいをそろえる（sh/sy→s、tsu→tu、nn→n）
// 例：toshoshitsu / tosyositu → tosositu、haninntaiho → hanintaiho
function looseRomaji(text) {
  return text
    .replace(/sh|sy/g, "s")
    .replace(/tsu/g, "tu")
    .replace(/n+/g, "n");
}

function makeReply(rawText) {
  const t = normalizeText(rawText);
  const r = looseRomaji(t);
  const isQ2 = has(t, ["はんにんたいほ", "犯人逮捕"]) || r.includes("hanintaiho");
  const isEx = has(t, ["しんそう", "真相"]) || r.includes("sinso");

  // 1. 120%コマンド（HANNIN TAIHO SHINSOU）
  if (isQ2 && isEx) {
    progress.q2 = true;
    progress.ex = true;
    return `【特殊コマンド検知：120%ルート確定】
……なんだと？ 君は隠された裏の暗号（SHINSOU）まで解き明かしたのか！

システムロックが解除される 14:00 まで、まずは午後のプログラムに参加して待機してくれ。
14:00になったら ${GOAL_ROOM_NAME} へ向かえ。そこにある ${GOAL_DEVICE_NAME} のHCS管理画面に「HANNIN TAIHO SHINSOU」を入力すれば、事件のすべての真相が暴かれる！`;
  }

  // 2. 謎2（100%最終コマンド：HANNIN TAIHO）
  if (isQ2) {
    progress.q2 = true;
    let text = `【最終コマンド受理：100%クリア条件達成】
見事だ！犯人を逮捕するためのコマンド「HANNIN TAIHO」が判明した。

ただし、犯人のロックが解除される 14:00 まではまだ実行できない。
まずは午後のプログラムに参加して待機してくれ。

14:00になったら ${GOAL_ROOM_NAME} へ向かえ。
そこに用意された ${GOAL_DEVICE_NAME} のHCS管理サイトに今のコマンドを入力して犯人を追い詰めるんだ！（※新たな謎解きはないから安心して向かってくれ）`;
    if (progress.ex) {
      text += `

……待て。君は裏の暗号（SHINSOU）も解いていたな。ゴールでは「HANNIN TAIHO SHINSOU」と続けて入力してみろ。`;
    }
    return text;
  }

  // 3. 謎EX（SHINSOU）だけ
  if (isEx) {
    progress.ex = true;
    if (progress.q2) {
      return `【隠しキーワード検知：SHINSOU】
それは裏の暗号の答えだな！
表の最終コマンド（HANNIN TAIHO）の後ろに続けて「HANNIN TAIHO SHINSOU」とゴールで入力すると、120%クリア（真相エンド）になるぞ！`;
    }
    // 謎2がまだなら、謎2の答えは教えない
    return `【隠しキーワード検知：SHINSOU】
それは裏の暗号の答えだな！ よく見つけた。
この言葉を覚えておけ。表の暗号（最終コマンド）が解けたら、その後ろに続けて使うことになる。`;
  }

  // 4. 謎1（としょしつ / 図書室）
  if (has(t, ["としょしつ", "図書室"]) || r.includes("tosositu")) {
    progress.q1 = true;
    return `【認証成功：謎1クリア】
よく解読した！座標が示していたのは「図書室」だ。

昼休みのうちに図書室へ向かい、隠された写真や掲示物を探してくれ。
見つけたら、そこに書かれた暗号を解読し、導き出された「最終コマンド」をこのチャットに送信しろ。`;
  }

  // 5. ヒント（進み具合に合わせて出す）
  if (has(t, ["ひんと", "hint", "わから", "分から", "助けて", "たすけて"])) {
    if (!progress.q1) return HINTS.q1;
    if (!progress.q2) return HINTS.q2;
    return HINTS.done;
  }

  // 6. 不正解時の応答（解き方は出さない）
  return `【エラー】「${rawText}」は有効な場所名またはコマンドではないようだ。
行き詰まったら「ヒント」と送信してくれ。`;
}

function handleChatSubmit(e) {
  e.preventDefault();
  const inputEl = document.getElementById("chat-input");
  const rawText = inputEl.value.trim();
  if (!rawText) return;
  inputEl.value = "";

  appendMessage("user", rawText);

  setTimeout(() => {
    const replyText = makeReply(rawText);
    appendMessage("client", replyText);
    updatePhase();
  }, 350);
}

// ==========================================
// ゴールPC（HCS管理サイト）判定ロジック
// ==========================================
function handleHcsSubmit(e) {
  e.preventDefault();
  const inputEl = document.getElementById("hcs-command-input");
  const errorEl = document.getElementById("hcs-error-msg");
  const normalized = inputEl.value.normalize("NFKC").toUpperCase().replace(/\s+/g, "");

  const card = document.getElementById("hcs-card");
  const badge = document.getElementById("hcs-status-badge");

  if (normalized === "HANNINTAIHOSHINSOU" || normalized === "HANNINTAIHOSINSOU") {
    // 120%クリア
    errorEl.classList.add("hidden");
    document.getElementById("hcs-login-panel").classList.add("hidden");
    document.getElementById("hcs-clear-120").classList.remove("hidden");
    card.classList.remove("alert-pulse", "border-red-500/70");
    card.classList.add("border-amber-400");
    badge.textContent = "STATUS: 120% UNLOCKED";
    badge.className = "px-3 py-1 rounded-full text-xs font-mono-tech font-bold bg-amber-950 text-amber-300 border border-amber-500";
  } else if (normalized === "HANNINTAIHO") {
    // 100%クリア
    errorEl.classList.add("hidden");
    document.getElementById("hcs-login-panel").classList.add("hidden");
    document.getElementById("hcs-clear-100").classList.remove("hidden");
    card.classList.remove("alert-pulse", "border-red-500/70");
    card.classList.add("border-emerald-500");
    badge.textContent = "STATUS: UNLOCKED";
    badge.className = "px-3 py-1 rounded-full text-xs font-mono-tech font-bold bg-emerald-950 text-emerald-400 border border-emerald-600";
  } else {
    // エラー
    errorEl.classList.remove("hidden");
  }
}

function resetHcs() {
  document.getElementById("hcs-command-input").value = "";
  document.getElementById("hcs-error-msg").classList.add("hidden");
  document.getElementById("hcs-login-panel").classList.remove("hidden");
  document.getElementById("hcs-clear-100").classList.add("hidden");
  document.getElementById("hcs-clear-120").classList.add("hidden");

  const card = document.getElementById("hcs-card");
  const badge = document.getElementById("hcs-status-badge");
  card.classList.add("alert-pulse", "border-red-500/70");
  card.classList.remove("border-emerald-500", "border-amber-400");
  badge.textContent = "STATUS: LOCKED";
  badge.className = "px-3 py-1 rounded-full text-xs font-mono-tech font-bold bg-red-950 text-red-400 border border-red-700";
}

// ==========================================
// 画面モード切替（URLパラメータ対応）
// ?mode=hcs → ゴールPC画面
// ?staff    → 上のバーに切替ボタンを出す（運営・テスト用）
// ==========================================
function switchMode(mode) {
  const chatView = document.getElementById("view-chat");
  const hcsView = document.getElementById("view-hcs");
  const tabChat = document.getElementById("tab-chat");
  const tabHcs = document.getElementById("tab-hcs");

  if (mode === "hcs") {
    chatView.classList.add("hidden");
    hcsView.classList.remove("hidden");
    tabHcs.className = "px-3 py-1 rounded text-xs font-bold transition bg-red-600 text-white";
    tabChat.className = "px-3 py-1 rounded text-xs font-bold transition text-slate-400 hover:text-white";
  } else {
    hcsView.classList.add("hidden");
    chatView.classList.remove("hidden");
    tabChat.className = "px-3 py-1 rounded text-xs font-bold transition bg-cyan-600 text-white";
    tabHcs.className = "px-3 py-1 rounded text-xs font-bold transition text-slate-400 hover:text-white";
  }
}

// 初期化実行
window.addEventListener("DOMContentLoaded", () => {
  loadChat();
  const params = new URLSearchParams(window.location.search);
  if (params.has("staff")) {
    document.getElementById("mode-bar").classList.remove("hidden");
  }
  switchMode(params.get("mode") === "hcs" ? "hcs" : "chat");
});