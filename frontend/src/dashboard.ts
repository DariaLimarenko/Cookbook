import { demoRecipes } from "./recipes.js";
import { designPhoto } from "./design-photo.js";

function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = "", cls = ""): HTMLElementTagNameMap[K] { const n = document.createElement(tag); n.textContent = text; n.className = cls; return n; }
function link(text: string, href: string, cls = "secondary link-button"): HTMLAnchorElement { const a = node("a", text, cls); a.href = href; return a; }
export async function renderDashboard(target: HTMLElement): Promise<void> {
  const intro = node("p", "Всё для вкусных идей и уютных планов — в одном месте.", "app-description");
  const actions = node("div", "", "dashboard-actions"); actions.append(link("Найти рецепт", "#/recipes", "primary link-button"), link("Добавить рецепт", "#/recipes/new"), link("Добавить продукт", "#/pantry"));
  const grid = node("div", "", "dashboard-grid"); const menu = node("section", "", "dashboard-panel dashboard-feature");
  const img = node("img"); img.src = designPhoto; img.alt = ""; img.className = "dashboard-photo";
  const menuText = node("div"); menuText.append(node("h2", "Меню на сегодня"), node("p", "Спланируйте блюда в демонстрационном меню."), link("Открыть меню недели →", "#/menu", "app-link")); menu.append(img, menuText);
  const shopping = node("section", "", "dashboard-panel"); shopping.append(node("h2", "Список покупок"), node("p", "Соберите продукты для выбранной недели."), link("Открыть список →", "#/shopping", "app-link")); grid.append(menu, shopping);
  const ideas = node("div", "", "dashboard-grid dashboard-ideas");
  const personal = node("section", "", "dashboard-panel"); personal.append(node("h2", "Ваши любимые рецепты"), node("p", "Соберите свою кулинарную коллекцию."), link("Мои рецепты →", "#/mine", "app-link"));
  const inspiration = node("section", "", "dashboard-panel"); inspiration.append(node("h2", "Немного вдохновения"), node("p", "Вкусные планы начинаются с маленьких идей."), link("Перейти в каталог →", "#/recipes", "app-link")); ideas.append(personal, inspiration);
  target.append(intro, actions, grid, node("h2", "Мои рецепты", "dashboard-heading"), ideas);
  try { const recipes = await demoRecipes.list(); if (!target.isConnected) return; const mine = recipes.find((r) => r.source === "mine"); if (mine) { const sample = link(mine.title, `#/recipes/${encodeURIComponent(mine.id)}`, "dashboard-recipe"); const picture = node("img"); picture.src = mine.photo ?? designPhoto; picture.alt = ""; sample.prepend(picture); ideas.prepend(sample); } } catch { /* Информация остаётся доступной без карточки. */ }
}
