// PaisaFlux v2.0 — Offline-First Personal Finance & Wealth OS (Zero OTP, LocalStorage Vault)

const USERS_KEY = "paisaflux_users_v2";
const SESSION_KEY = "paisaflux_session_v2";
const THEME_KEY = "paisaflux_theme_v2";

let currentUser = null;
let expenseChartInstance = null;

// ---------------- Theme ----------------
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem(THEME_KEY, theme);
  const btn = document.getElementById("themeToggle");
  if (btn) {
    btn.innerHTML =
      theme === "dark"
        ? '<i class="fa-solid fa-sun"></i> <span>Light</span>'
        : '<i class="fa-solid fa-moon"></i> <span>Dark</span>';
  }
}

document.getElementById("themeToggle").addEventListener("click", () => {
  const cur = document.documentElement.getAttribute("data-theme") || "light";
  applyTheme(cur === "light" ? "dark" : "light");
});

// ---------------- Local User Store ----------------
function getUsers() {
  return JSON.parse(localStorage.getItem(USERS_KEY) || "{}");
}

function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function getDataKey(username) {
  return `paisaflux_data_${username.toLowerCase()}`;
}

function getUserData(username) {
  const raw = localStorage.getItem(getDataKey(username));
  if (raw) return JSON.parse(raw);
  return {
    transactions: [
      { id: Date.now() - 3000, type: "Income", amount: 45000, category: "Salary", date: todayStr(), note: "Monthly Credit" },
      { id: Date.now() - 2000, type: "Expense", amount: 9500, category: "Rent & Utilities", date: todayStr(), note: "Apartment Rent" },
      { id: Date.now() - 1000, type: "Expense", amount: 3200, category: "Food & Dining", date: todayStr(), note: "Groceries & Meals" },
    ],
    budgets: { "Food & Dining": 6000, "Rent & Utilities": 12000, "Shopping": 4000 },
    goals: [{ id: 1, title: "Emergency Fund", target: 100000, saved: 25000 }],
  };
}

function saveUserData(username, data) {
  localStorage.setItem(getDataKey(username), JSON.stringify(data));
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

// ---------------- Auth Tabs & Handlers ----------------
document.querySelectorAll("[data-auth-tab]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("[data-auth-tab]").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const mode = btn.getAttribute("data-auth-tab");
    document.getElementById("loginForm").classList.toggle("hidden", mode !== "login");
    document.getElementById("registerForm").classList.toggle("hidden", mode !== "register");
    document.getElementById("authMsg").classList.add("hidden");
  });
});

function showAuthMsg(msg) {
  const box = document.getElementById("authMsg");
  box.textContent = msg;
  box.classList.remove("hidden");
}

document.getElementById("registerForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const user = document.getElementById("regUser").value.trim().toLowerCase();
  const pin = document.getElementById("regPin").value.trim();
  if (!user) return showAuthMsg("Please enter a username.");
  const users = getUsers();
  if (users[user]) return showAuthMsg("Profile already exists. Please Sign In instead.");
  users[user] = { pin };
  saveUsers(users);
  loginAs(user);
});

document.getElementById("loginForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const user = document.getElementById("loginUser").value.trim().toLowerCase();
  const pin = document.getElementById("loginPin").value.trim();
  const users = getUsers();
  if (!users[user]) return showAuthMsg("No local profile found. Click Create Local Profile first.");
  if (users[user].pin && users[user].pin !== pin) return showAuthMsg("Incorrect PIN.");
  loginAs(user);
});

document.getElementById("demoBtn").addEventListener("click", () => {
  const users = getUsers();
  if (!users["guest"]) {
    users["guest"] = { pin: "" };
    saveUsers(users);
  }
  loginAs("guest");
});

document.getElementById("logoutBtn").addEventListener("click", () => {
  localStorage.removeItem(SESSION_KEY);
  currentUser = null;
  document.getElementById("dashboardSection").classList.add("hidden");
  document.getElementById("authSection").classList.remove("hidden");
  document.getElementById("activeUserBadge").classList.add("hidden");
  document.getElementById("logoutBtn").classList.add("hidden");
});

