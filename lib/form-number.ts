// Turns what the doctor typed in a number box into a number.
//
// The number boxes are text inputs with a numeric keyboard, not
// type="number": a browser gives an empty value for text it cannot read in a
// type="number" box ("36,5" or "38 c"), so the form cannot see the mistake and
// the value is lost without a message.

const DECIMAL = /^[+-]?(\d+([.,]\d*)?|[.,]\d+)$/
const SPACE = /[\s\u00a0\u202f]/
// "1 500" or "1 500,50"
const SPACE_GROUPS = /^\d{1,3}([\s\u00a0\u202f]\d{3})+([.,]\d*)?$/
// "1,500": a decimal in French, a thousand in English
const COMMA_GROUPS = /^\d{1,3}(,\d{3})+(\.\d*)?$/

/** Empty box: undefined. Text that is not a number: NaN. */
export function parseDecimalInput(raw: unknown): number | undefined {
  if (raw === null || raw === undefined) return undefined
  if (typeof raw === "number") return raw
  if (typeof raw !== "string") return NaN
  const text = raw.trim()
  if (text === "") return undefined
  return DECIMAL.test(text) ? Number(text.replace(",", ".")) : NaN
}

/**
 * Same, for prices. Accepts spaces between thousands. "1,500" is refused
 * because it has two meanings, and a wrong guess changes the price.
 */
export function parseMoneyInput(raw: unknown): number | undefined {
  if (typeof raw !== "string") return parseDecimalInput(raw)
  const text = raw.trim()
  if (COMMA_GROUPS.test(text)) return NaN
  return parseDecimalInput(SPACE_GROUPS.test(text) ? text.replace(new RegExp(SPACE, "g"), "") : text)
}

/** Stored number to box text. */
export function numberToInput(value: number | null | undefined): string {
  return value === null || value === undefined ? "" : String(value)
}
