/** KRW 문자열(#61) → "29,000원". 숫자가 아니면 그대로 */
export function formatPrice(price: string) {
  const amount = Number(price)
  return Number.isFinite(amount) ? `${amount.toLocaleString('ko-KR')}원` : price
}
