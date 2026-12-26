export type ThemeCategory = "dark" | "light" | "neutral" | "special";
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
  { id: "stromness-teal", name: "Stromness Teal", category: "dark", colors: { background: "#052026", surface: "#0b3138", accent: "#36D9C6", secondary: "#0D7F7B", text: "#ecfffc", border: "#155459" } },
  { id: "edukids", name: "Warm Studio", category: "light", colors: { background: "#faf6ee", surface: "#ffffff", accent: "#ea580c", secondary: "#16a34a", text: "#231710", border: "#e7dfd0" } },
  { id: "sage-glass", name: "Sage Glass", category: "light", colors: { background: "#eef6f3", surface: "#ffffff", accent: "#127a68", secondary: "#2563eb", text: "#142620", border: "#d3e4dd" } },
  { id: "sakura", name: "Sakura Pink", category: "light", colors: { background: "#fff6f8", surface: "#fffafb", accent: "#b83c65", secondary: "#95536a", text: "#35202e", border: "#efdde4" } },
  { id: "lavender", name: "Lavender Cloud", category: "light", colors: { background: "#f8f6ff", surface: "#fffaff", accent: "#7052ba", secondary: "#7862aa", text: "#2e2840", border: "#e8e0f3" } },
  { id: "sunshine", name: "Sunshine Cream", category: "light", colors: { background: "#fffbef", surface: "#fffefa", accent: "#885700", secondary: "#80521b", text: "#34290f", border: "#eee4cc" } },
  { id: "ocean", name: "Ocean Breeze", category: "light", colors: { background: "#f2faff", surface: "#ffffff", accent: "#14689f", secondary: "#197b7c", text: "#102b40", border: "#d5e8f1" } },
  { id: "mint", name: "Mint Garden", category: "light", colors: { background: "#f2fbf5", surface: "#fcfffc", accent: "#176b43", secondary: "#4b7257", text: "#153323", border: "#d9eae0" } },
  { id: "peach", name: "Peach Blossom", category: "light", colors: { background: "#fff6f1", surface: "#fffaf7", accent: "#b74b3a", secondary: "#9b5b32", text: "#38271f", border: "#f1ddd2" } },
  { id: "rosegold", name: "Rose Gold", category: "light", colors: { background: "#faf6f2", surface: "#fffdf9", accent: "#92574d", secondary: "#806147", text: "#302825", border: "#e9ded4" } },
  { id: "light", name: "Pure White", category: "light", colors: { background: "#ffffff", surface: "#ffffff", accent: "#6952be", secondary: "#5c6680", text: "#20202a", border: "#e4e5ee" } },
  { id: "pilrig-terracotta", name: "Pilrig Terracotta", category: "light", colors: { background: "#fbf4e8", surface: "#fffaf2", accent: "#b8472a", secondary: "#e07a5f", text: "#2c1610", border: "#ebd9c5" } },
  { id: "tromso-electric", name: "Tromsø Electric", category: "light", colors: { background: "#edf6ff", surface: "#f8fbff", accent: "#2463eb", secondary: "#a78bfa", text: "#0f2042", border: "#cfe2f7" } },
  { id: "army", name: "Borahae Purple · ARMY", category: "special", colors: { background: "#120c22", surface: "#241638", accent: "#c5a5ff", secondary: "#e1caff", text: "#faf6ff", border: "#50366c" } },
  { id: "army-love-yourself", name: "Love Yourself", category: "special", colors: { background: "#1d1025", surface: "#321b34", accent: "#f09acc", secondary: "#c2a3ff", text: "#fff5fd", border: "#66405f" } },
  { id: "army-map-soul", name: "Map of the Soul", category: "special", colors: { background: "#0c1027", surface: "#171d3a", accent: "#9dbaff", secondary: "#c7a8ff", text: "#f3f5ff", border: "#33456e" } },
  { id: "army-spring-day", name: "Spring Day", category: "special", colors: { background: "#111a2b", surface: "#1d2b42", accent: "#b7a9ef", secondary: "#91c5da", text: "#f2f6ff", border: "#3d526d" } },
  { id: "army-dynamite", name: "Dynamite", category: "special", colors: { background: "#211a31", surface: "#342544", accent: "#ffc37b", secondary: "#f29cca", text: "#fff8f1", border: "#69506c" } },
  { id: "demon-slayer-tanjiro", name: "DemonSlayer Tanjiro", category: "special", colors: { background: "#111315", surface: "#1A1D20", accent: "#1B8A75", secondary: "#C92A2A", text: "#F8F9FA", border: "#303738" } },
  { id: "aot", name: "Attack on Titan", category: "special", colors: { background: "#14110F", surface: "#1E1916", accent: "#8C583A", secondary: "#3B596A", text: "#EDE6DC", border: "#6E432A" } },
  { id: "naruto", name: "Naruto · Sage Mode", category: "special", colors: { background: "#0F1219", surface: "#171C28", accent: "#F97316", secondary: "#FACC15", text: "#FFF7ED", border: "#7C3AED" } },
  { id: "one-piece", name: "One Piece · Grand Line", category: "special", colors: { background: "#0B1728", surface: "#12233B", accent: "#E11D48", secondary: "#F59E0B", text: "#F8FAFC", border: "#244775" } },
  { id: "bleach", name: "Bleach · Bankai", category: "special", colors: { background: "#08090C", surface: "#11141B", accent: "#38BDF8", secondary: "#DC2626", text: "#F1F5F9", border: "#1E3A5F" } },
  { id: "warm-greige", name: "Warm Greige", category: "neutral", colors: { background: "#aaa196", surface: "#c0b9af", accent: "#40332a", secondary: "#3f352d", text: "#27221e", border: "#796f64" } },
  { id: "steel-grey", name: "Steel Grey", category: "neutral", colors: { background: "#a3aeb5", surface: "#c1c9ce", accent: "#2d414e", secondary: "#2e4352", text: "#1e272d", border: "#707d85" } },
  { id: "sage-grey", name: "Sage Grey", category: "neutral", colors: { background: "#a4afa6", surface: "#c0c9c1", accent: "#2d4533", secondary: "#2b4333", text: "#202922", border: "#727d73" } },
  { id: "mauve-grey", name: "Mauve Grey", category: "neutral", colors: { background: "#aa9eaa", surface: "#c2b9c1", accent: "#423141", secondary: "#3e2e3f", text: "#2a232a", border: "#7d727d" } },
  { id: "concrete-grey", name: "Concrete Grey", category: "neutral", colors: { background: "#a5adaf", surface: "#c0c6c7", accent: "#303b3e", secondary: "#314044", text: "#252b2d", border: "#747e80" } },
  { id: "oatmeal-luxury", name: "Oatmeal Luxury", category: "neutral", colors: { background: "#e6d8c8", surface: "#f4ece2", accent: "#33342b", secondary: "#6b6152", text: "#23241e", border: "#c7b8a6" } },
];
