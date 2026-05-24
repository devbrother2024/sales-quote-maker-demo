export const formatKRW = (value) => {
  const n = Number(value) || 0
  return `${n.toLocaleString('ko-KR')}원`
}

export const computeTotals = (items) => {
  const subtotal = items.reduce(
    (acc, item) =>
      acc + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
    0,
  )
  const vat = Math.round(subtotal * 0.1)
  return { subtotal, vat, total: subtotal + vat }
}

export const savePdf = ({ quoteNo, companyName }) => {
  const originalTitle = document.title
  const companySlug = (companyName || '견적서').trim().replace(/\s+/g, '_')
  document.title = `${quoteNo}_${companySlug}`
  const restore = () => {
    document.title = originalTitle
    window.removeEventListener('afterprint', restore)
  }
  window.addEventListener('afterprint', restore)
  window.print()
}
