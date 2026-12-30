import { currentUser, signOut } from "./auth-api.js";
import { navigate } from "./navigation.js";

export async function renderAccount(target: HTMLElement): Promise<void> {
  const status = document.createElement("p"); status.setAttribute("role", "status"); status.textContent = "Проверяем сессию…"; target.append(status);
  try {
    const user = await currentUser();
    if (!target.isConnected) return;
    if (!user) { status.textContent = "Войдите, чтобы увидеть данные аккаунта."; const link = document.createElement("a"); link.href = "#/auth"; link.textContent = "Войти или зарегистрироваться"; link.className = "app-link"; target.append(link); return; }
    const panel = document.createElement("section"); panel.className = "profile-panel";
    const heading = document.createElement("h2"); heading.textContent = "Мои данные";
    const nameLabel = document.createElement("label"); nameLabel.textContent = "Имя";
    const name = document.createElement("input"); name.value = user.name; name.readOnly = true; nameLabel.append(name);
    const emailLabel = document.createElement("label"); emailLabel.textContent = "Электронная почта";
    const email = document.createElement("input"); email.value = user.email; email.readOnly = true; emailLabel.append(email);
    const hint = document.createElement("p"); hint.className = "app-description"; hint.textContent = "Изменение имени будет доступно после согласования API.";
    const error = document.createElement("p"); error.setAttribute("role", "alert");
    const logout = document.createElement("button"); logout.type = "button"; logout.className = "secondary"; logout.textContent = "Выйти из аккаунта";
    logout.addEventListener("click", async () => { logout.disabled = true; logout.textContent = "Выходим…"; error.textContent = ""; try { await signOut(); window.dispatchEvent(new Event("cookbook-session-ended")); navigate("#/auth"); } catch { error.textContent = "Не удалось выйти. Проверьте соединение и попробуйте снова."; } finally { logout.disabled = false; logout.textContent = "Выйти из аккаунта"; } });
    panel.append(heading, nameLabel, emailLabel, hint, logout, error); status.replaceWith(panel);
  } catch { if (target.isConnected) status.textContent = "Не удалось проверить сессию. Попробуйте позже."; }
}
