import { useMemo, useState } from 'react'
import { CONTINENTS, COUNTRY_NAMES, HAN_NAMES, NAME_KINDS, NAMES_SOURCE, namesIn, type CountryName, type NameKind } from '../knowledge/countryNames'
import { nameQuestion, searchNames } from '../search/countryNames'

const KINDS = Object.entries(NAME_KINDS) as [NameKind, string][]

function NameList({ list }: { list: CountryName[] }) {
  return (
    <dl className="kn-names">
      {list.map((c) => (
        <div key={c.name}>
          <dt>{c.name}</dt>
          <dd>
            <b>{c.mean}</b>
            {!c.sure && c.kind !== 'ro' && <span className="tag">còn bàn</span>}
            {c.note && <span className="small">{c.note}</span>}
            {c.map && <span className="muted small">Bản đồ gốc ghi: “{c.map}”.</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function Guess({ pool }: { pool: CountryName[] }) {
  const [n, setN] = useState(0)
  const [score, setScore] = useState<[number, number]>([0, 0])
  const [pick, setPick] = useState<string | null>(null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const q = useMemo(() => nameQuestion(pool), [pool, n])
  if (!q) return null
  return (
    <div className="kn-guess">
      <p>
        Nước nào có tên nghĩa là <b>“{q.answer.mean}”</b>?
      </p>
      <div className="topic-cloud" role="group" aria-label="Chọn nước">
        {q.options.map((o) => (
          <button
            type="button"
            key={o}
            className={`fmt-pill${pick && o === q.answer.name ? ' right' : pick === o ? ' wrong' : ''}`}
            disabled={!!pick}
            onClick={() => {
              setPick(o)
              setScore(([a, b]) => [a + (o === q.answer.name ? 1 : 0), b + 1])
            }}
          >
            {o}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {pick && (
          <>
            <p>
              {pick === q.answer.name ? 'Đúng rồi.' : `Đáp án là ${q.answer.name}.`} {q.answer.note}
            </p>
            <button
              type="button"
              className="small-btn"
              onClick={() => {
                setPick(null)
                setN(n + 1)
              }}
            >
              Câu tiếp
            </button>{' '}
            <span className="muted small">
              Đúng {score[0]}/{score[1]}
            </span>
          </>
        )}
      </div>
    </div>
  )
}

/** Nghĩa của tên các nước: theo một khu vực, hoặc bảng đầy đủ có tìm, lọc và đoán tên. */
export default function CountryNames({ region, onAll }: { region?: string; onAll: () => void }) {
  const [q, setQ] = useState('')
  const [land, setLand] = useState('')
  const [kind, setKind] = useState<NameKind | ''>('')
  const [all, setAll] = useState(false)
  const base = useMemo(() => (region ? namesIn(region) : searchNames(COUNTRY_NAMES, q, CONTINENTS.find(([c]) => c === land)?.[1])), [region, q, land])
  const list = kind ? base.filter((c) => c.kind === kind) : base
  const pool = useMemo(() => (land ? searchNames(COUNTRY_NAMES, '', CONTINENTS.find(([c]) => c === land)![1]) : COUNTRY_NAMES), [land])
  const credit = (
    <p className="muted small">
      Gợi ý từ bộ bản đồ{' '}
      <a href={NAMES_SOURCE.map} target="_blank" rel="noopener noreferrer">
        The Literal Translation of Country Names
      </a>{' '}
      của Credit Card Compare, Claude dịch và sửa lại theo{' '}
      <a href={NAMES_SOURCE.wiki} target="_blank" rel="noopener noreferrer">
        danh mục từ nguyên trên Wikipedia
      </a>
      . Bảng này dùng giấy phép{' '}
      <a href={NAMES_SOURCE.license} target="_blank" rel="noopener noreferrer">
        CC BY-SA 4.0
      </a>
      .
    </p>
  )
  if (region)
    return (
      <section>
        <h3>Tên các nước nghĩa là gì</h3>
        <NameList list={list} />
        <p>
          <button type="button" className="secondary small-btn" onClick={onAll}>
            Xem tên các nước khác
          </button>
        </p>
        {credit}
      </section>
    )
  return (
    <>
      <section>
        <h3>Bảng tra {COUNTRY_NAMES.length} tên</h3>
        <div className="kn-find">
          <input className="search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tên nước hoặc nghĩa: sông, sư tử, thánh…" aria-label="Tìm tên nước hoặc nghĩa" />
          <div className="topic-cloud" role="group" aria-label="Châu lục">
            {['', ...CONTINENTS.map(([c]) => c)].map((c) => (
              <button type="button" key={c} className={`fmt-pill${land === c ? ' active' : ''}`} aria-pressed={land === c} onClick={() => setLand(c)}>
                {c || 'Cả thế giới'}
              </button>
            ))}
          </div>
          <div className="topic-cloud" role="group" aria-label="Tên lấy từ đâu">
            {KINDS.map(([id, name]) => {
              const n = base.filter((c) => c.kind === id).length
              return (
                <button type="button" key={id} className={`fmt-pill${kind === id ? ' active' : ''}`} aria-pressed={kind === id} disabled={!n && kind !== id} onClick={() => setKind(kind === id ? '' : id)}>
                  {name} <span className="n">{n}</span>
                </button>
              )
            })}
          </div>
        </div>
        <p className="muted small" aria-live="polite">
          {list.length} tên. Nhãn “còn bàn” là nghĩa chỉ mới là giả thuyết. Có vài nơi không phải nước độc lập, được ghi chú riêng.
        </p>
        <NameList list={all ? list : list.slice(0, 24)} />
        {list.length > 24 && (
          <button type="button" className="link" onClick={() => setAll(!all)}>
            {all ? 'Thu gọn' : `Xem cả ${list.length} tên`}
          </button>
        )}
        {list.length === 0 && <p className="muted">Không có tên nào khớp.</p>}
        {credit}
      </section>
      <section>
        <h3>Đoán tên nước</h3>
        <Guess key={land} pool={pool} />
      </section>
      <section>
        <h3>Vì sao tiếng Việt gọi là Pháp, Đức, Ý</h3>
        <p>
          Nhiều tên đi qua chữ Hán: người Trung Hoa mượn chữ để ghi âm, người Việt đọc các chữ ấy theo âm Hán Việt rồi rút ngắn. Vì chỉ ghi âm nên đừng giải theo nghĩa từng chữ: Đức không phải vì đạo đức, Mỹ không phải vì đẹp. Trung Quốc, Nhật Bản, Hàn Quốc thì khác, đó là đọc thẳng tên gốc. Nam Phi, Bờ Biển Ngà, Cộng hòa Trung Phi là dịch nghĩa. Hoa Kỳ (花旗) nghĩa là “cờ hoa”, gọi theo lá cờ.
        </p>
        <ul className="kn-han">
          {HAN_NAMES.map(([short, han, full, from]) => (
            <li key={short}>
              <b>{short}</b>
              <span lang="zh-Hant">{han}</span>
              <span className="muted small">
                {full !== short && `${full}, `}từ {from}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
