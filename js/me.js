// PWA: Service Worker を登録する（オフラインでも開けるようにする）
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(console.error);
  });
}

// ==========================================
// 設定・テキストデータ（本番前に変更する）
// ==========================================
const GOAL_ROOM_NAME = "【PC室】"; // ★当日のゴール部屋名に書き換えてください
const GOAL_DEVICE_NAME = "【HCS管理端末（PC）】"; // ★当日の機材名に書き換えてください

// ★謎の答え（まだ仮）。決まったらここだけ書き換える
// ・ひらがな/カタカナ、全角/半角、大文字/小文字、スペース、ローマ字の書き方（shi/si など）のちがいは気にしなくてよい
// ・1つの答えに、書き方を何通りでも並べられる
const ANSWER_ID = ["TOSHOSHITSU", "としょしつ", "図書室"]; // 謎1の答え＝ID（仮）
const ANSWER_PASSWORD = ["HANNIN TAIHO", "はんにんたいほ", "犯人逮捕"]; // 謎2の答え＝パスワード（仮）
const ANSWER_EX = ["SHINSOU", "しんそう", "真相"]; // 謎EX（120%用）の答え（仮）

// チャットに表示する答え（ゴールで入力してもらう形）
const SHOW_ID = "TOSHOSHITSU"; // 仮
const SHOW_PASSWORD = "HANNIN TAIHO"; // 仮
const SHOW_EX = "SHINSOU"; // 仮

const CLIENT_NAME = "Unknown";

const FIRST_MESSAGE = `……突然すまない。君に頼みたいことがある。

実は先日、私の仲間が消息不明になってしまった。
最後の連絡では "IDを見つけた" とだけ言っていた。

仲間の代わりに、その "ID" を探してほしい。

手がかりは、11:00から始まる体験授業の教室に残されているはず。
授業の邪魔にならないように探し出してほしい。

※今はまだ解かなくていい。解読は昼休みにゆっくりやってくれ。`;

// 「ヒント」と送ったときの文（進み具合で変わる）（仮）
const HINTS = {
  q1: `【ヒント：謎1】
教室で見つけた2つの資料を照らし合わせてみてくれ。
そこから浮かび上がる言葉が、仲間の見つけたIDだ。`,
  q2: `【ヒント：謎2】
次はパスワードだ。IDの手がかりの先に、もう1つ暗号が残されているはずだ。`,
  done: `【ヒント】
IDとパスワードはそろった。14:00になったら ${GOAL_ROOM_NAME} へ向かってくれ。`,
};

// ==========================================
// チャット状態管理
// ==========================================
const STORAGE_KEY = "oc_arg_chat_history_v3";   // 話の筋を変えたので、前の会話は使わない
const PROGRESS_KEY = "oc_arg_progress_v2";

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
    addMessage("client", FIRST_MESSAGE);   // 最初の1通（時刻は開いたときの時刻）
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
    addMessage("client", FIRST_MESSAGE);
    updatePhase();
    renderChat();
  }
}

function getCurrentTimeStr() {
  const now = new Date();
  return String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
}

function addMessage(sender, text) {
  const name = sender === "client" ? CLIENT_NAME : "";
  chatHistory.push({ sender, name, text, time: getCurrentTimeStr() });
  saveChat();
}

