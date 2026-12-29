import { deleteDemoRecipe, demoRecipes, saveDemoRecipe, type Recipe, type RecipeSource } from "./recipes.js";
import { navigate } from "./navigation.js";

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = "", className = ""): HTMLElementTagNameMap[K] {
  const item = document.createElement(tag); item.textContent = text; item.className = className; return item;
}
function recipeLink(recipe: Recipe): HTMLAnchorElement {
  const a = el("a", recipe.title, "recipe-title"); a.href = `#/recipes/${encodeURIComponent(recipe.id)}`; return a;
}

export async function renderCatalog(target: HTMLElement, source: RecipeSource = demoRecipes): Promise<void> {
  const status = el("p", "Загружаем рецепты…"); status.setAttribute("role", "status"); target.append(status);
  try {
    const recipes = await source.list();
    if (!target.isConnected) return;
    const controls = el("div", "", "catalog-controls");
    const searchLabel = el("label", "Поиск по названию"); const search = el("input"); search.type = "search"; search.placeholder = "Например, салат"; searchLabel.append(search);
    const categoryLabel = el("label", "Категория"); const category = el("select");
    const all = el("option", "Все категории"); all.value = ""; category.append(all);
    Array.from(new Set(recipes.map((recipe) => recipe.category))).sort().forEach((value) => { const option = el("option", value); option.value = value; category.append(option); });
    categoryLabel.append(category); controls.append(searchLabel, categoryLabel);
    const list = el("div", "", "recipe-grid"); const count = el("p", "", "result-count"); count.setAttribute("role", "status");
    function update(): void {
      const query = search.value.trim().toLocaleLowerCase("ru");
      const matching = recipes.filter((recipe) => recipe.title.toLocaleLowerCase("ru").includes(query) && (!category.value || recipe.category === category.value));
      count.textContent = matching.length ? `Найдено рецептов: ${matching.length}` : "Ничего не найдено. Попробуйте изменить поиск или категорию.";
      list.replaceChildren();
      matching.forEach((recipe) => {
        const card = el("article", "", "recipe-card");
        const title = el("h2"); title.append(recipeLink(recipe));
        card.append(el("span", recipe.source === "common" ? "Общий каталог" : "Мой рецепт", "recipe-badge"), title, el("p", `${recipe.category} · ${recipe.minutes} мин · ${recipe.servings} порц.`, "recipe-meta"));
        list.append(card);
      });
    }
    search.addEventListener("input", update); category.addEventListener("change", update);
    const create = el("a", "Добавить рецепт в демонстрации", "app-link"); create.href = "#/recipes/new";
    status.replaceWith(create, controls, count, list); update();
  } catch { if (target.isConnected) status.textContent = "Не удалось загрузить рецепты. Попробуйте позже."; }
}

export async function renderRecipe(target: HTMLElement, id: string, source: RecipeSource = demoRecipes): Promise<void> {
  const status = el("p", "Загружаем рецепт…"); status.setAttribute("role", "status"); target.append(status);
  try {
    const recipe = await source.get(id);
    if (!target.isConnected) return;
    if (!recipe) { status.textContent = "Рецепт не найден."; return; }
    const content = el("article", "", "recipe-detail");
    const heading = el("h2", recipe.title); const ingredients = el("ul"); const steps = el("ol");
    recipe.ingredients.forEach((i) => ingredients.append(el("li", `${i.name} — ${i.quantity} ${i.unit}`)));
    recipe.steps.forEach((s) => steps.append(el("li", s)));
    const back = el("a", "← К каталогу", "app-link"); back.href = "#/recipes";
    content.append(back, el("p", recipe.source === "common" ? "Общий каталог" : "Мой рецепт", "recipe-badge"), heading, el("p", `${recipe.category} · ${recipe.minutes} мин · ${recipe.servings} порц.`, "recipe-meta"));
    if (recipe.photo?.startsWith("data:image/")) { const image = el("img"); image.src = recipe.photo; image.alt = `Фотография: ${recipe.title}`; image.className = "photo-preview"; content.append(image); }
    content.append(el("h3", "Ингредиенты"), ingredients, el("h3", "Приготовление"), steps);
    if (source === demoRecipes) {
      const actions = el("div", "", "recipe-actions");
      if (recipe.source === "mine") {
        const edit = el("a", "Изменить", "app-link"); edit.href = `#/recipes/${encodeURIComponent(recipe.id)}/edit`;
        const remove = el("button", "Удалить"); remove.type = "button"; remove.className = "secondary";
        const confirmation = el("div"); confirmation.hidden = true;
        const yes = el("button", "Да, удалить из демонстрации"); yes.type = "button"; yes.className = "secondary";
        const no = el("button", "Отмена"); no.type = "button"; no.className = "secondary";
        remove.addEventListener("click", () => { confirmation.hidden = false; yes.focus(); });
        no.addEventListener("click", () => { confirmation.hidden = true; remove.focus(); });
        yes.addEventListener("click", () => { deleteDemoRecipe(recipe.id); navigate("#/recipes"); });
        confirmation.append(el("p", "Удалить этот рецепт из демонстрации?"), yes, no); actions.append(edit, remove, confirmation);
      } else {
        const copy = el("button", "Создать личную копию в демонстрации"); copy.type = "button"; copy.className = "secondary";
        copy.addEventListener("click", () => { const id = crypto.randomUUID(); saveDemoRecipe({ ...recipe, id, source: "mine" }); navigate(`#/recipes/${encodeURIComponent(id)}/edit`); });
        actions.append(copy);
      }
      content.append(actions);
    }
    status.replaceWith(content);
  } catch { if (target.isConnected) status.textContent = "Не удалось загрузить рецепт. Попробуйте позже."; }
}
