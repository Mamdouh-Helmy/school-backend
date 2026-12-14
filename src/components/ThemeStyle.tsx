export function ThemeStyle({ color }: { color?: string }) {
  // اللون الافتراضي بيسيب التصميم الأصلي زي ما هو
  if (!color || !/^#[0-9a-f]{6}$/i.test(color) || color.toLowerCase() === "#1d4ed8") return null;

  const dark = (p: number) => `color-mix(in srgb, ${color} ${p}%, #020617)`;

  const css = `
    html:root {
      --navy-950: ${dark(35)};
      --navy-900: ${dark(50)};
      --navy-800: ${dark(70)};
      --blue-700: ${dark(85)};
      --blue-600: ${color};
    }
    html :is(.portal-layout, .auth-screen, .lp) {
      --navy: ${dark(35)};
      --navy-2: ${dark(50)};
      --blue: ${color};
      --blue-2: ${dark(85)};
    }
  `;

  return <style>{css}</style>;
}