const statusElement = document.querySelector<HTMLElement>("#status");

async function checkServer(): Promise<void> {
  try {
    const response = await fetch("/api/health");
    const data: unknown = await response.json();
    if (!response.ok || typeof data !== "object" || data === null || !("status" in data) || data.status !== "ok") {
      throw new Error("Unexpected response");
    }
    if (statusElement) statusElement.textContent = "Сервер доступен.";
  } catch {
    if (statusElement) statusElement.textContent = "Не удалось связаться с сервером.";
  }
}

void checkServer();
