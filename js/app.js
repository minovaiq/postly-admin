import { requireAdmin, logout } from "./guard.js";

const auth = await requireAdmin();
if (auth) {
  const logoutBtn = document.getElementById("logoutBtn");
  logoutBtn?.addEventListener("click", logout);

  const refreshBtn = document.getElementById("refreshBtn");
  refreshBtn?.addEventListener("click", () => window.location.reload());
}