function loginAs(username) {
  currentUser = username;
  localStorage.setItem(SESSION_KEY, username);
  document.getElementById("authSection").classList.add("hidden");
  document.getElementById("dashboardSection").classList.remove("hidden");
  const badge = document.getElementById("activeUserBadge");
  badge.textContent = `👤 ${username}`;
  badge.classList.remove("hidden");
  document.getElementById("logoutBtn").classList.remove("hidden");
  document.getElementById("txDate").value = todayStr();
  renderAll();
}

// ---------------- Main Workspace Tabs ----------------
document.querySelectorAll(".main-tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".main-tab").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const target = btn.getAttribute("data-tab");
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.add("hidden"));
    document.getElementById(`tab-${target}`).classList.remove("hidden");
  });
});

// ---------------- Transactions ----------------
document.getElementById("txForm").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!currentUser) return;
  const data = getUserData(currentUser);
  data.transactions.unshift({
    id: Date.now(),
    type: document.getElementById("txType").value,
    amount: parseFloat(document.getElementById("txAmount").value),
    category: document.getElementById("txCategory").value,
    date: document.getElementById("txDate").value || todayStr(),
    note: document.getElementById("txNote").value.trim(),
  });
  saveUserData(currentUser, data);
  document.getElementById("txAmount").value = "";
  document.getElementById("txNote").value = "";
  renderAll();
});

document.getElementById("searchTx").addEventListener("input", renderTransactions);
document.getElementById("filterType").addEventListener("change", renderTransactions);

window.deleteTx = function (id) {
  const data = getUserData(currentUser);
  data.transactions = data.transactions.filter((t) => t.id !== id);
  saveUserData(currentUser, data);
  renderAll();
};

// ---------------- Budgets & Goals ----------------
document.getElementById("budgetForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const data = getUserData(currentUser);
  const cat = document.getElementById("budgetCat").value;
  const lim = parseFloat(document.getElementById("budgetLimit").value);
  data.budgets[cat] = lim;
  saveUserData(currentUser, data);
  document.getElementById("budgetLimit").value = "";
  renderBudgets();
});

document.getElementById("goalForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const data = getUserData(currentUser);
  data.goals.push({
    id: Date.now(),
    title: document.getElementById("goalTitle").value.trim(),
    target: parseFloat(document.getElementById("goalTarget").value),
    saved: 0,
  });
  saveUserData(currentUser, data);
  document.getElementById("goalTitle").value = "";
  document.getElementById("goalTarget").value = "";
  renderGoals();
});

window.addGoalProgress = function (id) {
  const amt = parseFloat(prompt("Enter amount (₹) to add to this goal:") || "0");
  if (!amt || amt <= 0) return;
  const data = getUserData(currentUser);
  const g = data.goals.find((x) => x.id === id);
  if (g) g.saved += amt;
  saveUserData(currentUser, data);
  renderGoals();
};

window.deleteGoal = function (id) {
  const data = getUserData(currentUser);
  data.goals = data.goals.filter((x) => x.id !== id);
  saveUserData(currentUser, data);
  renderGoals();
};

// ---------------- Renderers ----------------
function renderAll() {
  renderKPIs();
  renderTransactions();
  renderChart();
  renderBudgets();
  renderGoals();
}

function renderKPIs() {
  const { transactions } = getUserData(currentUser);
  const inc = transactions.filter((t) => t.type === "Income").reduce((s, t) => s + t.amount, 0);
  const exp = transactions.filter((t) => t.type === "Expense").reduce((s, t) => s + t.amount, 0);
  const bal = inc - exp;
  const rate = inc > 0 ? Math.max(0, Math.round((bal / inc) * 100)) : 0;

  document.getElementById("totalIncome").textContent = `₹${inc.toLocaleString("en-IN")}`;
  document.getElementById("totalExpense").textContent = `₹${exp.toLocaleString("en-IN")}`;
  document.getElementById("balance").textContent = `₹${bal.toLocaleString("en-IN")}`;
  document.getElementById("savingsRate").textContent = `${rate}%`;
}

