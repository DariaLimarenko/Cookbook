import { renderCatalog, renderRecipe } from "./catalog.js";
import { renderEditor } from "./recipe-editor.js";
import { renderPantry } from "./pantry.js";
import { renderIngredientSearch } from "./ingredient-search.js";
import { renderMenu } from "./menu.js";
import { renderShopping } from "./shopping.js";
import { installNavigation } from "./navigation.js";

type Route = { path: string; label: string; description: string };

const routes: Route[] = [
  { path: "/demo", label: "Обзор", description: "Выберите раздел, чтобы посмотреть подготовленные экраны." },
  { path: "/recipes", label: "Рецепты", description: "Найдите идею для следующего блюда." },
  { path: "/ingredients", label: "Поиск по продуктам", description: "Узнайте, каких продуктов не хватает для блюда." },
  { path: "/pantry", label: "Мои продукты", description: "Добавьте продукты для демонстрации поиска. Нулевое количество означает, что продукта нет." },
  { path: "/menu", label: "Меню", description: "Планируйте блюда на неделю в демонстрационном режиме." },
  { path: "/shopping", label: "Покупки", description: "Составьте демонстрационный список по меню и запасам." },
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
  header.append(link("✳ Умная кулинарная книга", "#/demo", "app-brand"), link("Вход и регистрация", "#/auth", "account-link"));
  const nav = node("nav", undefined, "app-nav");
  nav.setAttribute("aria-label", "Разделы приложения");
  for (const route of routes) nav.append(link(route.label, `#${route.path}`));
  const main = node("main", undefined, "app-main");
  main.id = "app-main";
  shell.append(header, nav, main);
  document.body.append(shell);

  function render(focus: boolean): void {
    const path = location.hash.slice(1) || "/auth";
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
    const notice = node("p", "Демонстрационный режим: данные не связаны с аккаунтом и не сохраняются на сервере.", "demo-banner");
    const title = node("h1", route?.label ?? "Страница не найдена");
    title.tabIndex = -1;
    main.append(notice, title, node("p", route?.description ?? "Проверьте адрес или вернитесь к обзору.", "app-description"));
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
