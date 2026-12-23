export function codeText(node: Node): string {
  if (node.nodeType === 3) return node.textContent ?? "";
  if (
    node.nodeType === 1 &&
    (node as Element).hasAttribute("data-rte-code-actions")
  ) {
    return "";
  }

  if (node.nodeType === 1 && (node as Element).tagName === "BR") {
    return (node as Element).hasAttribute("data-rte-code-sentinel") ? "" : "\n";
  }

  let text = "";
  for (const child of Array.from(node.childNodes)) {
    const block =
      child.nodeType === 1 && /^(DIV|P)$/.test((child as Element).tagName);

    if (block && text && !text.endsWith("\n")) text += "\n";
    text += codeText(child);
  }

  return text;
}
