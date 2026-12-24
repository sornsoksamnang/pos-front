import { Children, cloneElement, isValidElement } from "react";
import { t } from "@/lib/i18n";

/** Translates plain text children; anything else is left as it is. */
export function translate(children: React.ReactNode) {
  return typeof children === "string" ? t(children) : children;
}

/** Translates the <th>s of a table head. */
export function translateHead(node: React.ReactNode): React.ReactNode {
  return Children.map(node, (child) => {
    if (typeof child === "string") return t(child);
    if (!isValidElement<{ children?: React.ReactNode }>(child)) return child;
    return cloneElement(child, undefined, translateHead(child.props.children));
  });
}
