export type SakanaIconsId =
  | "sakana-statusbar";

export type SakanaIconsKey =
  | "SakanaStatusbar";

export enum SakanaIcons {
  SakanaStatusbar = "sakana-statusbar",
}

export const SAKANA_ICONS_CODEPOINTS: { [key in SakanaIcons]: string } = {
  [SakanaIcons.SakanaStatusbar]: "61697",
};
