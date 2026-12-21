const root = document.documentElement;
const toggle = document.getElementById("theme");
const label = () => { toggle.textContent = root.dataset.theme === "dark" ? "Light mode" : "Dark mode"; };
label();
toggle.addEventListener("click", () => {
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  try { localStorage.setItem("theme", root.dataset.theme); } catch (e) {}
  label();
});

const tools = document.querySelector(".tools");
if (tools) {
  tools.hidden = false;
  const search = document.getElementById("search");
  const buttons = [...tools.querySelectorAll("button")];
  const items = [...document.querySelectorAll(".item")];
  let category = "";
  const apply = () => {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const item of items) {
      const text = (item.textContent + " " + item.dataset.categories).toLowerCase();
      const ok = (!category || item.dataset.categories.split("|").includes(category)) && words.every(w => text.includes(w));
      item.hidden = !ok;
      if (ok) shown++;
    }
    document.getElementById("empty").hidden = shown > 0;
  };
  search.addEventListener("input", apply);
  for (const b of buttons) b.addEventListener("click", () => {
    category = b.dataset.filter;
    for (const o of buttons) o.setAttribute("aria-pressed", String(o === b));
    apply();
  });
}
