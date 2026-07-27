function hash(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h) + str.charCodeAt(i);
  }
  return "x" + (h >>> 0).toString(16);
}

const BANK_ACC = "syedusman123";
const BANK_PASS = "syedu2";
const KEY = "bank_system_v1";

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

function save(data) {
  localStorage.setItem(KEY, JSON.stringify(data));
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function init() {
  const data = load();
  if (!data[BANK_ACC]) {
    data[BANK_ACC] = {
      name: "Bank Staff",
      acc: BANK_ACC,
      pass: hash(BANK_PASS),
      bal: 100000,
      isBank: true,
      day: today(),
      used: 0,
      tx: []
    };
    save(data);
  }
}
init();

function money(n) {
  return "$" + Number(n).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function msg(id, text, type) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.className = "message " + type;
  setTimeout(() => el.className = "message", 4000);
}

function getCurrentUser() {
  return sessionStorage.getItem("currentUser");
}

function setCurrentUser(acc) {
  sessionStorage.setItem("currentUser", acc);
}

function clearCurrentUser() {
  sessionStorage.removeItem("currentUser");
}

function exportData() {
  const data = load();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "bank-data.json";
  a.click();
  URL.revokeObjectURL(url);
  alert("Data exported!\nFile: bank-data.json\nSend this file to your other device.");
}

function importData(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const data = JSON.parse(e.target.result);
      if (!data[BANK_ACC]) {
        alert("Invalid file!");
        return;
      }
      if (confirm("Replace all current data with imported data?")) {
        save(data);
        alert("Data imported successfully! Refreshing...");
        location.reload();
      }
    } catch (err) {
      alert("Error reading file.");
    }
  };
  reader.readAsText(file);
  event.target.value = "";
}

function login() {
  init();
  const acc = document.getElementById("login-acc").value.trim();
  const pass = document.getElementById("login-pass").value;
  const data = load();
  const user = data[acc];

  if (!user) {
    alert("Account not found.\nContact bank staff to open an account.");
    return;
  }
  if (user.pass !== hash(pass)) {
    alert("Incorrect password");
    return;
  }

  setCurrentUser(acc);

  if (user.isBank) {
    window.location.href = "bank.html";
  } else {
    window.location.href = "user.html";
  }
}

function logout() {
  clearCurrentUser();
  window.location.href = "index.html";
}

function checkUserAuth() {
  const acc = getCurrentUser();
  if (!acc) {
    window.location.href = "index.html";
    return null;
  }
  const data = load();
  const user = data[acc];
  if (!user || user.isBank) {
    window.location.href = "index.html";
    return null;
  }
  return user;
}

function updateUser() {
  const user = checkUserAuth();
  if (!user) return;

  const data = load();
  let u = data[user.acc];
  if (u.day !== today()) {
    u.day = today();
    u.used = 0;
  }
  data[user.acc] = u;
  save(data);

  document.getElementById("user-welcome").textContent = "Welcome, " + u.name;
  document.getElementById("user-acc").textContent = u.acc;
  document.getElementById("user-name").textContent = u.name;
  document.getElementById("user-balance").textContent = money(u.bal);
  document.getElementById("used-today").textContent = money(u.used);
  document.getElementById("remain-today").textContent = money(Math.max(0, 50000 - u.used));
  renderHistory("user-history", u.tx);
}

function transfer() {
  const user = checkUserAuth();
  if (!user) return;

  const to = document.getElementById("to-acc").value.trim();
  const amt = parseFloat(document.getElementById("amount").value);
  const pass = document.getElementById("user-pass").value;

  if (!to || !amt || amt <= 0) return msg("user-msg", "Enter valid details", "error");
  if (amt > 10000) return msg("user-msg", "Maximum $10,000 per transfer", "error");
  if (!pass) return msg("user-msg", "Password required", "error");

  const data = load();
  let sender = data[user.acc];
  if (sender.day !== today()) {
    sender.day = today();
    sender.used = 0;
  }

  if (sender.pass !== hash(pass)) return msg("user-msg", "Incorrect password", "error");
  if (to === user.acc) return msg("user-msg", "Cannot transfer to yourself", "error");
  if (!data[to]) return msg("user-msg", "Recipient account not found", "error");
  if (data[to].isBank) return msg("user-msg", "Cannot transfer to bank staff", "error");
  if (sender.bal < amt) return msg("user-msg", "Insufficient balance", "error");
  if (sender.used + amt > 50000) return msg("user-msg", "Daily limit exceeded", "error");

  sender.bal -= amt;
  data[to].bal += amt;
  sender.used += amt;

  const now = new Date().toISOString();
  sender.tx.unshift({ t: "out", a: amt, d: now, n: "To " + to + " (" + data[to].name + ")" });
  data[to].tx.unshift({ t: "in", a: amt, d: now, n: "From " + user.acc + " (" + sender.name + ")" });

  data[user.acc] = sender;
  save(data);
  updateUser();

  document.getElementById("to-acc").value = "";
  document.getElementById("amount").value = "";
  document.getElementById("user-pass").value = "";
  msg("user-msg", "Successfully sent " + money(amt), "success");
}

