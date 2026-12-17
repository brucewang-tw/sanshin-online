export function el<T extends keyof HTMLElementTagNameMap>(
  tag: T,
  attrs: Record<string, string | undefined> = {},
  children: Array<Node | string | null | undefined> = [],
): HTMLElementTagNameMap[T] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null) continue;
    if (key === "class") node.className = value;
    else node.setAttribute(key, value);
  }
  for (const child of children) {
    if (child == null) continue;
    node.append(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return node;
}

export function button(
  label: string,
  attrs: Record<string, string | undefined>,
  onClick: () => void,
): HTMLButtonElement {
  const node = el("button", { type: "button", ...attrs }, [label]);
  node.addEventListener("click", onClick);
  return node;
}

export function field(label: string, control: HTMLElement): HTMLLabelElement {
  return el("label", { class: "field" }, [el("span", {}, [label]), control]);
}
