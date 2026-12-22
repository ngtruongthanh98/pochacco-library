/**
 * Các cách viết tương đương. Một người được phiên âm nhiều kiểu trên sách Việt: gõ kiểu nào cũng phải ra đủ sách.
 * So trên chữ có dấu, vì bỏ dấu thì "Mác" lẫn với "Hàn Mặc Tử".
 */
export const NAME_GROUPS: { forms: string[]; match: RegExp; person?: boolean }[] = [
  { forms: ['Marx', 'Mác'], match: /(?<!\p{L})(?:marx|mác|mácx|các-?mác)(?!\p{L})/iu, person: true },
  { forms: ['Engels', 'Ăngghen', 'Enghen'], match: /(?<!\p{L})(?:engels|[ăa]ng-?gh?en|enghen|ph\.?\s*[ăa]ngghen)(?!\p{L})/iu, person: true },
  { forms: ['Lenin', 'Lênin', 'Lê nin'], match: /(?<!\p{L})l[eê][-\s]?nin(?!\p{L})/iu, person: true },
  { forms: ['Stalin', 'Xtalin', 'Xta lin'], match: /(?<!\p{L})(?:stalin|xít?[-\s]?ta[-\s]?lin|xta[-\s]?lin)(?!\p{L})/iu, person: true },
  { forms: ['Hegel', 'Hêghen'], match: /(?<!\p{L})(?:hegel|hê-?gh?en)(?!\p{L})/iu, person: true },
  { forms: ['Feuerbach', 'Phoiơbắc', 'Phơbách'], match: /(?<!\p{L})(?:feuerbach|phoi-?ơ-?b[aáắ]c?h?|phơ-?bách)(?!\p{L})/iu, person: true },
  { forms: ['Aristotle', 'Arixtốt', 'Aristote'], match: /(?<!\p{L})(?:aristotle|aristote|aristoteles|a-?r[ií][xs]-?t[oôố]t)(?!\p{L})/iu, person: true },
  { forms: ['Plato', 'Platon', 'Platôn'], match: /(?<!\p{L})(?:plato|platon|platôn|pla-?tông)(?!\p{L})/iu, person: true },
  { forms: ['Socrates', 'Xôcrát', 'Socrate'], match: /(?<!\p{L})(?:socrates?|xô-?crát)(?!\p{L})/iu, person: true },
  // Hai cách viết lẫn lộn trên bìa sách: "Câu truyện triết học", "Câu chuyện triết học".
  { forms: ['chuyện', 'truyện'], match: /(?<!\p{L})(?:chuyện|truyện)(?!\p{L})/iu },
]

export const aliasesIn = (text: string): string[] => {
  const t = text.normalize('NFC')
  return NAME_GROUPS.flatMap((g) => (g.match.test(t) ? g.forms : []))
}
