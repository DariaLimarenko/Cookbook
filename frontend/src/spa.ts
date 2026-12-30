import { renderCatalog, renderRecipe } from "./catalog.js";
import { renderEditor } from "./recipe-editor.js";
import { renderPantry } from "./pantry.js";
import { renderIngredientSearch } from "./ingredient-search.js";
import { renderMenu } from "./menu.js";
import { renderShopping } from "./shopping.js";
import { installNavigation } from "./navigation.js";
import { renderDashboard } from "./dashboard.js";
import { renderAccount } from "./account.js";

type Route = { path: string; label: string; description: string };

const routes: Route[] = [
  { path: "/demo", label: "Что приготовим сегодня?", description: "" },
  { path: "/recipes", label: "Каталог рецептов", description: "Вдохновение для каждого дня" },
  { path: "/mine", label: "Мои рецепты", description: "Ваша личная кулинарная коллекция" },
  { path: "/ingredients", label: "Поиск по продуктам", description: "Поиск по домашним запасам" },
  { path: "/pantry", label: "Мои продукты", description: "Ваши запасы на кухне" },
  { path: "/menu", label: "Меню на неделю", description: "Спланируйте вкусные дни" },
  { path: "/shopping", label: "Список покупок", description: "Всё необходимое для ваших блюд" },
  { path: "/account", label: "Личный аккаунт", description: "" },
];

function node<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string): HTMLElementTagNameMap[K] {
  const result = document.createElement(tag);
  if (text) result.textContent = text;
  if (className) result.className = className;
  return result;
}

function link(text: string, href: string, className?: string): HTMLAnchorElement {
  const result = node("a", text, className); result.href = href; return result;
}

export function startRouter(): void {
  const authLayout = document.querySelector<HTMLElement>(".layout");
  if (!authLayout) throw new Error("Missing app layout");
  const shell = node("div", undefined, "app-shell");
  shell.hidden = true;
  const header = node("header", undefined, "app-header");
  const menuButton = node("button", "☰ Меню", "menu-toggle secondary"); menuButton.type = "button"; menuButton.setAttribute("aria-expanded", "false"); menuButton.setAttribute("aria-controls", "app-nav");
  const brand = link("Cookbook", "#/demo", "app-brand"); const mark = node("span", "C", "brand-mark"); mark.setAttribute("aria-hidden", "true"); brand.prepend(mark);
  header.append(menuButton, brand, link("Мой профиль", "#/account", "account-link secondary link-button"));
  const nav = node("nav", undefined, "app-nav");
  nav.id = "app-nav"; nav.hidden = true;
  nav.setAttribute("aria-label", "Разделы приложения");
  nav.append(node("h2", "Разделы Cookbook"));
  const navGrid = node("div", undefined, "nav-grid");
  const navItems = [["Главная", "/demo"], ["Каталог", "/recipes"], ["Мои рецепты", "/mine"], ["Поиск по продуктам", "/ingredients"], ["Мои продукты", "/pantry"], ["Меню на неделю", "/menu"], ["Список покупок", "/shopping"]];
  for (const [label, path] of navItems) navGrid.append(link(label, `#${path}`));
  const closeMenu = node("button", "Закрыть меню", "secondary"); closeMenu.type = "button";
  function setMenu(open: boolean): void { nav.hidden = !open; menuButton.setAttribute("aria-expanded", String(open)); }
  menuButton.addEventListener("click", () => setMenu(nav.hidden));
  closeMenu.addEventListener("click", () => { setMenu(false); menuButton.focus(); });
  nav.addEventListener("keydown", (event) => { if (event.key === "Escape") { setMenu(false); menuButton.focus(); } });
  nav.append(navGrid, closeMenu);
  const main = node("main", undefined, "app-main");
  main.id = "app-main";
  shell.append(header, nav, main);
  document.body.append(shell);

  function render(focus: boolean): void {
    const path = location.hash.slice(1) || "/auth";
    setMenu(false);
    const onAuth = path === "/auth";
    authLayout!.hidden = !onAuth;
    shell.hidden = onAuth;
    if (onAuth) {
      document.title = "Вход — Умная кулинарная книга";
      if (focus) {
        const account = document.getElementById("account-view");
        const title = document.getElementById(account && !account.hidden ? "account-title" : "form-title");
        title?.focus();
      }
      return;
    }
    const editing = /^\/recipes\/([^/]+)\/edit$/.exec(path);
    const creating = path === "/recipes/new";
    const detail = !creating && !editing ? /^\/recipes\/([^/]+)$/.exec(path) : null;
    const route = routes.find((entry) => entry.path === path) ?? (editing || creating ? { path, label: editing ? "Изменить рецепт" : "Новый рецепт", description: "Изменения доступны только в этой вкладке до её обновления." } : detail ? { path, label: "Рецепт", description: "" } : undefined);
    nav.querySelectorAll("a").forEach((item) => {
      if (item.getAttribute("href") === `#${path}`) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    });
    main.replaceChildren();
    const notice = node("p", "Демонстрационный режим: данные не связаны с аккаунтом и не сохраняются на сервере. Фото — иллюстрация из макета.", "demo-banner");
    const title = node("h1", route?.label ?? "Страница не найдена");
    title.tabIndex = -1;
    if (path !== "/account") main.append(notice);
    if (path === "/demo") main.append(node("p", "ДОБРО ПОЖАЛОВАТЬ ДОМО", "eyebrow"));
    main.append(title, node("p", route?.description ?? "Проверьте адрес или вернитесь к обзору.", "app-description"));
    if (path === "/demo") { const content = node("div"); main.append(content); void renderDashboard(content); }
    if (path === "/account") { const content = node("div"); main.append(content); void renderAccount(content); }
    if (path === "/recipes" || detail || editing || creating) {
      const content = node("div"); main.append(content);
      if (editing) {
        try { void renderEditor(content, decodeURIComponent(editing[1])); }
        catch { content.textContent = "Некорректный адрес рецепта."; }
      } else if (creating) void renderEditor(content);
      else if (detail) {
        try { void renderRecipe(content, decodeURIComponent(detail[1])); }
        catch { content.textContent = "Некорректный адрес рецепта."; }
      } else void renderCatalog(content);
    }
    if (path === "/mine") { const content = node("div"); main.append(content); void renderCatalog(content, undefined, true); }
    if (path === "/pantry") { const content = node("div"); main.append(content); renderPantry(content); }
    if (path === "/ingredients") { const content = node("div"); main.append(content); renderIngredientSearch(content); }
    if (path === "/menu") { const content = node("div"); main.append(content); void renderMenu(content); }
    if (path === "/shopping") { const content = node("div"); main.append(content); void renderShopping(content); }
    if (!route) main.append(link("Вернуться к обзору", "#/demo", "app-link"));
    document.title = `${route?.label ?? "Страница не найдена"} — Умная кулинарная книга`;
    if (focus) title.focus();
  }
  installNavigation(() => render(true));
  render(false);
}
