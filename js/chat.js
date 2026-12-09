// PWA: Service Worker を登録する（オフラインでも開けるようにする）
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(console.error);
  });
}

// ==========================================
// 設定・テキストデータ（本番前に変更する）
// ==========================================
const GOAL_ROOM_NAME = "PC室"; // ★当日のゴール部屋名に書き換えてください
const GOAL_DEVICE_NAME = "HCS管理端末"; // ★当日の機材名に書き換えてください

// ★金庫の暗証番号（仮）。本番の番号が決まったらここだけ書き換える
const SAFE_CODE = "1234";

// ★最初に送る URL（仮）。本番の URL が決まったらここだけ書き換える
const FIRST_URL = "https://example.com";

// ★謎の答え。決まったらここだけ書き換える
// ・ひらがな/カタカナ、全角/半角、大文字/小文字、スペース、ローマ字の書き方（shi/si など）のちがいは気にしなくてよい
// ・1つの答えに、書き方を何通りでも並べられる
const ANSWER_ROOM = ["TOSHOSHITSU", "としょしつ", "図書室"]; // 最初の暗号の答え（図書室へ向かわせる）
const ANSWER_ID = ["KURODA", "くろだ", "黒田"];              // ID（金庫に平文で書かれている。ゴール画面と同じ）
const ANSWER_COMMAND = ["HCS1968FREE"];                      // コマンド（金庫の暗号文の答え。ゴール画面と同じ）

// チャットに表示する答え（ゴールで入力してもらう形）
const SHOW_ID = "KURODA";
const SHOW_COMMAND = "HCS1968FREE";

const CLIENT_NAME = "Unknown";

// 最初に送るメッセージ（上から順に、Unknown が1通ずつ送る）
const FIRST_MESSAGES = [
`……突然すまない。君に頼みたいことがある。

実は先日、私の仲間が消息不明になってしまった。
最後の連絡では、とある "サイト" のことだけ伝えられた。

仲間の代わりに、その "サイト" から答えを探してほしい。
これが、消えた仲間が残した "URL" だ。`,
FIRST_URL,
`体験授業の教室の中にある展示物を、よく観察してくれ。何かヒントがあるかもしれない。

答えがわかったら、私に送信してほしい。`
];

// ==========================================
// チャット状態管理
// ==========================================
const STORAGE_KEY = "oc_arg_chat_history_v4";   // 話の筋を変えたので、前の会話は使わない
const PROGRESS_KEY = "oc_arg_progress_v3";

let chatHistory = [];
// どこまで解いたか（開き直しても残る）
let progress = { room: false, id: false, cmd: false };

function loadChat() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    chatHistory = Array.isArray(saved) ? saved : [];
  } catch (e) {
    chatHistory = [];
  }
  try {
    const p = JSON.parse(localStorage.getItem(PROGRESS_KEY));
    if (p) progress = { room: !!p.room, id: !!p.id, cmd: !!p.cmd };
  } catch (e) { /* 読めなければ最初から */ }

  if (chatHistory.length === 0) {
    addFirstMessages();   // 最初のメッセージ（時刻は開いたときの時刻）
  }
  updatePhase();
  renderChat();
}

