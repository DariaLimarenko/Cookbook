import { ApiError, authenticate, currentUser, record, signOut, type User } from "./auth-api.js";
import { startRouter } from "./spa.js";
import { designLogo } from "./design-logo.js";

document.documentElement.style.setProperty("--cookbook-logo", `url("${designLogo}")`);

type Mode = "login" | "register";
type Field = "name" | "email" | "password" | "confirm";

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing element: ${id}`);
  return found as T;
}

const form = element<HTMLFormElement>("auth-form");
const inputs: Record<Field, HTMLInputElement> = {
  name: element("name"), email: element("email"),
  password: element("password"), confirm: element("confirm"),
};
const loginTab = element<HTMLButtonElement>("show-login");
const registerTab = element<HTMLButtonElement>("show-register");
const submit = element<HTMLButtonElement>("submit-button");
const logout = element<HTMLButtonElement>("logout-button");
let mode: Mode = "login";
let pending = false;

function showMessage(id: string, message: string): void {
  const target = element(id);
  target.textContent = message;
  target.hidden = !message;
}

function fieldError(field: Field, message: string): void {
  element(`${field}-error`).textContent = message;
  if (message) inputs[field].setAttribute("aria-invalid", "true");
  else inputs[field].removeAttribute("aria-invalid");
}

function setMode(next: Mode, focus = true): void {
  if (pending) return;
  mode = next;
  const registering = mode === "register";
  element("name-field").hidden = !registering;
  element("confirm-field").hidden = !registering;
  element("password-hint").hidden = !registering;
  inputs.name.required = registering;
  inputs.confirm.required = registering;
  inputs.password.autocomplete = registering ? "new-password" : "current-password";
  element("form-title").textContent = registering ? "Создать аккаунт" : "С возвращением!";
  element("form-description").textContent = registering ? "Создайте аккаунт, чтобы сохранять свои кулинарные идеи." : "Войдите, чтобы продолжить";
  submit.innerHTML = `${registering ? "Создать аккаунт" : "Войти"} <span aria-hidden="true">↗</span>`;
  element("switch-hint-text").textContent = registering ? "Уже есть аккаунт?" : "Ещё нет аккаунта?";
  element("switch-bottom").textContent = registering ? "Войти" : "Зарегистрироваться";
  document.title = `${registering ? "Регистрация" : "Вход"} — Умная кулинарная книга`;
  for (const [tab, active] of [[loginTab, !registering], [registerTab, registering]] as const) {
    tab.classList.toggle("active", active);
    if (active) tab.setAttribute("aria-current", "page"); else tab.removeAttribute("aria-current");
  }
  for (const field of Object.keys(inputs) as Field[]) fieldError(field, "");
  showMessage("form-message", "");
  if (focus) element("form-title").focus();
}

function validate(): boolean {
  const registering = mode === "register";
  const name = inputs.name.value.trim();
  const email = inputs.email.value.trim();
  const password = inputs.password.value;
  const length = Array.from(password).length;
  fieldError("name", registering && !name ? "Введите имя." : "");
  fieldError("email", !email ? "Введите электронную почту." : inputs.email.validity.typeMismatch ? "Проверьте адрес электронной почты." : "");
  fieldError("password", !password ? "Введите пароль." : registering && (length < 12 || length > 128) ? "Пароль должен содержать от 12 до 128 символов." : "");
  fieldError("confirm", registering && !inputs.confirm.value ? "Повторите пароль." : registering && inputs.confirm.value !== password ? "Пароли не совпадают." : "");
  const first = (Object.keys(inputs) as Field[]).find((field) => inputs[field].getAttribute("aria-invalid") === "true");
  if (first) { showMessage("form-message", "Проверьте отмеченные поля."); inputs[first].focus(); return false; }
  return true;
}

function describeError(error: unknown, target: "form-message" | "account-message"): void {
  if (error instanceof ApiError) {
    if (error.status === 404 || error.status === 405) { showMessage(target, "Сервис аккаунтов ещё недоступен. Попробуйте позже."); return; }
    if (error.status === 429) { showMessage(target, "Слишком много попыток. Попробуйте позже."); return; }
    if (error.status >= 500) { showMessage(target, "Ошибка сервера. Попробуйте позже."); return; }
    if (record(error.data) && record(error.data.error)) {
      const details = error.data.error;
      if (target === "form-message" && record(details.fields)) {
        for (const field of ["name", "email", "password"] as const) {
          if (typeof details.fields[field] === "string") fieldError(field, details.fields[field]);
        }
      }
      if (typeof details.message === "string" && details.message) { showMessage(target, details.message); return; }
    }
    showMessage(target, "Не удалось выполнить запрос. Попробуйте ещё раз.");
    return;
  }
  showMessage(target, error instanceof TypeError ? "Не удалось связаться с сервером. Проверьте соединение." : "Получен некорректный ответ сервера. Попробуйте позже.");
}

function busy(value: boolean): void {
  pending = value;
  submit.disabled = value; loginTab.disabled = value; registerTab.disabled = value;
  element<HTMLButtonElement>("switch-bottom").disabled = value;
  logout.disabled = value;
  form.setAttribute("aria-busy", String(value));
}

loginTab.addEventListener("click", () => setMode("login"));
registerTab.addEventListener("click", () => setMode("register"));
element("switch-bottom").addEventListener("click", () => setMode(mode === "login" ? "register" : "login"));
for (const field of Object.keys(inputs) as Field[]) inputs[field].addEventListener("input", () => fieldError(field, ""));

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (pending) return;
  showMessage("form-message", "");
  if (!validate()) return;
  busy(true);
  submit.textContent = "Отправляем…";
  try {
    const payload = mode === "register" ? { name: inputs.name.value.trim(), email: inputs.email.value.trim(), password: inputs.password.value } : { email: inputs.email.value.trim(), password: inputs.password.value };
    const user = await authenticate(mode, payload);
    inputs.password.value = ""; inputs.confirm.value = "";
    showUser(user, true);
  } catch (error) { describeError(error, "form-message"); }
  finally { busy(false); submit.textContent = mode === "register" ? "Создать аккаунт" : "Войти"; }
});

logout.addEventListener("click", async () => {
  if (pending) return;
  busy(true); logout.textContent = "Выходим…"; showMessage("account-message", "");
  try {
    await signOut();
    element("account-view").hidden = true; element("auth-view").hidden = false;
    form.reset(); busy(false); setMode("login", false); element("form-title").focus();
  } catch (error) { describeError(error, "account-message"); }
  finally { busy(false); logout.textContent = "Выйти"; }
});

window.addEventListener("cookbook-session-ended", () => {
  element("account-view").hidden = true; element("auth-view").hidden = false;
  form.reset(); busy(false); setMode("login", false);
});

function showUser(user: User, focus = false): void {
  element("account-name").textContent = user.name;
  element("auth-view").hidden = true;
  element("account-view").hidden = false;
  if (focus) element("account-title").focus();
}

async function restoreSession(): Promise<void> {
  try {
    const user = await currentUser();
    if (user) showUser(user);
    else element("auth-view").hidden = false;
  } catch (error) {
    element("auth-view").hidden = false;
    describeError(error, "form-message");
  } finally { element("session-loading").hidden = true; }
}

void restoreSession();
startRouter();
