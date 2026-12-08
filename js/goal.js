// 自動リセット用のタイマー管理変数
let autoResetTimer = null;

// ==========================================
// ゴールPC（HCS管理サイト）判定ロジック
// ==========================================
function handleHcsSubmit(e) {
  e.preventDefault();
  const idInputEl = document.getElementById("hcs-login-id-input");
  const pwInputEl = document.getElementById("hcs-login-password-input");
  const errorEl = document.getElementById("hcs-error-msg");

  // IDの正規化（全角英数→半角・小文字化・スペース除去）
  const normalizedId = idInputEl.value
    .trim()
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (s) => String.fromCharCode(s.charCodeAt(0) - 0xFEE0))
    .toLowerCase()
    .replace(/[\s ]+/g, "");

  // パスワードの正規化（全角英数→半角・大文字化・スペース除去）
  const normalizedPw = pwInputEl.value
    .trim()
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (s) => String.fromCharCode(s.charCodeAt(0) - 0xFEE0))
    .toUpperCase()
    .replace(/[\s ]+/g, "");

  const card = document.getElementById("hcs-card");
  const badge = document.getElementById("hcs-status-badge");

  // 既存のタイマーがあれば一旦クリア
  if (autoResetTimer) {
    clearTimeout(autoResetTimer);
  }

  // IDが "KURODA" の場合のみパスワードを判定
  if (normalizedId === "kuroda" && normalizedPw === "HCS1968FREEZE") {
    // 120%クリア（アカウント凍結・不正アクセス阻止）
    errorEl.classList.add("hidden");
    document.getElementById("hcs-login-panel").classList.add("hidden");
    document.getElementById("hcs-clear-120").classList.remove("hidden");
    card.classList.remove("alert-pulse", "border-red-500/70", "border-emerald-500");
    card.classList.add("border-amber-400");
    badge.textContent = "STATUS: ACCOUNT FROZEN (120%)";
    badge.className = "px-3 py-1 rounded-full text-xs font-mono-tech font-bold bg-amber-950 text-amber-300 border border-amber-500";

    // 1分後（60,000ミリ秒後）に自動リセット
    autoResetTimer = setTimeout(() => {
      resetHcs();
    }, 60000);

  } else if (normalizedId === "kuroda" && normalizedPw === "HCS1968FREE") {
    // 100%クリア（制限解放・依頼人の不正アクセス助長）
    errorEl.classList.add("hidden");
    document.getElementById("hcs-login-panel").classList.add("hidden");
    document.getElementById("hcs-clear-100").classList.remove("hidden");
    card.classList.remove("alert-pulse", "border-red-500/70", "border-amber-400");
    card.classList.add("border-emerald-500");
    badge.textContent = "STATUS: SYSTEM FREE (100%)";
    badge.className = "px-3 py-1 rounded-full text-xs font-mono-tech font-bold bg-emerald-950 text-emerald-400 border border-emerald-600";

    // 1分後（60,000ミリ秒後）に自動リセット
    autoResetTimer = setTimeout(() => {
      resetHcs();
    }, 45000);

  } else {
    // エラー
    errorEl.classList.remove("hidden");
  }
}

function resetHcs() {
  // 手動リセット時もタイマーを止める
  if (autoResetTimer) {
    clearTimeout(autoResetTimer);
    autoResetTimer = null;
    document.getElementById("hcs-login-password-input").type = "password";
  }

  document.getElementById("hcs-login-id-input").value = "";
  document.getElementById("hcs-login-password-input").value = "";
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
// パスワード表示切替（押している間だけ表示）
// ==========================================
window.addEventListener("DOMContentLoaded", () => {
  const pwInput = document.getElementById("hcs-login-password-input");
  const toggleBtn = document.getElementById("toggle-pw-btn");
  const eyeClosed = document.getElementById("eye-icon-closed");
  const eyeOpen = document.getElementById("eye-icon-open");

  if (!pwInput || !toggleBtn) return;

  // 表示する処理
  const showPassword = (e) => {
    e.preventDefault(); // スマホ長押し時のメニュー表示などを防止
    pwInput.type = "text";
    eyeClosed.classList.add("hidden");
    eyeOpen.classList.remove("hidden");
  };

  // 隠す処理
  const hidePassword = () => {
    pwInput.type = "password";
    eyeOpen.classList.add("hidden");
    eyeClosed.classList.remove("hidden");
  };

  // PCマウス操作（押した瞬間／離した瞬間／カーソルが外れた瞬間）
  toggleBtn.addEventListener("mousedown", showPassword);
  toggleBtn.addEventListener("mouseup", hidePassword);
  toggleBtn.addEventListener("mouseleave", hidePassword);

  // スマホ・タブレットのタッチ操作（指で触れた瞬間／離した瞬間）
  toggleBtn.addEventListener("touchstart", showPassword, { passive: false });
  toggleBtn.addEventListener("touchend", hidePassword);
  toggleBtn.addEventListener("touchcancel", hidePassword);
});