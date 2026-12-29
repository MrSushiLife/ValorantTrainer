// Chargé avant la page pour éviter un flash de la mauvaise couleur
window.setTheme = (t) => {
  if (t) try { localStorage.setItem("vt.theme", JSON.stringify(t)); } catch {}
  let k = "nuit"; try { k = JSON.parse(localStorage.getItem("vt.theme")); } catch {}
  if (k !== "rose") k = "nuit";
  document.documentElement.dataset.theme = k;
  document.querySelector("meta[name=theme-color]").content = k === "rose" ? "#ff9ecb" : "#0f1923";
  return k;
};
window.setTheme();