function renderTransactions() {
  const { transactions } = getUserData(currentUser);
  const q = document.getElementById("searchTx").value.trim().toLowerCase();
  const fType = document.getElementById("filterType").value;

  const filtered = transactions.filter((t) => {
    if (fType !== "All" && t.type !== fType) return false;
    if (q && !t.category.toLowerCase().includes(q) && !(t.note || "").toLowerCase().includes(q)) return false;
    return true;
  });

  const box = document.getElementById("transactionList");
  if (!filtered.length) {
    box.innerHTML = '<p class="muted">No transactions match the current filter.</p>';
    return;
  }

  box.innerHTML = filtered
    .map(
      (t) => `
      <div class="tx-item">
        <div>
          <strong>${t.category}</strong> ${t.note ? `— ${t.note}` : ""}
          <div class="tx-meta">${t.date} • ${t.type}</div>
        </div>
        <div class="tx-right">
          <strong class="${t.type === "Income" ? "income-txt" : "expense-txt"}">
            ${t.type === "Income" ? "+" : "-"}₹${t.amount.toLocaleString("en-IN")}
          </strong>
          <button class="tx-del" onclick="deleteTx(${t.id})" title="Delete"><i class="fa-solid fa-trash"></i></button>
        </div>
      </div>`
    )
    .join("");
}

function renderChart() {
  const { transactions } = getUserData(currentUser);
  const byCat = {};
  transactions
    .filter((t) => t.type === "Expense")
    .forEach((t) => {
      byCat[t.category] = (byCat[t.category] || 0) + t.amount;
    });

  const labels = Object.keys(byCat);
  const values = Object.values(byCat);
  const ctx = document.getElementById("expenseChart").getContext("2d");

  if (expenseChartInstance) expenseChartInstance.destroy();
  expenseChartInstance = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: labels.length ? labels : ["No Expenses"],
      datasets: [
        {
          data: values.length ? values : [1],
          backgroundColor: ["#4f46e5", "#10b981", "#f59e0b", "#ef4444", "#06b6d4", "#8b5cf6"],
          borderWidth: 0,
        },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } } },
  });
}

function renderBudgets() {
  const { transactions, budgets } = getUserData(currentUser);
  const spentByCat = {};
  transactions
    .filter((t) => t.type === "Expense")
    .forEach((t) => (spentByCat[t.category] = (spentByCat[t.category] || 0) + t.amount));

  const entries = Object.entries(budgets || {});
  const box = document.getElementById("budgetList");
  if (!entries.length) {
    box.innerHTML = '<p class="muted">No budgets set yet.</p>';
    return;
  }

  box.innerHTML = entries
    .map(([cat, limit]) => {
      const spent = spentByCat[cat] || 0;
      const pct = Math.min(100, Math.round((spent / limit) * 100));
      const cls = spent > limit ? "over" : pct >= 80 ? "warn" : "";
      return `
        <div class="prog-card">
          <div class="prog-top"><span>${cat}</span><span>₹${spent.toLocaleString("en-IN")} / ₹${limit.toLocaleString("en-IN")} (${pct}%)</span></div>
          <div class="prog-bar"><div class="prog-fill ${cls}" style="width:${pct}%"></div></div>
        </div>`;
    })
    .join("");
}

function renderGoals() {
  const { goals } = getUserData(currentUser);
  const box = document.getElementById("goalList");
  if (!goals.length) {
    box.innerHTML = '<p class="muted">Add a savings goal above.</p>';
    return;
  }
  box.innerHTML = goals
    .map((g) => {
      const pct = Math.min(100, Math.round((g.saved / g.target) * 100));
      return `
        <div class="prog-card">
          <div class="prog-top">
            <span>${g.title}</span>
            <span>₹${g.saved.toLocaleString("en-IN")} / ₹${g.target.toLocaleString("en-IN")} (${pct}%)</span>
          </div>
          <div class="prog-bar"><div class="prog-fill" style="width:${pct}%"></div></div>
          <div style="margin-top:8px;display:flex;gap:8px;">
            <button class="btn btn-outline" style="padding:4px 10px;font-size:0.78rem;" onclick="addGoalProgress(${g.id})">+ Add Savings</button>
            <button class="btn btn-danger" style="padding:4px 10px;font-size:0.78rem;" onclick="deleteGoal(${g.id})">Remove</button>
          </div>
        </div>`;
    })
    .join("");
}

