// Состояние черновика существует только в памяти текущей страницы.
let dirtyCheck: (() => boolean) | null = null;
let renderRoute: (() => void) | null = null;
let currentIndex = 0;
let currentUrl = "";
let restoring = false;
const stateKey = "cookbookNavigationIndex";

export function trackUnsaved(check: () => boolean): () => void {
  dirtyCheck = check;
  return () => { if (dirtyCheck === check) dirtyCheck = null; };
}

function allowLeaving(): boolean {
  if (!dirtyCheck?.()) return true;
  return window.confirm("В рецепте есть несохранённые изменения. Покинуть страницу и потерять их?");
}

export function navigate(url: string): void {
  const destination = new URL(url, location.href);
  if (destination.href === location.href || !allowLeaving()) return;
  dirtyCheck = null;
  currentIndex++;
  history.pushState({ [stateKey]: currentIndex }, "", destination.href);
  currentUrl = location.href;
  renderRoute?.();
}

export function installNavigation(render: () => void): void {
  renderRoute = render;
  const savedIndex: unknown = history.state?.[stateKey];
  currentIndex = typeof savedIndex === "number" && Number.isSafeInteger(savedIndex) ? savedIndex : 0;
  currentUrl = location.href;
  history.replaceState({ ...history.state, [stateKey]: currentIndex }, "", currentUrl);

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const anchor = target.closest("a[href]");
    if (!(anchor instanceof HTMLAnchorElement) || anchor.target || anchor.hasAttribute("download")) return;
    const destination = new URL(anchor.href, location.href);
    if (destination.origin !== location.origin || destination.pathname !== location.pathname || destination.search !== location.search || (destination.hash && !destination.hash.startsWith("#/"))) return;
    event.preventDefault();
    navigate(destination.href);
  });

  window.addEventListener("beforeunload", (event) => {
    if (dirtyCheck?.()) { event.preventDefault(); event.returnValue = ""; }
  });

  window.addEventListener("popstate", (event: PopStateEvent) => {
    if (restoring) { restoring = false; currentUrl = location.href; return; }
    const destinationIndex: unknown = event.state?.[stateKey];
    if (!allowLeaving()) {
      if (typeof destinationIndex === "number") {
        restoring = true;
        history.go(currentIndex - destinationIndex);
      } else {
        history.pushState({ [stateKey]: currentIndex }, "", currentUrl);
      }
      return;
    }
    dirtyCheck = null;
    currentIndex = typeof destinationIndex === "number" ? destinationIndex : currentIndex;
    currentUrl = location.href;
    render();
  });

  // Ручное изменение фрагмента адреса не проходит через обработчик ссылок.
  window.addEventListener("hashchange", () => {
    if (restoring || location.href === currentUrl) return;
    if (!allowLeaving()) { history.replaceState({ [stateKey]: currentIndex }, "", currentUrl); return; }
    dirtyCheck = null;
    currentIndex++;
    history.replaceState({ [stateKey]: currentIndex }, "", location.href);
    currentUrl = location.href;
    render();
  });
}