function addFirstMessages() {
  FIRST_MESSAGES.forEach((text) => addMessage("client", text));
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
    progress = { room: false, id: false, cmd: false };
    addFirstMessages();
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
  let label = "Phase 1: 暗号解読中";
  if (progress.id && progress.cmd) label = "Phase 3: ログイン待機";
  else if (progress.room || progress.id || progress.cmd) label = "Phase 2: 金庫調査中";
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

// 文中の URL は、タップで開けるリンクにする（textContent / createElement だけで作るので安全）
function makeBubble(text) {
  const bubble = makeEl("div", "msg-bubble");
  text.split(/(https?:\/\/[^\s]+)/g).forEach((part) => {
    if (/^https?:\/\//.test(part)) {
      const a = makeEl("a", "msg-link", part);
      a.href = part;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.style.color = "inherit";
      a.style.textDecoration = "underline";
      a.style.wordBreak = "break-all";
      bubble.appendChild(a);
    } else if (part) {
      bubble.appendChild(document.createTextNode(part));
    }
  });
  return bubble;
}

function makeMessageEl(msg) {
  // 見た目は css/style.css の .msg--user / .msg--client で決まる
  const wrapper = makeEl("div", `msg msg--${msg.sender}`);
  if (msg.sender !== "user") {
    wrapper.append(makeEl("span", "msg-name", msg.name));
  }
  wrapper.append(
    makeBubble(msg.text),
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
// キーワード正誤判定ロジック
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

// 送られた文に、言葉のどれかが入っているか（会話の返事用）
function hasWord(t, words) {
  return words.some((w) => t.includes(normalizeText(w)));
}

function makeReply(rawText) {
  const t = normalizeText(rawText);
  const hitId = matches(t, ANSWER_ID);
  const hitCmd = matches(t, ANSWER_COMMAND);

  // 1. ID・コマンド（どちらを先に送ってもよい）
  if (hitId || hitCmd) {
    if (hitId) progress.id = true;
    if (hitCmd) progress.cmd = true;

    // 両方そろった
    if (progress.id && progress.cmd) {
      return `見事だ。IDとコマンドがそろった。
これで、仲間のアカウントにログインできる。
${GOAL_ROOM_NAME} へ向かい、${GOAL_DEVICE_NAME} でログインしてくれ。
ID：${SHOW_ID}
コマンド：${SHOW_COMMAND}
を入力すれば、すべてが終わる。`;
    }
    // IDだけ
    if (progress.id) {
      return `「${SHOW_ID}」……それが仲間のアカウント名か。よくやった。
あとはコマンドだ。金庫の中の暗号文を、解いてみてくれ。`;
    }
    // コマンドだけ
    return `「${SHOW_COMMAND}」……これが暗号の答え、コマンドか。見事だ。
あとはIDだ。金庫の中に、仲間のアカウント名が書かれているはずだ。`;
  }

  // 2. 最初の暗号（図書室）
  if (matches(t, ANSWER_ROOM)) {
    progress.room = true;
    return `おお、それが暗号の答えか。
では、これから図書室に向かってほしい。

確か、図書室の前に金庫があったはずだ。
私たちが共有している暗証番号は、これだ：${SAFE_CODE}
開けて、中を確認してくれ。

中には、仲間のIDと、暗号文が入っているはずだ。
暗号の答えが、コマンドになる。
解けないときは、金庫の周りも確認してくれ。`;
  }

  const done = progress.id && progress.cmd;

  // 3. ゴールの場所・ログイン
  if (hasWord(t, ["PC室", "ログイン", "ゴール", "どこにいけば", "どこへいけば", "どこに行け"])) {
    if (done) {
      return `${GOAL_ROOM_NAME} の ${GOAL_DEVICE_NAME} だ。
ID：${SHOW_ID}
コマンド：${SHOW_COMMAND}
を入力してくれ。`;
    }
    return `その話は、あとだ。まず、IDとコマンドを見つけてくれ。`;
  }

  // 4. 金庫が開かない
  if (hasWord(t, ["開かない", "あかない", "開けられない", "暗証番号", "番号"])) {
    return `暗証番号は ${SAFE_CODE} だ。ダイヤルを、もう一度ゆっくり回してみてくれ。`;
  }

  // 5. 金庫が開いた
  if (hasWord(t, ["開いた", "あいた", "開きました", "あきました", "開けた", "開けました"])) {
    return `そうか、開いたか。中には何があった？
IDと暗号文があれば、IDは私に教えてほしい。暗号は、解けたら答えを送ってくれ。`;
  }

  // 6. わからない・ヒント（進み具合で返事が変わる）
  if (hasWord(t, ["助けて", "たすけて", "わからない", "わかんない", "分からない", "ヒント", "むずかしい", "難しい", "解けない", "とけない", "暗号"])) {
    if (done) {
      return `もう、IDもコマンドもそろっているぞ。
${GOAL_ROOM_NAME} の ${GOAL_DEVICE_NAME} で入力してくれ。`;
    }
    if (progress.id) {
      return `あとはコマンドだ。暗号が解けないなら、金庫の周りにヒントがないか確認してくれ。`;
    }
    if (progress.cmd) {
      return `あとはIDだ。金庫の中に、仲間のアカウント名が書かれているはずだ。`;
    }
    if (progress.room) {
      return `暗号が解けないのか。焦らなくていい。
金庫の周りに、ヒントがないか確認してくれ。`;
    }
    return `焦らなくていい。体験授業の教室の展示物を、もう一度よく見てくれ。
答えは、ある場所の名前だ。`;
  }

  // 7. サイト・URL
  if (hasWord(t, ["サイト", "URL", "見つからない", "どこ"])) {
    return `仲間が残した URL は、さっき君に送ったものだ。
そのサイトの中に、答えがあるはずだ。

解けないときは、体験授業の教室の展示物を観察してくれ。問題を解くヒントになるかもしれない。`;
  }

  // 8. 仲間のこと
  if (hasWord(t, ["仲間", "なかま", "どうなった", "無事", "ぶじ", "消息", "しょうそく"])) {
    return `わからない。最後の連絡から、もう何日も音沙汰がないんだ。
だから、君に頼むしかなかった。`;
  }

  // 9. 相手は誰か
  if (hasWord(t, ["誰", "だれ", "あなたは", "何者", "なにもの", "名前", "なまえ"])) {
    return `私は、消えた仲間の知り合いだ。くわしいことは、まだ話せない。
今は、仲間が残した手がかりを探してほしい。`;
  }

  // 10. なぜ私か
  if (hasWord(t, ["なんで", "どうして", "なぜ", "私が", "わたしが", "僕が", "ぼくが", "俺が", "おれが"])) {
    return `私が直接動くと、疑われる。外の人間にしか頼めないんだ。
君なら、きっと見つけられると思っている。`;
  }

  // 11. 疑い・不安
  if (hasWord(t, ["怪しい", "あやしい", "嘘", "うそ", "怖い", "こわい", "やめたい", "やめる", "帰る"])) {
    return `……疑うのも無理はない。だが、今は君にしか頼めないんだ。
無理は言わない。ただ、もう少しだけ力を貸してほしい。`;
  }

  // 12. お礼
  if (hasWord(t, ["ありがとう", "ありがと", "感謝", "かんしゃ", "サンキュ"])) {
    return `こちらこそ、助かる。あと少しだ、頼んだぞ。`;
  }

  // 13. あいさつ
  if (hasWord(t, ["こんにちは", "こんばんは", "おはよう", "はじめまして", "初めまして", "やあ", "もしもし", "hello"])) {
    return `……ああ、来てくれたか。急に頼んですまない。
答えがわかったら、私に送ってほしい。`;
  }

  // 14. 「わかりました」などの返事
  if (t === "ok" || hasWord(t, ["わかりました", "分かりました", "わかった", "分かった", "了解", "りょうかい", "りょーかい", "承知", "おっけ", "おけ", "はーい", "はい"])) {
    if (done) {
      return `頼んだ。`;
    }
    if (progress.room) {
      return `ああ、頼んだぞ。金庫の中身がわかったら、教えてくれ。`;
    }
    return `ああ、頼んだ。何かわかったら、私に送ってくれ。`;
  }

  // 15. どれでもないとき（解き方は出さない）
  return `……すまない、よくわからなかった。もう一度、送ってくれ。`;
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

// 初期化実行
window.addEventListener("DOMContentLoaded", () => {
  loadChat();
});
