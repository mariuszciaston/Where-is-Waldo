const portraits: Record<string, string> = {
  odlaw: "/images/odlaw.png",
  waldo: "/images/waldo.png",
  wenda: "/images/wenda.png",
  wizard: "/images/wizard.png",
};

export function targetPortrait(name: string): string | undefined {
  const character = name.trim().toLowerCase().split(/\s+/)[0];
  return portraits[character];
}
