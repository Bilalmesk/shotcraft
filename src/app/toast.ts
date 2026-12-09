import { el } from "./util.js";

export function toast(message: string, isError = false): void {
  const root = document.getElementById("toasts")!;
  const node = el("div", { class: `toast${isError ? " error" : ""}` },
    el("span", { class: "dot" }),
    document.createTextNode(message)
  );
  root.append(node);
  setTimeout(() => {
    node.style.transition = "opacity .3s ease, transform .3s ease";
    node.style.opacity = "0";
    node.style.transform = "translateY(6px)";
    setTimeout(() => node.remove(), 300);
  }, 2600);
}