// ---------------- SIP & EMI Calculators ----------------
function updateSIP() {
  const P = parseFloat(document.getElementById("sipMonthly").value) || 0;
  const r = (parseFloat(document.getElementById("sipRate").value) || 0) / 12 / 100;
  const n = (parseFloat(document.getElementById("sipYears").value) || 0) * 12;
  const fv = r > 0 ? P * ((Math.pow(1 + r, n) - 1) / r) * (1 + r) : P * n;
  const invested = P * n;
  const gain = fv - invested;
  document.getElementById("sipResult").innerHTML = `
    <strong>Invested Amount:</strong> ₹${Math.round(invested).toLocaleString("en-IN")}<br>
    <strong>Estimated Wealth Gain:</strong> ₹${Math.round(gain).toLocaleString("en-IN")}<br>
    <strong>Total Future Value:</strong> <span class="income-txt">₹${Math.round(fv).toLocaleString("en-IN")}</span>`;
}

function updateEMI() {
  const P = parseFloat(document.getElementById("emiPrincipal").value) || 0;
  const r = (parseFloat(document.getElementById("emiRate").value) || 0) / 12 / 100;
  const n = parseFloat(document.getElementById("emiMonths").value) || 1;
  const emi = r > 0 ? (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1) : P / n;
  const totalPay = emi * n;
  const interest = totalPay - P;
  document.getElementById("emiResult").innerHTML = `
    <strong>Monthly EMI:</strong> <span class="accent-txt">₹${Math.round(emi).toLocaleString("en-IN")}</span><br>
    <strong>Total Interest:</strong> ₹${Math.round(interest).toLocaleString("en-IN")}<br>
    <strong>Total Payment:</strong> ₹${Math.round(totalPay).toLocaleString("en-IN")}`;
}

["sipMonthly", "sipRate", "sipYears"].forEach((id) => document.getElementById(id).addEventListener("input", updateSIP));
["emiPrincipal", "emiRate", "emiMonths"].forEach((id) => document.getElementById(id).addEventListener("input", updateEMI));

// ---------------- Backup & Export ----------------
document.getElementById("exportCsvBtn").addEventListener("click", () => {
  const { transactions } = getUserData(currentUser);
  const rows = ["Date,Type,Category,Amount,Note", ...transactions.map((t) => `${t.date},${t.type},"${t.category}",${t.amount},"${(t.note || "").replace(/"/g, '""')}"`)];
  downloadFile(rows.join("\n"), `paisaflux_${currentUser}.csv`, "text/csv");
});

document.getElementById("exportJsonBtn").addEventListener("click", () => {
  const data = getUserData(currentUser);
  downloadFile(JSON.stringify(data, null, 2), `paisaflux_${currentUser}_backup.json`, "application/json");
});

document.getElementById("importJsonInput").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const parsed = JSON.parse(ev.target.result);
      if (!Array.isArray(parsed.transactions)) throw new Error("Invalid backup file.");
      saveUserData(currentUser, parsed);
      renderAll();
      alert("Backup restored successfully!");
    } catch (err) {
      alert("Could not import backup: " + err.message);
    }
  };
  reader.readAsText(file);
});

document.getElementById("clearDataBtn").addEventListener("click", () => {
  if (!confirm("Reset all transactions, budgets, and goals for this profile?")) return;
  saveUserData(currentUser, { transactions: [], budgets: {}, goals: [] });
  renderAll();
});

function downloadFile(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}

// ---------------- Init ----------------
applyTheme(localStorage.getItem(THEME_KEY) || "light");
updateSIP();
updateEMI();
const savedSession = localStorage.getItem(SESSION_KEY);
if (savedSession && getUsers()[savedSession]) {
  loginAs(savedSession);
}
