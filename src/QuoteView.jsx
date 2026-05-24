import { useMemo } from 'react'
import { formatKRW, computeTotals, savePdf } from './quoteUtils'

export default function QuoteView({ data }) {
  const { quoteNo, client, items } = data

  const { subtotal, vat, total } = useMemo(() => computeTotals(items), [items])

  const handleSavePdf = () =>
    savePdf({ quoteNo, companyName: client.companyName })

  return (
    <div className="page">
      <div className="quote quote--readonly">
        <header className="quote__header">
          <div className="quote__brand">
            <div className="quote__brand-mark">QUOTE</div>
            <div>
              <h1 className="quote__title">견 적 서</h1>
              <p className="quote__subtitle">Sales Quotation</p>
            </div>
          </div>
          <div className="quote__meta">
            <div className="meta-row">
              <span className="meta-label">견적번호</span>
              <span className="meta-value">{quoteNo}</span>
            </div>
            <div className="meta-row">
              <span className="meta-label">발행일</span>
              <span className="meta-value">{client.issueDate || '—'}</span>
            </div>
            <div className="meta-row">
              <span className="meta-label">유효기간</span>
              <span className="meta-value">{client.validUntil || '—'}</span>
            </div>
          </div>
        </header>

        <section className="section">
          <div className="section__title">고객 정보</div>
          <div className="grid grid--2">
            <ReadonlyField label="고객사명" value={client.companyName} />
            <ReadonlyField label="담당자명" value={client.contactName} />
            <ReadonlyField label="견적일" value={client.issueDate} />
            <ReadonlyField label="유효기간" value={client.validUntil} />
          </div>
        </section>

        <section className="section">
          <div className="section__title-row">
            <div className="section__title">품목 내역</div>
          </div>

          <div className="items">
            <div className="items__head">
              <div className="col col--no">No.</div>
              <div className="col col--name">품목명</div>
              <div className="col col--qty">수량</div>
              <div className="col col--price">단가</div>
              <div className="col col--amount">금액</div>
            </div>

            {items.length === 0 ? (
              <div className="items__row items__row--empty">
                <div className="col col--name">품목이 없습니다.</div>
              </div>
            ) : (
              items.map((item, idx) => {
                const amount =
                  (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0)
                return (
                  <div
                    className="items__row"
                    key={item.id || `${idx}-${item.name}`}
                  >
                    <div className="col col--no">{idx + 1}</div>
                    <div className="col col--name">
                      <span className="readonly-cell">{item.name || '—'}</span>
                    </div>
                    <div className="col col--qty">
                      <span className="readonly-cell readonly-cell--num">
                        {item.quantity}
                      </span>
                    </div>
                    <div className="col col--price">
                      <span className="readonly-cell readonly-cell--num">
                        {formatKRW(item.unitPrice)}
                      </span>
                    </div>
                    <div className="col col--amount amount">
                      {formatKRW(amount)}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </section>

        <section className="section summary">
          <div className="summary__row">
            <span className="summary__label">소계</span>
            <span className="summary__value">{formatKRW(subtotal)}</span>
          </div>
          <div className="summary__row">
            <span className="summary__label">부가세 (10%)</span>
            <span className="summary__value">{formatKRW(vat)}</span>
          </div>
          <div className="summary__row summary__row--total">
            <span className="summary__label">총 합계 (VAT 포함)</span>
            <span className="summary__value">{formatKRW(total)}</span>
          </div>
          <p className="summary__note">
            본 견적은 샘플이며 실제 계약 조건은 별도 협의가 필요합니다.
          </p>
        </section>

        <footer className="quote__footer">
          <div>
            <p>본 견적서는 발행일로부터 유효기간 내에 한해 유효합니다.</p>
            <p>견적 내용 관련 문의는 담당자에게 연락 부탁드립니다.</p>
          </div>
          <div className="quote__actions">
            <button
              type="button"
              className="btn btn--pdf"
              onClick={handleSavePdf}
              title="견적서를 PDF로 저장"
            >
              PDF 저장하기
            </button>
            <a
              className="btn btn--reset"
              href={window.location.pathname}
              title="편집기로 이동"
            >
              내 견적서 편집하기
            </a>
          </div>
        </footer>
      </div>
    </div>
  )
}

function ReadonlyField({ label, value }) {
  return (
    <div className="field">
      <span className="field__label">{label}</span>
      <div className="readonly-value">{value || '—'}</div>
    </div>
  )
}