// 進み具合から Phase の表示を決める（開き直しても同じ表示になる）
function updatePhase() {
  let label = "Phase 1: ID捜索中";
  if (progress.q1 && progress.q2 && progress.ex) label = "Phase 3: ログイン待機（120%）";
  else if (progress.q1 && progress.q2) label = "Phase 3: ログイン待機（100%）";
  else if (progress.q1) label = "Phase 2: パスワード捜索中";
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
  // 見た目は css/style.css の .msg--user / .msg--client で決まる
  const wrapper = makeEl("div", `msg msg--${msg.sender}`);
  if (msg.sender !== "user") {
    wrapper.append(makeEl("span", "msg-name", msg.name));
  }
  wrapper.append(
    makeEl("div", "msg-bubble", msg.text),
    makeEl("span", "msg-time", msg.time)
  );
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

// 送られた文に、答えのどれかが入っているか
function matches(t, answers) {
  const r = looseRomaji(t);
  return answers.some((a) => {
    const n = normalizeText(a);
    return t.includes(n) || r.includes(looseRomaji(n));
  });
}

function makeReply(rawText) {
  const t = normalizeText(rawText);
  const isQ2 = matches(t, ANSWER_PASSWORD);
  const isEx = matches(t, ANSWER_EX);

  // 1. パスワード＋謎EX（120%）
  if (isQ2 && isEx) {
    progress.q2 = true;
    progress.ex = true;
    // IDがまだなら、IDは教えない
    const idText = progress.q1 ? `ID「${SHOW_ID}」と、` : "IDと、";
    let text = `【特殊キーワード検知：120%ルート確定】
……驚いた。隠された裏の暗号（${SHOW_EX}）まで解き明かしたのか。

14:00になったら ${GOAL_ROOM_NAME} へ向かってくれ。
${GOAL_DEVICE_NAME} で、${idText}パスワードの後ろに「${SHOW_EX}」を続けて入力すれば、すべての真相が分かるはずだ。`;
    if (!progress.q1) {
      text += `

……ただ、IDがまだ分かっていない。教室の手がかりも解いてくれ。`;
    }
    return text;
  }

  // 2. 謎2（パスワード）
  if (isQ2) {
    progress.q2 = true;
    let text = `【パスワード取得：100%クリア条件達成】
見事だ！ パスワード「${SHOW_PASSWORD}」を手に入れた。
${progress.q1 ? "これでIDとパスワードがそろった。" : "あとはIDだ。教室の手がかりも解いてくれ。"}

ただし、ログインできるのは 14:00 からだ。
それまでは午後のプログラムに参加して待っていてくれ。

14:00になったら ${GOAL_ROOM_NAME} へ向かい、${GOAL_DEVICE_NAME} でログインしてくれ。（※新たな謎解きはない。安心して向かってくれ）`;
    if (progress.ex) {
      text += `

……待て。君は裏の暗号（${SHOW_EX}）も解いていたな。ゴールでは、パスワードの後ろに続けて入力してみてくれ。`;
    }
    return text;
  }

  // 3. 謎EXだけ
  if (isEx) {
    progress.ex = true;
    if (progress.q2) {
      return `【隠しキーワード検知：${SHOW_EX}】
それは裏の暗号の答えだな！
ゴールで、パスワード「${SHOW_PASSWORD}」の後ろに続けて「${SHOW_EX}」と入力すると、120%クリア（真相エンド）になるはずだ。`;
    }
    // パスワードがまだなら、パスワードは教えない
    return `【隠しキーワード検知：${SHOW_EX}】
それは裏の暗号の答えだな！ よく見つけた。
この言葉を覚えておいてくれ。パスワードが分かったら、その後ろに続けて使うことになる。`;
  }

  // 4. 謎1（ID）
  if (matches(t, ANSWER_ID)) {
    progress.q1 = true;
    return `【ID取得：謎1クリア】
よく解読してくれた！ 仲間が見つけたIDは「${SHOW_ID}」だ。

次はパスワードだ。昼休みのうちに、残りの手がかりを探してくれ。
パスワードが分かったら、このチャットに送ってほしい。`;
  }

  // 5. 不正解時の応答（解き方は出さない）
  return `【エラー】「${rawText}」は、IDでもパスワードでもないようだ。
行き詰まったら「ヒント」と送ってくれ。`;
}

// ==========================================
// ヒント（モーダル／ヒント画面）
// ==========================================
const HINT_WORDS = ["ひんと", "hint", "わから", "分から", "助けて", "たすけて"];

// 答えのつもりで送った文は、ヒントの依頼として扱わない
function isHintRequest(rawText) {
  const t = normalizeText(rawText);
  const isAnswer = matches(t, ANSWER_ID) || matches(t, ANSWER_PASSWORD) || matches(t, ANSWER_EX);
  return !isAnswer && has(t, HINT_WORDS);
}

// 1行目が【…】なら見出し、残りを本文にする
function splitHint(text) {
  const lines = text.split("\n");
  if (lines[0].startsWith("【")) {
    return { title: lines[0].replace(/[【】]/g, ""), body: lines.slice(1).join("\n") };
  }
  return { title: "ヒント", body: text };
}

// いまの進み具合で見せるヒント
function currentHintKey() {
  if (!progress.q1) return "q1";
  if (!progress.q2) return "q2";
  return "done";
}

function openHintModal() {
  const hint = splitHint(HINTS[currentHintKey()]);
  document.getElementById("hint-modal-title").textContent = "💡 " + hint.title;
  document.getElementById("hint-modal-body").textContent = hint.body;
  document.getElementById("hint-modal").classList.remove("hidden");
  document.getElementById("hint-modal-close").focus();
}
function closeHintModal() {
  document.getElementById("hint-modal").classList.add("hidden");
}
function openHintPageFromModal() {
  closeHintModal();
  showPage("hint");
}

// ヒント画面のカード（解けるまでは鍵つき）
const HINT_CARDS = [
  { key: "q1",   label: "謎1",     isOpen: () => true,                       lockText: "" },
  { key: "q2",   label: "謎2",     isOpen: () => progress.q1,                lockText: "謎1を解くと見られます" },
  { key: "done", label: "ゴールへ", isOpen: () => progress.q1 && progress.q2, lockText: "IDとパスワードがそろうと見られます" },
];

function renderHints() {
  const list = document.getElementById("hint-list");
  list.textContent = "";
  HINT_CARDS.forEach((card) => {
    const open = card.isOpen();
    const el = makeEl("section", "hint-card" + (open ? "" : " is-locked"));
    el.append(makeEl("h2", "hint-card-title", (open ? "" : "🔒 ") + card.label));
    el.append(makeEl("p", "hint-card-body", open ? splitHint(HINTS[card.key]).body : card.lockText));
    list.appendChild(el);
  });
}

// ==========================================
// ハンバーガーメニュー
// ==========================================
function openMenu() {
  document.getElementById("menu").classList.remove("hidden");
  document.getElementById("menu-backdrop").classList.remove("hidden");
  document.getElementById("menu-btn").setAttribute("aria-expanded", "true");
}
function closeMenu() {
  document.getElementById("menu").classList.add("hidden");
  document.getElementById("menu-backdrop").classList.add("hidden");
  document.getElementById("menu-btn").setAttribute("aria-expanded", "false");
}
function toggleMenu() {
  document.getElementById("menu").classList.contains("hidden") ? openMenu() : closeMenu();
}

// "chat"（チャット） / "hint"（ヒント）
function showPage(page) {
  currentPage = page;
  closeMenu();
  applyView();
}

function handleChatSubmit(e) {
  e.preventDefault();
  const inputEl = document.getElementById("chat-input");
  const rawText = inputEl.value.trim();
  if (!rawText) return;
  inputEl.value = "";

  // 「ヒント」と送ったときは、チャットには残さず、モーダルで見せる
  if (isHintRequest(rawText)) {
    inputEl.blur();
    openHintModal();
    return;
  }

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

  if (normalized === "HANNINTAIHOSHINSOU" || normalized === "HANNINTAIHOSINSOU") {
    showHcsResult("true");   // 120%クリア
  } else if (normalized === "HANNINTAIHO") {
    showHcsResult("clear");  // 100%クリア
  } else {
    errorEl.classList.remove("hidden");  // エラー
  }
}

// state: "locked"（入力前） / "clear"（100%） / "true"（120%）
// 色は css/style.css の .is-locked / .is-clear / .is-true で決まる
function showHcsResult(state) {
  const card = document.getElementById("hcs-card");
  const badge = document.getElementById("hcs-status-badge");
  const labels = { locked: "STATUS: LOCKED", clear: "STATUS: UNLOCKED", true: "STATUS: 120% UNLOCKED" };

  document.getElementById("hcs-error-msg").classList.add("hidden");
  document.getElementById("hcs-login-panel").classList.toggle("hidden", state !== "locked");
  document.getElementById("hcs-clear-100").classList.toggle("hidden", state !== "clear");
  document.getElementById("hcs-clear-120").classList.toggle("hidden", state !== "true");

  card.className = `hcs-card is-${state}`;
  badge.className = `status-badge mono is-${state}`;
  badge.textContent = labels[state];
}

function resetHcs() {
  document.getElementById("hcs-command-input").value = "";
  showHcsResult("locked");
}

// ==========================================
// 画面モード切替（URLパラメータ対応）
// ?mode=hcs → ゴールPC画面
// ?staff    → 上のバーに切替ボタンを出す（運営・テスト用）
// ==========================================
let currentMode = "chat";   // "chat"（参加者スマホ） / "hcs"（ゴールPC）
let currentPage = "chat";   // currentMode が chat のときの、チャット / ヒント

function applyView() {
  const isHcs = currentMode === "hcs";
  const isChat = !isHcs && currentPage === "chat";
  const isHint = !isHcs && currentPage === "hint";

  document.getElementById("view-chat").classList.toggle("hidden", !isChat);
  document.getElementById("view-hint").classList.toggle("hidden", !isHint);
  document.getElementById("view-hcs").classList.toggle("hidden", !isHcs);
  document.getElementById("menu-btn").classList.toggle("hidden", isHcs);
  document.getElementById("tab-chat").classList.toggle("is-active", !isHcs);
  document.getElementById("tab-hcs").classList.toggle("is-active", isHcs);
  document.getElementById("menu-item-chat").classList.toggle("is-active", currentPage === "chat");
  document.getElementById("menu-item-hint").classList.toggle("is-active", currentPage === "hint");

  if (isHint) renderHints();
  if (isChat) {
    const box = document.getElementById("chat-messages");
    box.scrollTop = box.scrollHeight;
  }
}

function switchMode(mode) {
  currentMode = mode === "hcs" ? "hcs" : "chat";
  closeMenu();
  closeHintModal();
  applyView();
}

// 初期化実行
window.addEventListener("DOMContentLoaded", () => {
  loadChat();
  const params = new URLSearchParams(window.location.search);
  if (params.has("staff")) {
    document.getElementById("mode-bar").classList.remove("hidden");
  }
  switchMode(params.get("mode") === "hcs" ? "hcs" : "chat");

  document.getElementById("menu-btn").addEventListener("click", toggleMenu);

  // モーダルの外側を押したら閉じる／Escで閉じる
  document.getElementById("hint-modal").addEventListener("click", (e) => {
    if (e.target.id === "hint-modal") closeHintModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { closeHintModal(); closeMenu(); }
  });
});