import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import { formatKRW, computeTotals, savePdf } from './quoteUtils'
import {
  encodeQuote,
  tryDecodeQuote,
  parseViewHash,
  buildShareUrl,
} from './shareCodec'
import { useHashRoute } from './useHashRoute'
import QuoteView from './QuoteView'

const STORAGE_KEY = 'sales-quote-maker:v1'
const SHARE_URL_WARN_LENGTH = 8000

const loadStored = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    return parsed
  } catch {
    return null
  }
}

const todayISO = () => {
  const now = new Date()
  const tz = now.getTimezoneOffset() * 60000
  return new Date(now - tz).toISOString().slice(0, 10)
}

const addDaysISO = (isoDate, days) => {
  const d = new Date(isoDate)
  d.setDate(d.getDate() + days)
  const tz = d.getTimezoneOffset() * 60000
  return new Date(d - tz).toISOString().slice(0, 10)
}

const generateQuoteNo = () => {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const r = String(Math.floor(Math.random() * 900) + 100)
  return `Q-${y}${m}${day}-${r}`
}

const createEmptyItem = () => ({
  id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
  name: '',
  quantity: 1,
  unitPrice: 0,
})

export default function App() {
  const hash = useHashRoute()
  const encoded = parseViewHash(hash)

  if (encoded === null) {
    return <QuoteEditor />
  }
  const result = tryDecodeQuote(encoded)
  if (!result.ok) {
    return <ShareErrorScreen message={result.error} />
  }
  return <QuoteView data={result.data} />
}

function QuoteEditor() {
  const [quoteNo, setQuoteNo] = useState(() => {
    const stored = loadStored()
    return stored?.quoteNo || generateQuoteNo()
  })
  const [client, setClient] = useState(() => {
    const stored = loadStored()
    if (stored?.client) return stored.client
    const issueDate = todayISO()
    return {
      companyName: '',
      contactName: '',
      issueDate,
      validUntil: addDaysISO(issueDate, 30),
    }
  })
  const [items, setItems] = useState(() => {
    const stored = loadStored()
    if (Array.isArray(stored?.items) && stored.items.length > 0) return stored.items
    return [
      { ...createEmptyItem(), name: '컨설팅 서비스', quantity: 1, unitPrice: 1000000 },
    ]
  })
  const [shareLink, setShareLink] = useState(null)

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ quoteNo, client, items }),
      )
    } catch {
      // 저장 공간 초과/비활성화 환경은 조용히 무시
    }
  }, [quoteNo, client, items])

  // 편집 상태가 바뀌면 이전에 만든 공유 링크는 stale이므로 패널을 닫는다.
  const firstShareEffect = useRef(true)
  useEffect(() => {
    if (firstShareEffect.current) {
      firstShareEffect.current = false
      return
    }
    setShareLink(null)
  }, [quoteNo, client, items])

  const resetQuote = () => {
    if (!window.confirm('작성 중인 견적서를 초기화할까요? 모든 입력 내용이 사라집니다.')) {
      return
    }
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      // ignore
    }
    const issueDate = todayISO()
    setQuoteNo(generateQuoteNo())
    setClient({
      companyName: '',
      contactName: '',
      issueDate,
      validUntil: addDaysISO(issueDate, 30),
    })
    setItems([
      { ...createEmptyItem(), name: '컨설팅 서비스', quantity: 1, unitPrice: 1000000 },
    ])
  }

  const updateClient = (field) => (e) =>
    setClient((prev) => ({ ...prev, [field]: e.target.value }))

  const updateItem = (id, field, value) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              [field]:
                field === 'name' ? value : Math.max(0, Number(value) || 0),
            }
          : item,
      ),
    )
  }

  const addItem = () => setItems((prev) => [...prev, createEmptyItem()])

  const removeItem = (id) =>
    setItems((prev) => (prev.length > 1 ? prev.filter((i) => i.id !== id) : prev))

  const handleSavePdf = () =>
    savePdf({ quoteNo, companyName: client.companyName })

  const handleCreateShareLink = async () => {
    let encodedPayload
    try {
      encodedPayload = encodeQuote({ quoteNo, client, items })
    } catch (err) {
      window.alert(`공유 링크를 만들지 못했습니다: ${err.message || err}`)
      return
    }
    const url = buildShareUrl(encodedPayload)
    const tooLong = url.length > SHARE_URL_WARN_LENGTH
    let copied = false
    try {
      await navigator.clipboard.writeText(url)
      copied = true
    } catch {
      copied = false
    }
    setShareLink({ url, copied, tooLong })
  }

  const handleCopyAgain = async () => {
    if (!shareLink) return
    try {
      await navigator.clipboard.writeText(shareLink.url)
      setShareLink({ ...shareLink, copied: true })
    } catch {
      setShareLink({ ...shareLink, copied: false })
    }
  }

  const { subtotal, vat, total } = useMemo(() => computeTotals(items), [items])

  return (
    <div className="page">
      <div className="quote">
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
              <span className="meta-value">{client.issueDate}</span>
            </div>
            <div className="meta-row">
              <span className="meta-label">유효기간</span>
              <span className="meta-value">{client.validUntil}</span>
            </div>
          </div>
        </header>

        <section className="section">
          <div className="section__title">고객 정보</div>
          <div className="grid grid--2">
            <Field label="고객사명">
              <input
                type="text"
                value={client.companyName}
                onChange={updateClient('companyName')}
                placeholder="예) 주식회사 데브브라더스"
              />
            </Field>
            <Field label="담당자명">
              <input
                type="text"
                value={client.contactName}
                onChange={updateClient('contactName')}
                placeholder="예) 김영업 부장"
              />
            </Field>
            <Field label="견적일">
              <input
                type="date"
                value={client.issueDate}
                onChange={updateClient('issueDate')}
              />
            </Field>
            <Field label="유효기간">
              <input
                type="date"
                value={client.validUntil}
                onChange={updateClient('validUntil')}
              />
            </Field>
          </div>
        </section>

        <section className="section">
          <div className="section__title-row">
            <div className="section__title">품목 내역</div>
            <button type="button" className="btn btn--ghost" onClick={addItem}>
              + 품목 추가
            </button>
          </div>

          <div className="items">
            <div className="items__head">
              <div className="col col--no">No.</div>
              <div className="col col--name">품목명</div>
              <div className="col col--qty">수량</div>
              <div className="col col--price">단가</div>
              <div className="col col--amount">금액</div>
              <div className="col col--action" />
            </div>

            {items.map((item, idx) => {
              const amount = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0)
              return (
                <div className="items__row" key={item.id}>
                  <div className="col col--no">{idx + 1}</div>
                  <div className="col col--name">
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) => updateItem(item.id, 'name', e.target.value)}
                      placeholder="품목명을 입력하세요"
                    />
                  </div>
                  <div className="col col--qty">
                    <input
                      type="number"
                      min="0"
                      value={item.quantity}
                      onChange={(e) => updateItem(item.id, 'quantity', e.target.value)}
                    />
                  </div>
                  <div className="col col--price">
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      value={item.unitPrice}
                      onChange={(e) => updateItem(item.id, 'unitPrice', e.target.value)}
                    />
                  </div>
                  <div className="col col--amount amount">{formatKRW(amount)}</div>
                  <div className="col col--action">
                    <button
                      type="button"
                      className="btn btn--icon"
                      onClick={() => removeItem(item.id)}
                      disabled={items.length === 1}
                      aria-label="품목 삭제"
                    >
                      ×
                    </button>
                  </div>
                </div>
              )
            })}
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
              className="btn btn--share"
              onClick={handleCreateShareLink}
              title="견적서를 공유 가능한 링크로 만들기"
            >
              공유 링크 만들기
            </button>
            <button
              type="button"
              className="btn btn--pdf"
              onClick={handleSavePdf}
              title="견적서를 PDF로 저장"
            >
              PDF 저장하기
            </button>
            <button
              type="button"
              className="btn btn--reset"
              onClick={resetQuote}
              title="작성 중인 견적서 초기화"
            >
              새 견적서 작성
            </button>
          </div>
        </footer>

        {shareLink && (
          <SharePanel
            shareLink={shareLink}
            onCopyAgain={handleCopyAgain}
            onClose={() => setShareLink(null)}
          />
        )}
      </div>
    </div>
  )
}

