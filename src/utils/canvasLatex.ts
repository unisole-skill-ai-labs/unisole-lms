const SYMBOL_MAP: Record<string, string> = {
  "\\theta": "θ",
  "\\Theta": "Θ",
  "\\lambda": "λ",
  "\\Lambda": "Λ",
  "\\epsilon": "ε",
  "\\varepsilon": "ε",
  "\\Delta": "Δ",
  "\\delta": "δ",
  "\\alpha": "α",
  "\\beta": "β",
  "\\gamma": "γ",
  "\\Gamma": "Γ",
  "\\pi": "π",
  "\\Pi": "Π",
  "\\omega": "ω",
  "\\Omega": "Ω",
  "\\phi": "φ",
  "\\Phi": "Φ",
  "\\psi": "ψ",
  "\\mu": "μ",
  "\\sigma": "σ",
  "\\Sigma": "Σ",
  "\\rho": "ρ",
  "\\tau": "τ",
  "\\eta": "η",
  "\\nu": "ν",
  "\\implies": "⇒",
  "\\Rightarrow": "⇒",
  "\\rightarrow": "→",
  "\\to": "→",
  "\\leftarrow": "←",
  "\\leftrightarrow": "↔",
  "\\times": "×",
  "\\cdot": "·",
  "\\div": "÷",
  "\\pm": "±",
  "\\le": "≤",
  "\\leq": "≤",
  "\\ge": "≥",
  "\\geq": "≥",
  "\\neq": "≠",
  "\\ne": "≠",
  "\\approx": "≈",
  "\\equiv": "≡",
  "\\propto": "∝",
  "\\infty": "∞",
  "\\circ": "°",
  "\\degree": "°",
  "\\partial": "∂",
  "\\nabla": "∇",
  "\\int": "∫",
  "\\sum": "∑",
  "\\prod": "∏",
  "\\forall": "∀",
  "\\exists": "∃",
  "\\in": "∈",
  "\\notin": "∉",
  "\\subset": "⊂",
  "\\cup": "∪",
  "\\cap": "∩",
  "\\vec": "",
};

const SUP_MAP: Record<string, string> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
  "+": "⁺",
  "-": "⁻",
  "n": "ⁿ",
  "i": "ⁱ",
};

const SUB_MAP: Record<string, string> = {
  "0": "₀",
  "1": "₁",
  "2": "₂",
  "3": "₃",
  "4": "₄",
  "5": "₅",
  "6": "₆",
  "7": "₇",
  "8": "₈",
  "9": "₉",
  "+": "₊",
  "-": "₋",
  "i": "ᵢ",
  "j": "ⱼ",
  "n": "ₙ",
  "x": "ₓ",
};

function convertBracedCmd(str: string, cmd: string, fn: (inner: string) => string): string {
  let out = str;
  let guard = 0;
  while (out.includes(cmd) && guard++ < 25) {
    const idx = out.indexOf(cmd);
    let i = idx + cmd.length;
    while (i < out.length && out[i] === " ") i++;
    if (out[i] !== "{") break;
    let depth = 0;
    const start = i + 1;
    for (; i < out.length; i++) {
      if (out[i] === "{") depth++;
      else if (out[i] === "}") {
        depth--;
        if (depth === 0) break;
      }
    }
    if (depth !== 0) break;
    const inner = out.slice(start, i);
    out = out.slice(0, idx) + fn(inner) + out.slice(i + 1);
  }
  return out;
}

function convertFracs(str: string): string {
  let out = str;
  let guard = 0;
  while (out.includes("\\frac") && guard++ < 25) {
    const idx = out.indexOf("\\frac");
    let i = idx + 5;
    while (i < out.length && out[i] === " ") i++;
    if (out[i] !== "{") break;
    let depth = 0;
    const numStart = i + 1;
    for (; i < out.length; i++) {
      if (out[i] === "{") depth++;
      else if (out[i] === "}") {
        depth--;
        if (depth === 0) break;
      }
    }
    const num = out.slice(numStart, i);
    i++;
    while (i < out.length && out[i] === " ") i++;
    if (out[i] !== "{") break;
    depth = 0;
    const denStart = i + 1;
    for (; i < out.length; i++) {
      if (out[i] === "{") depth++;
      else if (out[i] === "}") {
        depth--;
        if (depth === 0) break;
      }
    }
    const den = out.slice(denStart, i);
    const numStr = num.length > 3 && /[+\-\s]/.test(num) ? `(${num})` : num;
    const denStr = den.length > 3 && /[+\-\s]/.test(den) ? `(${den})` : den;
    out = out.slice(0, idx) + `${numStr}/${denStr}` + out.slice(i + 1);
  }
  return out;
}

/**
 * Converts LaTeX expressions into clean Unicode strings suitable for
 * vector canvas shapes (tldraw / HTML5 Canvas).
 */
export function cleanLatexForCanvas(raw: unknown): string {
  let s = String(raw ?? "");
  if (!s) return "";

  // Strip delimiters
  s = s
    .replace(/\$\$/g, "")
    .replace(/\$/g, "")
    .replace(/\\\(/g, "")
    .replace(/\\\)/g, "")
    .replace(/\\\[/g, "")
    .replace(/\\\]/g, "");

  // Recursive commands
  s = convertFracs(s);
  s = convertBracedCmd(s, "\\sqrt", (inner) => `√(${inner})`);
  s = convertBracedCmd(s, "\\text", (inner) => inner);
  s = convertBracedCmd(s, "\\mathrm", (inner) => inner);
  s = convertBracedCmd(s, "\\mathbf", (inner) => inner);
  s = convertBracedCmd(s, "\\vec", (inner) => `${inner}⃗`);

  // Replace Greek & math symbols (longest keys first)
  const keys = Object.keys(SYMBOL_MAP).sort((a, b) => b.length - a.length);
  for (const k of keys) {
    if (s.includes(k)) {
      s = s.split(k).join(SYMBOL_MAP[k]);
    }
  }

  // Superscripts & subscripts
  s = s.replace(/\^\{([^}]+)\}/g, (_, grp: string) =>
    grp
      .split("")
      .map((ch) => SUP_MAP[ch] ?? ch)
      .join("")
  );
  s = s.replace(/\^([0-9+\-ni])/g, (_, ch: string) => SUP_MAP[ch] ?? `^${ch}`);

  s = s.replace(/_\{([^}]+)\}/g, (_, grp: string) =>
    grp
      .split("")
      .map((ch) => SUB_MAP[ch] ?? ch)
      .join("")
  );
  s = s.replace(/_([0-9+\-ijnx])/g, (_, ch: string) => SUB_MAP[ch] ?? `_${ch}`);

  // Clean up remaining braces / extra whitespace (preserve Windows/code backslashes like C:\Users)
  s = s.replace(/[{}]/g, "").replace(/\s+/g, " ").trim();
  return s;
}

