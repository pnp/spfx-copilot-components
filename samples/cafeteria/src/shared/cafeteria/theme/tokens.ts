export type CcTheme = "light" | "dark"

const shared = {
  ink: "#26214A",
  lime: "#C6E36A",
  accent: "#7B6CF0",
  star: "#F4B740",
  leaf: "#2E7D5B",
  coral: "#E0533D",
  amberIcon: "#F2A93B",
  boardForeground: "#EEECF8",
  boardMuted: "#B3AED6",
  boardFaint: "#9FB0B3",
  boardGlass: "rgba(255,255,255,.08)",
  railGlass: "rgba(255,255,255,.55)",
  railBorder: "rgba(255,255,255,.75)",
  white: "#FFFFFF",
  railFuture: "rgba(198,227,106,.38)",
  railPast: "rgba(255,255,255,.18)",
}

const light = {
  ...shared,
  text: "#22203A",
  muted: "#5E5B78",
  faint: "#8D8AA6",
  plate: "#FFFFFF",
  line: "#E4E1F0",
  lineStrong: "#D3CFE7",
  glass: "rgba(255,255,255,.42)",
  accentSoft: "#ECE9FE",
  accentInk: "#26214A",
  focus: "#5B4BD6",
  leafSoft: "#DDF2E6",
  leafInk: "#1E6345",
  amberSoft: "#FFF1D6",
  amberInk: "#8A5A00",
  coralSoft: "#FDE4DF",
  coralInk: "#A8301C",
  veg: "#2E8B3E",
  nonveg: "#8A3B12",
  surface:
    "radial-gradient(120% 85% at 0% 0%, #E3F3B8 0%, rgba(227,243,184,0) 58%), radial-gradient(110% 95% at 100% 0%, #D9D1FA 0%, rgba(217,209,250,0) 60%), radial-gradient(100% 80% at 55% 110%, #CDEDEA 0%, rgba(205,237,234,0) 62%), linear-gradient(135deg, #F7F7FB 0%, #EEF2FA 100%)",
  board: "linear-gradient(120deg, #231E45 0%, #352C6E 100%)",
}

const dark: typeof light = {
  ...light,
  text: "#ECEAF6",
  muted: "#ABA7C6",
  faint: "#837FA2",
  plate: "#221F3A",
  line: "#332F52",
  lineStrong: "#433E66",
  glass: "rgba(24,22,42,.62)",
  accentSoft: "#2D2858",
  accentInk: "#ECEAF6",
  focus: "#C6E36A",
  leafSoft: "#173126",
  leafInk: "#8FD1AE",
  amberSoft: "#3A2F14",
  amberInk: "#F6CD74",
  coralSoft: "#3C1E17",
  coralInk: "#F4A595",
  veg: "#4CB35E",
  nonveg: "#D07A45",
  railGlass: "rgba(255,255,255,.05)",
  railBorder: "rgba(255,255,255,.08)",
  surface:
    "radial-gradient(120% 85% at 0% 0%, #26391C 0%, rgba(38,57,28,0) 58%), radial-gradient(110% 95% at 100% 0%, #30286A 0%, rgba(48,40,106,0) 60%), radial-gradient(100% 80% at 55% 110%, #113633 0%, rgba(17,54,51,0) 62%), linear-gradient(135deg, #17142A 0%, #151326 100%)",
  board: "linear-gradient(120deg, #0F0D1E 0%, #221C48 100%)",
}

type Key = keyof typeof light

const cssName = (key: string): string =>
  `--cc-${key.replace(/[A-Z]/g, (match) => `-${match.toLowerCase()}`)}`

export function ccThemeStyle(theme: CcTheme): Record<string, string> {
  const values = theme === "dark" ? dark : light
  return (Object.keys(values) as Key[]).reduce<Record<string, string>>((style, key) => {
    style[cssName(key)] = values[key]
    return style
  }, {})
}

export const ccVars = (Object.keys(light) as Key[]).reduce<Record<Key, string>>(
  (variables, key) => {
    variables[key] = `var(${cssName(key)})`
    return variables
  },
  {} as Record<Key, string>,
)

export const ccVisualTokens = {
  fontDisplay: '"Archivo", "Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif',
  fontMono: '"IBM Plex Mono", Consolas, ui-monospace, monospace',
  radiusXl: "20px",
  radiusL: "14px",
  radiusM: "12px",
  radiusS: "10px",
  shadowCard: "0 10px 30px rgba(38,33,74,.08)",
  shadowRaised: "0 8px 22px rgba(38,33,74,.14)",
}
