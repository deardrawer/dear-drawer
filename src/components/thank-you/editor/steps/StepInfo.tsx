'use client'
// ② 정보 — 내 청첩장에서 불러오기 또는 직접 입력 (청첩장 원본은 읽기만 함)
import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useThankYouDocStore } from '@/store/thankYou/docStore'
import { importFromInvitation, isImportableInvitation, type InvitationRowLike } from '@/lib/thank-you/importInvitation'
import { dateKo } from '@/lib/thank-you/text'
import type { ParentName, Person } from '@/lib/thank-you/schema'
import { Divider, inputCls, Label, Section, Seg, Toggle } from '../ui'

const RELATIONS_SON = ['장남', '차남', '삼남', '막내', '아들']
const RELATIONS_DAUGHTER = ['장녀', '차녀', '삼녀', '막내', '딸']

function nameParts(full: string): Pick<Person, 'name' | 'fullName'> {
  const f = full.replace(/\s+/g, '')
  return { fullName: f, name: /^[가-힣]{3}$/.test(f) ? f.slice(1) : f }
}

function ImportBox() {
  const { doc, applyImport } = useThankYouDocStore()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<InvitationRowLike[] | null>(null)
  const [pending, setPending] = useState<InvitationRowLike | null>(null)
  const c = doc.common
  const hasData = !!(c.groom.name || c.bride.name || c.weddingDate)

  const openList = async () => {
    setOpen(true)
    if (rows) return
    setLoading(true)
    try {
      const res = await fetch('/api/invitations')
      const j = await res.json() as { invitations?: (InvitationRowLike & { title?: string | null })[] }
      setRows((j.invitations || []).filter(isImportableInvitation))
    } catch {
      setRows([])
    } finally {
      setLoading(false)
    }
  }
  const choose = (row: InvitationRowLike) => {
    if (hasData) { setPending(row); return }
    applyImport(importFromInvitation(row), 'replace'); setOpen(false)
  }
  const confirm = (mode: 'fill' | 'replace') => {
    if (pending) applyImport(importFromInvitation(pending), mode)
    setPending(null); setOpen(false)
  }
  const sourceRow = rows?.find(r => r.id === c.source?.invitationId)

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-[#2C2824]">내 청첩장에서 불러오기</p>
          {c.source && <p className="text-xs text-gray-500 mt-0.5 truncate">불러온 청첩장 · {sourceRow ? `${sourceRow.groom_name || ''} & ${sourceRow.bride_name || ''}` : '선택됨'}</p>}
        </div>
        <button type="button" onClick={() => (open ? setOpen(false) : openList())} className="shrink-0 neu-btn px-4 h-9 text-xs rounded-xl">
          {open ? '닫기' : c.source ? '다시 불러오기' : '불러오기'}
        </button>
      </div>
      {open && (
        <div className="space-y-2">
          {loading && <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>}
          {!loading && rows?.length === 0 && <p className="text-xs text-gray-500 py-2">불러올 청첩장이 없어요</p>}
          {!loading && !pending && rows?.map(r => (
            <button key={r.id} type="button" onClick={() => choose(r)} className="w-full text-left px-3 py-2.5 rounded-xl border border-gray-200 hover:border-[#A37E69] transition-colors">
              <p className="text-sm text-[#2C2824]">{(r as { title?: string | null }).title || `${r.groom_name || '신랑'} & ${r.bride_name || '신부'}`}</p>
              <p className="text-xs text-gray-400 mt-0.5">{dateKo(r.wedding_date || '') || r.wedding_date || ''}</p>
            </button>
          ))}
          {pending && (
            <div className="space-y-2">
              <p className="text-xs text-gray-600">이미 입력한 정보가 있어요</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => confirm('fill')} className="flex-1 neu-btn h-10 text-xs rounded-xl">빈 칸만 채우기</button>
                <button type="button" onClick={() => confirm('replace')} className="flex-1 neu-btn-primary h-10 text-xs rounded-xl">모두 바꾸기</button>
              </div>
              <button type="button" onClick={() => setPending(null)} className="w-full text-xs text-gray-400 py-1">취소</button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function ParentRow({ label, value, onChange }: { label: string; value?: ParentName; onChange: (v: ParentName | undefined) => void }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-12 shrink-0 text-xs text-gray-500">{label}</span>
      <input
        className={inputCls}
        value={value?.name || ''}
        placeholder="성함"
        onChange={(e) => onChange(e.target.value ? { ...value, name: e.target.value } : undefined)}
      />
      <button
        type="button"
        onClick={() => value?.name && onChange({ ...value, deceased: !value.deceased })}
        aria-pressed={!!value?.deceased}
        className={`shrink-0 h-11 px-3 rounded-xl border text-xs transition-colors ${value?.deceased ? 'border-[#A37E69] bg-[#A37E69]/10 text-[#2C2824]' : 'border-gray-200 text-gray-400'}`}
      >
        故
      </button>
    </div>
  )
}

/** 호칭 — 자주 쓰는 호칭 고르기 + 직접 입력 (예: 셋째 · 외동딸) */
function RelationPicker({ value, options, onChange }: { value: string; options: string[]; onChange: (v: string) => void }) {
  const isPreset = !value || options.includes(value)
  const [custom, setCustom] = useState(!isPreset)
  const on = custom || !isPreset
  const chip = (active: boolean) => `px-3 py-1.5 rounded-full border text-xs transition-colors ${active ? 'border-[#A37E69] bg-[#A37E69]/10 text-[#2C2824]' : 'border-gray-200 text-gray-500 hover:bg-gray-50'}`
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {options.map(o => (
          <button key={o} type="button" onClick={() => { setCustom(false); onChange(value === o ? '' : o) }} className={chip(!on && value === o)}>{o}</button>
        ))}
        <button type="button" onClick={() => { if (on) { setCustom(false); onChange('') } else { setCustom(true); onChange('') } }} className={chip(on)}>직접 입력</button>
      </div>
      {on && (
        <input
          autoFocus={custom && !value}
          className={inputCls}
          value={value}
          maxLength={8}
          placeholder="호칭"
          onChange={(e) => onChange(e.target.value.replace(/\s+/g, ' ').replace(/^ /, ''))}
          aria-label="호칭 직접 입력"
        />
      )}
    </div>
  )
}

function PersonCard({ side }: { side: 'groom' | 'bride' }) {
  const { doc, updateCommon } = useThankYouDocStore()
  const p = doc.common[side]
  const set = (patch: Partial<Person>) => updateCommon(c => ({ ...c, [side]: { ...c[side], ...patch } }))
  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold text-[#2C2824]">{side === 'groom' ? '신랑' : '신부'}</p>
      <div className="grid grid-cols-2 gap-2">
        <input className={inputCls} value={p.fullName ?? p.name} placeholder={side === 'groom' ? '한지훈' : '윤서연'} onChange={(e) => set(nameParts(e.target.value))} aria-label="이름" />
        <input className={inputCls} value={p.nameEn || ''} placeholder={side === 'groom' ? 'Jihun' : 'Seoyeon'} onChange={(e) => set({ nameEn: e.target.value })} aria-label="영문 이름" />
      </div>
      <ParentRow label="아버지" value={p.father} onChange={(v) => set({ father: v })} />
      <ParentRow label="어머니" value={p.mother} onChange={(v) => set({ mother: v })} />
      <RelationPicker value={p.relation || ''} options={side === 'groom' ? RELATIONS_SON : RELATIONS_DAUGHTER} onChange={(relation) => set({ relation })} />
    </div>
  )
}

export default function StepInfo() {
  const { doc, updateCommon } = useThankYouDocStore()
  const c = doc.common
  return (
    <div className="p-6 space-y-7">
      <ImportBox />

      <Section title="보내는 사람">
        <Seg
          value={c.sender.type}
          options={[{ value: 'couple', label: '신랑 · 신부' }, { value: 'hosts', label: '혼주' }]}
          onChange={(type) => updateCommon(x => ({ ...x, sender: { ...x.sender, type, hostSide: x.sender.hostSide || 'groom' } }))}
        />
        {c.sender.type === 'hosts' && (
          <Seg
            size="sm"
            value={c.sender.hostSide || 'groom'}
            options={[{ value: 'groom', label: '신랑 측' }, { value: 'bride', label: '신부 측' }, { value: 'both', label: '양가' }]}
            onChange={(hostSide) => updateCommon(x => ({ ...x, sender: { ...x.sender, hostSide } }))}
          />
        )}
      </Section>

      <Divider />
      <PersonCard side="groom" />
      <Divider />
      <PersonCard side="bride" />
      <Toggle checked={c.showParents} onChange={(showParents) => updateCommon(x => ({ ...x, showParents }))} label="부모님 성함 표시" />

      <Divider />
      <Section title="예식">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>예식일</Label>
            <input type="date" className={inputCls} value={c.weddingDate} onChange={(e) => updateCommon(x => ({ ...x, weddingDate: e.target.value }))} />
          </div>
          <div>
            <Label>예식 시간</Label>
            <input type="time" className={inputCls} value={c.weddingTime || ''} onChange={(e) => updateCommon(x => ({ ...x, weddingTime: e.target.value }))} />
          </div>
        </div>
      </Section>
    </div>
  )
}
