/**
 * cn — join conditional class names.
 *
 * Deliberately tiny: no dependency, no Tailwind conflict resolution.
 * Later class wins only in the sense that CSS order decides, so callers should
 * not rely on `cn("p-2", "p-4")` collapsing to `p-4` — pass one variant.
 *
 * Accepts strings, arrays (nested), and objects of `{ "class": condition }`.
 */
export function cn(...inputs) {
  const out = [];

  const push = (value) => {
    if (!value) return;

    if (typeof value === "string" || typeof value === "number") {
      out.push(String(value));
      return;
    }

    if (Array.isArray(value)) {
      value.forEach(push);
      return;
    }

    if (typeof value === "object") {
      Object.keys(value).forEach((key) => {
        if (value[key]) out.push(key);
      });
    }
  };

  inputs.forEach(push);
  return out.join(" ").replace(/\s+/g, " ").trim();
}

export default cn;
