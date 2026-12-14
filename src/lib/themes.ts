export type ThemeCategory = "dark" | "light" | "special";
export type ThemeOption = {
  id: string;
  name: string;
  category: ThemeCategory;
  colors: { background: string; surface: string; accent: string; secondary: string; text: string; border: string };
};

export const themes: ThemeOption[] = [
  { id: "purple", name: "Original Purple Dark", category: "dark", colors: { background: "#0c0e15", surface: "#191c29", accent: "#a78bfa", secondary: "#87b8ff", text: "#f1f1f7", border: "#282b39" } },
  { id: "midnight", name: "Midnight Blue", category: "dark", colors: { background: "#07111f", surface: "#101d31", accent: "#70a7ff", secondary: "#6acbd0", text: "#edf4ff", border: "#1c3857" } },
  { id: "emerald", name: "Emerald", category: "dark", colors: { background: "#071711", surface: "#10251c", accent: "#63d6a2", secondary: "#93bd9d", text: "#edf8f2", border: "#1d4936" } },
  { id: "amoled", name: "AMOLED Black", category: "dark", colors: { background: "#000000", surface: "#111111", accent: "#b39cff", secondary: "#d0c4e8", text: "#f7f7f7", border: "#303030" } },
  { id: "sunset", name: "Sunset", category: "dark", colors: { background: "#171513", surface: "#24201d", accent: "#f2a65a", secondary: "#d58a55", text: "#f7f1ea", border: "#493a30" } },
  { id: "sakura", name: "Sakura Pink", category: "light", colors: { background: "#fff6f8", surface: "#fffafb", accent: "#b83c65", secondary: "#95536a", text: "#35202e", border: "#efdde4" } },
  { id: "lavender", name: "Lavender Cloud", category: "light", colors: { background: "#f8f6ff", surface: "#fffaff", accent: "#7052ba", secondary: "#7862aa", text: "#2e2840", border: "#e8e0f3" } },
  { id: "sunshine", name: "Sunshine Cream", category: "light", colors: { background: "#fffbef", surface: "#fffefa", accent: "#885700", secondary: "#80521b", text: "#34290f", border: "#eee4cc" } },
  { id: "ocean", name: "Ocean Breeze", category: "light", colors: { background: "#f2faff", surface: "#ffffff", accent: "#14689f", secondary: "#197b7c", text: "#102b40", border: "#d5e8f1" } },
  { id: "mint", name: "Mint Garden", category: "light", colors: { background: "#f2fbf5", surface: "#fcfffc", accent: "#176b43", secondary: "#4b7257", text: "#153323", border: "#d9eae0" } },
  { id: "peach", name: "Peach Blossom", category: "light", colors: { background: "#fff6f1", surface: "#fffaf7", accent: "#b74b3a", secondary: "#9b5b32", text: "#38271f", border: "#f1ddd2" } },
  { id: "rosegold", name: "Rose Gold", category: "light", colors: { background: "#faf6f2", surface: "#fffdf9", accent: "#92574d", secondary: "#806147", text: "#302825", border: "#e9ded4" } },
  { id: "light", name: "Pure White", category: "light", colors: { background: "#ffffff", surface: "#ffffff", accent: "#6952be", secondary: "#5c6680", text: "#20202a", border: "#e4e5ee" } },
  { id: "army", name: "BTS · ARMY Edition", category: "special", colors: { background: "#120c22", surface: "#241638", accent: "#c5a5ff", secondary: "#e1caff", text: "#faf6ff", border: "#50366c" } },
];
