/**
 * Shop templates: what kind of shop this is, as config. A template sets the
 * words the shop uses, its size system, whether shoppers filter by who it's
 * for, the product label style, home page defaults and the look (colours and
 * font). The storefront receives the whole template from /storefront, so
 * adding a template is one entry here; a new `card` style or `font` also needs
 * the storefront to know it (it falls back to "plain" and "archivo").
 *
 * Existing shops are "sneakers" (the column default), so nothing changes for them.
 */

export const TEMPLATE_IDS = ["sneakers", "clothing", "general"] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

/**
 * shoe:    sizes come from the UK/US/EU chart; shoppers pick by EU number.
 * apparel: letter or number sizes as printed on the tag (S, M, L, 32).
 * simple:  whatever the shop calls its options; "One size" when there are none.
 */
export type SizeSystem = "shoe" | "apparel" | "simple";

/** Product card label: the shoebox end-label, a garment tag, or nothing extra. */
export type CardStyle = "shoebox" | "tag" | "plain";

/** Fonts the storefront ships with. */
/** Display fonts the storefront ships (labels and loading in lib/theme.ts). */
export type FontId = "archivo" | "bricolage" | "fraunces" | "syne" | "unbounded";

export type ShopTemplate = {
  id: TemplateId;
  name: string;
  /** One line for the template picker. */
  description: string;
  words: {
    /** One thing a shopper buys, and many of them: "pair"/"pairs", "piece"/"pieces". */
    item: string;
    items: string;
    /** How products are grouped (the Category model): "brand"/"brands". */
    group: string;
    groups: string;
  };
  sizes: {
    system: SizeSystem;
    /** What a size is called on the storefront: "EU size", "Size", "Option". */
    label: string;
    /** Sizes the admin can add in one click, in shelf order. */
    presets: string[];
  };
  /** Show the Male / Female / Kids menu and filter. */
  audience: boolean;
  card: CardStyle;
  home: {
    /** Default home sections for a new shop of this kind. */
    sections: ("size" | "brands" | "pay")[];
    heroTitle: string;
    heroText: string;
  };
  /** Browser tab title after the shop name, and the search description. */
  meta: { tagline: string; description: string };
  theme: {
    font: FontId;
    /** Hex colours. accentInk is the text colour on accent. */
    colors: {
      canvas: string;
      paper: string;
      ink: string;
      muted: string;
      rule: string;
      accent: string;
      accentInk: string;
    };
  };
};

export const TEMPLATES: Record<TemplateId, ShopTemplate> = {
  sneakers: {
    id: "sneakers",
    name: "Sneakers",
    description: "Shoes listed by EU size, with UK and US sizes from the chart.",
    words: { item: "pair", items: "pairs", group: "brand", groups: "brands" },
    sizes: { system: "shoe", label: "EU size", presets: [] },
    audience: true,
    card: "shoebox",
    home: {
      sections: ["size", "brands", "pay"],
      heroTitle: "Sneakers in your size.",
      heroText: "Every pair here is one size, one colour. Tap your EU size and the pairs that fit move to the front.",
    },
    meta: {
      tagline: "Sneakers in your size, paid with M-Pesa",
      description: "Pairs listed by EU size. Pay with M-Pesa on your phone.",
    },
    theme: {
      font: "archivo",
      colors: {
        canvas: "#E6E6E3",
        paper: "#FFFFFF",
        ink: "#000000",
        muted: "#5C5C5A",
        rule: "#C9C9C5",
        accent: "#FF4F00",
        accentInk: "#000000",
      },
    },
  },
  clothing: {
    id: "clothing",
    name: "Clothing",
    description: "Tops, bottoms and dresses in letter or waist sizes, as printed on the tag.",
    words: { item: "piece", items: "pieces", group: "category", groups: "categories" },
    sizes: {
      system: "apparel",
      label: "Size",
      presets: ["XS", "S", "M", "L", "XL", "XXL", "3XL", "28", "30", "32", "34", "36", "38", "40"],
    },
    audience: true,
    card: "tag",
    home: {
      sections: ["size", "brands", "pay"],
      heroTitle: "Your size, ready to wear.",
      heroText: "Tap your size and the pieces that fit move to the front. Pay with M-Pesa when you're ready.",
    },
    meta: {
      tagline: "Clothes in your size, paid with M-Pesa",
      description: "Clothing listed by size. Pay with M-Pesa on your phone.",
    },
    theme: {
      font: "bricolage",
      colors: {
        canvas: "#F1ECE3",
        paper: "#FFFCF7",
        ink: "#1B1A17",
        muted: "#69645B",
        rule: "#D6CFC2",
        accent: "#2B3FF5",
        accentInk: "#FFFFFF",
      },
    },
  },
  general: {
    id: "general",
    name: "General",
    description: "Anything else. Products have options only if you add them.",
    words: { item: "item", items: "items", group: "category", groups: "categories" },
    sizes: { system: "simple", label: "Option", presets: ["One size"] },
    audience: false,
    card: "plain",
    home: {
      sections: ["size", "brands", "pay"],
      heroTitle: "New in, ready to order.",
      heroText: "Browse what's in stock and pay with M-Pesa on your phone.",
    },
    meta: {
      tagline: "Shop online, pay with M-Pesa",
      description: "Browse what's in stock and pay with M-Pesa on your phone.",
    },
    theme: {
      font: "archivo",
      colors: {
        canvas: "#F4F4F2",
        paper: "#FFFFFF",
        ink: "#141414",
        muted: "#5E5E5A",
        rule: "#D4D4D0",
        accent: "#141414",
        accentInk: "#FFFFFF",
      },
    },
  },
};

export const isTemplateId = (value: unknown): value is TemplateId =>
  typeof value === "string" && (TEMPLATE_IDS as readonly string[]).includes(value);

/** The shop's template; unknown values (an older or deleted template) fall back to General. */
export const templateFor = (id: string | null | undefined): ShopTemplate =>
  isTemplateId(id) ? TEMPLATES[id] : TEMPLATES.general;

export const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** How a size reads in the admin, orders and receipts: "EU 41" for shoes, "M" otherwise. */
export const sizeLabel = (size: { name: string; value: string } | null | undefined, system: SizeSystem) => {
  if (!size) return "";
  return system === "shoe" ? `EU ${size.value}` : size.name;
};

// Letter sizes in shelf order; anything unknown sorts after numbers, alphabetically.
const LETTER_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "2XL", "3XL", "XXXL", "4XL", "5XL"];
const letterRank = (v: string) => {
  const i = LETTER_ORDER.indexOf(v.trim().toUpperCase());
  return i === -1 ? null : i === 7 ? 6 : i === 9 ? 8 : i; // 2XL = XXL, XXXL = 3XL
};

/**
 * Sort size values the way a shelf reads: letter sizes XS to 5XL, then numbers
 * (EU 36 to 48, waist 28 to 40), then anything else. Same in both repos
 * (storefront lib/sizes.js): keep them in sync.
 */
export const compareSizes = (a: string, b: string) => {
  const la = letterRank(a);
  const lb = letterRank(b);
  if (la !== null || lb !== null) return la === null ? 1 : lb === null ? -1 : la - lb;
  const na = Number(a);
  const nb = Number(b);
  const aNum = a.trim() !== "" && Number.isFinite(na);
  const bNum = b.trim() !== "" && Number.isFinite(nb);
  if (aNum && bNum) return na - nb;
  if (aNum !== bNum) return aNum ? -1 : 1;
  return a.localeCompare(b);
};

/** What the storefront receives. */
export const publicTemplate = (id: string | null | undefined) => templateFor(id);