function checkBankAuth() {
  const acc = getCurrentUser();
  if (!acc) {
    window.location.href = "index.html";
    return null;
  }
  const data = load();
  const user = data[acc];
  if (!user || !user.isBank) {
    window.location.href = "index.html";
    return null;
  }
  return user;
}

function updateBank() {
  const user = checkBankAuth();
  if (!user) return;

  const data = load();
  document.getElementById("bank-balance").textContent = money(data[BANK_ACC].bal);
  renderHistory("bank-history", data[BANK_ACC].tx);
  renderAccounts();
}

function showTab(name) {
  ["accounts", "create", "deposit", "withdraw", "password"].forEach(t => {
    const el = document.getElementById("tab-" + t);
    if (el) el.classList.toggle("hidden", t !== name);
  });
  document.querySelectorAll(".tab").forEach(btn => btn.classList.remove("active"));
  if (event && event.target) event.target.classList.add("active");
  if (name === "accounts") renderAccounts();
}

function renderAccounts() {
  const data = load();
  const list = document.getElementById("all-accounts");
  if (!list) return;

  const arr = Object.values(data).sort((a, b) => (b.isBank ? 1 : 0) - (a.isBank ? 1 : 0));

  list.innerHTML = arr.map(u => `
    <div class="account-card ${u.isBank ? "staff" : ""}">
      <div>
        <div style="font-weight:600">\( {u.name} \){u.isBank ? ' <span class="admin-badge">STAFF</span>' : ""}</div>
        <div style="font-size:0.8rem;color:#666">${u.acc}</div>
      </div>
      <div style="font-weight:700;color:#006064">${money(u.bal)}</div>
    </div>
  `).join("");
}

function createAccount() {
  const user = checkBankAuth();
  if (!user) return;

  const name = document.getElementById("new-name").value.trim();
  const acc = document.getElementById("new-acc").value.trim();
  const pass = document.getElementById("new-pass").value;
  const staff = document.getElementById("new-staff").value;

  if (!name || !acc || !pass) return msg("bank-msg", "Please fill all fields", "error");
  if (pass.length < 4) return msg("bank-msg", "Password too short", "error");

  const data = load();
  if (data[BANK_ACC].pass !== hash(staff)) return msg("bank-msg", "Incorrect staff password", "error");
  if (data[acc]) return msg("bank-msg", "Account already exists", "error");
  if (acc === BANK_ACC) return msg("bank-msg", "Reserved account number", "error");

  data[acc] = {
    name, acc,
    pass: hash(pass),
    bal: 0,
    isBank: false,
    day: today(),
    used: 0,
    tx: []
  };

  data[BANK_ACC].tx.unshift({
    t: "create", a: 0, d: new Date().toISOString(),
    n: "Opened account " + acc + " for " + name
  });

  save(data);
  updateBank();

  document.getElementById("new-name").value = "";
  document.getElementById("new-acc").value = "";
  document.getElementById("new-pass").value = "";
  document.getElementById("new-staff").value = "";
  msg("bank-msg", "Account created for " + name, "success");
}

function deposit() {
  const user = checkBankAuth();
  if (!user) return;

  const acc = document.getElementById("dep-acc").value.trim();
  const amt = parseFloat(document.getElementById("dep-amt").value);
  const pass = document.getElementById("dep-pass").value;

  if (!acc || !amt || amt <= 0) return msg("bank-msg", "Enter valid details", "error");

  const data = load();
  if (data[BANK_ACC].pass !== hash(pass)) return msg("bank-msg", "Incorrect staff password", "error");
  if (!data[acc] || data[acc].isBank) return msg("bank-msg", "Customer not found", "error");

  data[acc].bal += amt;
  const now = new Date().toISOString();
  data[acc].tx.unshift({ t: "dep", a: amt, d: now, n: "Cash deposit by bank" });
  data[BANK_ACC].tx.unshift({ t: "dep", a: amt, d: now, n: "Deposited to " + acc });

  save(data);
  updateBank();

  document.getElementById("dep-acc").value = "";
  document.getElementById("dep-amt").value = "";
  document.getElementById("dep-pass").value = "";
  msg("bank-msg", "Deposited " + money(amt), "success");
}

