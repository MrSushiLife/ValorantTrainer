// Chargé avant la page pour éviter un flash de la mauvaise couleur
(() => {
  const mq = matchMedia("(prefers-color-scheme: dark)");
  window.setTheme = (t) => {
    if (t) try { localStorage.setItem("vt.theme", JSON.stringify(t)); } catch {}
    let k = "auto"; try { k = JSON.parse(localStorage.getItem("vt.theme")) || "auto"; } catch {}
    const dark = k === "dark" || (k === "auto" && mq.matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.querySelector("meta[name=theme-color]").content = dark ? "#000000" : "#ffffff";
    return k;
  };
  mq.addEventListener("change", () => window.setTheme()); window.setTheme();
})();