function SharePanel({ shareLink, onCopyAgain, onClose }) {
  return (
    <aside className="share-panel" aria-live="polite">
      <div className="share-panel__head">
        <span className="share-panel__title">공유 링크</span>
        <button
          type="button"
          className="btn btn--icon"
          onClick={onClose}
          aria-label="공유 패널 닫기"
        >
          ×
        </button>
      </div>
      <p className="share-panel__hint">
        {shareLink.copied
          ? '링크가 클립보드에 복사되었습니다. 새 탭에서 열어 미리 볼 수 있습니다.'
          : '자동 복사에 실패했습니다. 아래 링크를 직접 복사해 주세요.'}
      </p>
      {shareLink.tooLong && (
        <p className="share-panel__warn">
          ⚠ 링크가 너무 길어 일부 브라우저에서 잘릴 수 있습니다. 품목 수를
          줄이거나 PDF 저장을 고려해 주세요.
        </p>
      )}
      <div className="share-panel__row">
        <input
          type="text"
          className="share-panel__url"
          value={shareLink.url}
          readOnly
          onFocus={(e) => e.target.select()}
        />
        <button
          type="button"
          className="btn btn--ghost"
          onClick={onCopyAgain}
        >
          {shareLink.copied ? '다시 복사' : '복사'}
        </button>
        <a
          className="btn btn--ghost"
          href={shareLink.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          새 탭에서 열기
        </a>
      </div>
    </aside>
  )
}

function ShareErrorScreen({ message }) {
  const goEditor = () => {
    // hash만 제거하고 편집기로 이동 (편집기의 localStorage 데이터는 보존된다)
    window.location.hash = ''
  }
  return (
    <div className="page">
      <div className="quote share-error">
        <h2 className="share-error__title">공유 링크를 열 수 없습니다</h2>
        <p className="share-error__message">{message}</p>
        <p className="share-error__hint">
          링크가 손상되었거나 잘려서 전달되었을 수 있습니다. 원본 링크를 다시
          확인해 주세요.
        </p>
        <button type="button" className="btn btn--pdf" onClick={goEditor}>
          편집기로 이동
        </button>
      </div>
    </div>
  )
}

function Field({ label, children }) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      {children}
    </label>
  )
}
