import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import Input from "./Input";
import Select from "./Select";
import Textarea from "./Textarea";

/**
 * WCAG 1.4.11 regression guard for form-control boundaries.
 *
 * The boundary must reach 3:1 against the surfaces a field is placed on. The
 * token values below are the hex equivalents documented in tokens.css; the
 * rendered colours are verified separately in the browser (jsdom does not
 * apply the stylesheet).
 */

const channel = (value) => {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

const luminance = (hex) => {
  const [r, g, b] = [0, 2, 4].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

const ratio = (a, b) => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};

const TOKENS = {
  field: "5A697E", // --border-field
  surface0: "070B14",
  surface1: "0B1020",
  surface2: "111827",
  // state-danger (#F87171) at 70% over surface-1 — the error border.
  danger: "B15459",
};

const fieldOf = (container) =>
  container.querySelector("input, select, textarea");

describe("form-field boundary contrast (WCAG 1.4.11)", () => {
  it("keeps the boundary at 3:1 or better on every panel surface", () => {
    expect(ratio(TOKENS.field, TOKENS.surface1)).toBeGreaterThanOrEqual(3);
    expect(ratio(TOKENS.field, TOKENS.surface2)).toBeGreaterThanOrEqual(3);
    expect(ratio(TOKENS.field, TOKENS.surface0)).toBeGreaterThanOrEqual(3);
  });

  it("keeps the error boundary above 3:1 as well", () => {
    expect(ratio(TOKENS.danger, TOKENS.surface1)).toBeGreaterThanOrEqual(3);
  });

  it("uses the opaque boundary token in every field primitive", () => {
    const cases = [
      render(<Input label="Email" />).container,
      render(<Select label="Sort by" value="a" onChange={() => {}}><option value="a">A</option></Select>).container,
      render(<Textarea label="Address" />).container,
    ];

    for (const container of cases) {
      const field = fieldOf(container);
      expect(field).toBeTruthy();
      expect(field.className).toContain("border-field");
      expect(field.className).not.toContain("border-white/10");
      // Hover feedback must not drop the boundary under 3:1 (60% muted ink
      // over surface-1 composites to roughly 3.2:1).
      expect(field.className).toContain("hover:border-ink-muted/60");
      // Focus keeps the accent ring.
      expect(field.className).toContain("focus:border-accent-soft");
    }
  });
});