function withdraw() {
  const user = checkBankAuth();
  if (!user) return;

  const acc = document.getElementById("wd-acc").value.trim();
  const amt = parseFloat(document.getElementById("wd-amt").value);
  const pass = document.getElementById("wd-pass").value;

  if (!acc || !amt || amt <= 0) return msg("bank-msg", "Enter valid details", "error");

  const data = load();
  if (data[BANK_ACC].pass !== hash(pass)) return msg("bank-msg", "Incorrect staff password", "error");
  if (!data[acc] || data[acc].isBank) return msg("bank-msg", "Customer not found", "error");
  if (data[acc].bal < amt) return msg("bank-msg", "Insufficient balance", "error");

  data[acc].bal -= amt;
  const now = new Date().toISOString();
  data[acc].tx.unshift({ t: "wd", a: amt, d: now,Here is the **Final Complete Code** ready for GitHub upload.

### Files you need to create:

1. `index.html`
2. `user.html`
3. `bank.html`
4. `style.css`
5. `app.js`

---

### 1. `style.css`

```css
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  font-family: 'Segoe UI', system-ui, sans-serif;
}

body {
  background: linear-gradient(135deg, #0f2027, #203a43, #2c5364);
  min-height: 100vh;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 16px;
}

.container {
  background: #fff;
  border-radius: 18px;
  width: 100%;
  max-width: 480px;
  overflow: hidden;
  box-shadow: 0 20px 40px rgba(0,0,0,0.3);
}

.header {
  background: linear-gradient(90deg, #1a2980, #26d0ce);
  color: white;
  padding: 22px 20px;
  text-align: center;
}

.header h1 { font-size: 1.45rem; margin-bottom: 4px; }
.header p { font-size: 0.9rem; opacity: 0.9; }

.content { padding: 22px 20px; }

.form-group { margin-bottom: 14px; }

label {
  display: block;
  margin-bottom: 5px;
  font-weight: 600;
  font-size: 0.9rem;
  color: #444;
}

input {
  width: 100%;
  padding: 12px 14px;
  border: 2px solid #e0e0e0;
  border-radius: 10px;
  font-size: 1rem;
}

input:focus { outline: none; border-color: #1a2980; }

button {
  width: 100%;
  padding: 13px;
  border: none;
  border-radius: 10px;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  margin-bottom: 10px;
  transition: 0.15s;
}

button:active { transform: scale(0.98); }

.btn-primary { background: #1a2980; color: white; }
.btn-success { background: #28a745; color: white; }
.btn-danger { background: #dc3545; color: white; }
.btn-transfer { background: #6f42c1; color: white; }
.btn-warning { background: #ffc107; color: #212529; }
.btn-secondary { background: #6c757d; color: white; }
.btn-info { background: #17a2b8; color: white; }
.btn-reset { background: #c0392b; color: white; margin-top: 8px; }
.btn-export { background: #16a085; color: white; }
.btn-import { background: #2980b9; color: white; }

.balance-box {
  background: linear-gradient(135deg, #e0f7fa, #b2ebf2);
  border: 2px solid #26c6da;
  border-radius: 14px;
  padding: 18px;
  text-align: center;
  margin-bottom: 16px;
}

.balance-box .label { font-size: 0.9rem; color: #555; }
.balance-box .amount {
  font-size: 2rem;
  font-weight: 700;
  color: #006064;
  margin-top: 4px;
}

.limit-box {
  background: #fff8e1;
  border: 1px solid #ffc107;
  border-radius: 10px;
  padding: 11px 13px;
  margin-bottom: 16px;
  font-size: 0.85rem;
  color: #856404;
}

.limit-box.ok {
  background: #e8f5e9;
  border-color: #4caf50;
  color: #2e7d32;
}

.message {
  padding: 11px;
  border-radius: 8px;
  margin-bottom: 14px;
  text-align: center;
  font-weight: 500;
  display: none;
}

.message.success { background: #d4edda; color: #155724; display: block; }
.message.error { background: #f8d7da; color: #721c24; display: block; }

.account-info {
  background: #f8f9fa;
  border-radius: 10px;
  padding: 12px 14px;
  margin-bottom: 16px;
  font-size: 0.9rem;
}

.account-info p { margin: 4px 0; }

.history-list {
  max-height: 210px;
  overflow-y: auto;
  border: 1px solid #eee;
  border-radius: 10px;
  background: #fafafa;
}

.history-item {
  padding: 10px 12px;
  border-bottom: 1px solid #eee;
  font-size: 0.85rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.history-item:last-child { border-bottom: none; }

.tabs {
  display: flex;
  gap: 6px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.tab {
  flex: 1;
  min-width: 75px;
  padding: 9px 4px;
  background: #f1f3f5;
  border: none;
  border-radius: 8px;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  color: #555;
}

.tab.active {
  background: #1a2980;
  color: white;
}

.accounts-list {
  max-height: 260px;
  overflow-y: auto;
  border: 1px solid #eee;
  border-radius: 10px;
}

.account-card {
  padding: 12px 14px;
  border-bottom: 1px solid #eee;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.account-card.staff { background: #fff8e1; }
.account-card:last-child { border-bottom: none; }

.note {
  font-size: 0.8rem;
  color: #666;
  text-align: center;
  margin-top: 14px;
}

.admin-badge {
  background: #ffc107;
  color: #333;
  font-size: 0.68rem;
  padding: 2px 7px;
  border-radius: 10px;
  margin-left: 5px;
  font-weight: 700;
}

.section-title {
  font-size: 1rem;
  font-weight: 700;
  color: #1a2980;
  margin: 18px 0 10px;
}

.hidden { display: none; }

.sync-box {
  background: #e8f4fd;
  border: 1px solid #3498db;
  border-radius: 10px;
  padding: 14px;
  margin-top: 16px;
}

.sync-box h4 {
  margin-bottom: 10px;
  color: #2980b9;
  font-size: 0.95rem;
}

