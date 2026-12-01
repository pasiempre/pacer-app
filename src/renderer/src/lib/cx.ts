export const cx = (...c: (string | false | undefined | null)[]): string =>
  c.filter(Boolean).join(' ')
