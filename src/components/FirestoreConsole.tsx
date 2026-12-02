import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore'
import {
  Braces,
  ChevronLeft,
  Copy,
  Database,
  FileText,
  FolderOpen,
  Layers,
  ListTree,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react'
import { auth, db } from '../lib/firebase'
import { OperationType, handleFirestoreError } from '../lib/firestoreError'
import {
  ROOT_COLLECTIONS,
  formatFieldForEditor,
  formatFieldPreview,
  getSuggestedSubcollections,
  inferFieldType,
  isValidFirestoreSegment,
  parseDocumentJsonInput,
  parseFieldValue,
  parseFirestorePath,
  stripDangerousKeys,
  type FirestoreFieldType,
} from '../lib/firestoreConsole'
import { Confirm, Empty, Field, Modal, SearchBox, useToast } from './ui'

interface DocRecord {
  id: string
  data: Record<string, unknown>
}

const FIELD_TYPES: { value: FirestoreFieldType; label: string }[] = [
  { value: 'string', label: 'نص (string)' },
  { value: 'number', label: 'رقم (number)' },
  { value: 'boolean', label: 'منطقي (boolean)' },
  { value: 'null', label: 'فارغ (null)' },
  { value: 'array', label: 'مصفوفة (array)' },
  { value: 'map', label: 'كائن (map)' },
]

function primaryDocSummary(data: Record<string, unknown>): string {
  for (const key of ['name', 'title', 'subject', 'storeName', 'email', 'planName', 'heroTitle']) {
    const val = data[key]
    if (typeof val === 'string' && val.trim()) {
      return val.trim().slice(0, 48)
    }
  }
  const count = Object.keys(data).length
  return `${count} ${count === 1 ? 'حقل' : 'حقول'}`
}

export default function FirestoreConsole({ initialPath }: { initialPath?: string | null }) {
  const toast = useToast()
  const [collectionPath, setCollectionPath] = useState('stores')
  const [pathInput, setPathInput] = useState('stores')
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null)
  const [docLimit, setDocLimit] = useState(100)
  const [reloadNonce, setReloadNonce] = useState(0)
  const [docs, setDocs] = useState<DocRecord[]>([])
  const [loadingDocs, setLoadingDocs] = useState(true)
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const [editorMode, setEditorMode] = useState<'fields' | 'json'>('fields')
  const [editingFieldKey, setEditingFieldKey] = useState<string | null>(null)
  const [editingFieldType, setEditingFieldType] = useState<FirestoreFieldType>('string')
  const [editingFieldValue, setEditingFieldValue] = useState('')
  const [showAddField, setShowAddField] = useState(false)
  const [newFieldKey, setNewFieldKey] = useState('')
  const [newFieldType, setNewFieldType] = useState<FirestoreFieldType>('string')
  const [newFieldValue, setNewFieldValue] = useState('')

  const [rawJson, setRawJson] = useState('{}')
  const [busy, setBusy] = useState(false)

  const [customSubsByDoc, setCustomSubsByDoc] = useState<Record<string, string[]>>({})
  const [subInput, setSubInput] = useState('')

  const [showAddDoc, setShowAddDoc] = useState(false)
  const [newDocId, setNewDocId] = useState('')
  const [newDocJson, setNewDocJson] = useState('{\n  \n}')

  const [cloneModal, setCloneModal] = useState<DocRecord | null>(null)
  const [cloneDocId, setCloneDocId] = useState('')

  const [confirmDeleteDoc, setConfirmDeleteDoc] = useState<DocRecord | null>(null)
  const [confirmDeleteField, setConfirmDeleteField] = useState<string | null>(null)

  useEffect(() => {
    if (!initialPath) return
    try {
      const parsed = parseFirestorePath(initialPath)
      setCollectionPath(parsed.collectionPath)
      setPathInput(parsed.collectionPath)
      setSelectedDocId(parsed.documentId)
      setEditingFieldKey(null)
      setShowAddField(false)
    } catch {
      // ignore invalid initial path
    }
  }, [initialPath])

  useEffect(() => {
    if (!auth?.currentUser || !db) return
    let parsed: ReturnType<typeof parseFirestorePath>
    try {
      parsed = parseFirestorePath(collectionPath)
    } catch (e) {
      setLoadErr((e as Error).message)
      setLoadingDocs(false)
      return
    }
    if (!parsed.isCollection) return

    setLoadingDocs(true)
    setLoadErr(null)
    const segs = parsed.segments
    const colRef = collection(db, segs[0], ...segs.slice(1))
    const q = query(colRef, limit(docLimit))

    return onSnapshot(
      q,
      (snap) => {
        const list: DocRecord[] = snap.docs.map((d) => ({
          id: d.id,
          data: d.data() as Record<string, unknown>,
        }))
        setDocs(list)
        setLoadingDocs(false)
        setLoadErr(null)
      },
      (err) => {
        setLoadingDocs(false)
        setLoadErr(err.message)
        if (!auth?.currentUser) return
        try {
          handleFirestoreError(err, OperationType.LIST, collectionPath)
        } catch {
          /* logged */
        }
      },
    )
  }, [collectionPath, docLimit, reloadNonce])

  const selectedDoc = useMemo(
    () => (selectedDocId ? docs.find((d) => d.id === selectedDocId) ?? null : null),
    [docs, selectedDocId],
  )

  useEffect(() => {
    if (selectedDoc) {
      setRawJson(JSON.stringify(selectedDoc.data, null, 2))
    } else {
      setRawJson('{}')
    }
    setEditingFieldKey(null)
    setShowAddField(false)
  }, [selectedDoc?.id, selectedDoc?.data])

  const filteredDocs = useMemo(() => {
    const t = search.trim().toLowerCase()
    if (!t) return docs
    return docs.filter((d) => {
      if (d.id.toLowerCase().includes(t)) return true
      try {
        return JSON.stringify(d.data).toLowerCase().includes(t)
      } catch {
        return false
      }
    })
  }, [docs, search])

  const pathSegments = useMemo(() => collectionPath.split('/').filter(Boolean), [collectionPath])

  const selectedDocFullPath = selectedDoc ? `${collectionPath}/${selectedDoc.id}` : null

  const availableSubcollections = useMemo(() => {
    if (!selectedDocFullPath) return []
    const suggested = getSuggestedSubcollections(collectionPath)
    const remembered = customSubsByDoc[selectedDocFullPath] ?? []
    return [...new Set([...suggested, ...remembered])]
  }, [collectionPath, customSubsByDoc, selectedDocFullPath])

  function docRefFor(colPath: string, docId: string) {
    const segs = [...colPath.split('/').filter(Boolean), docId]
    return doc(db, segs[0], ...segs.slice(1))
  }

  function navigateToCollection(nextColPath: string, nextDocId: string | null = null) {
    setCollectionPath(nextColPath)
    setPathInput(nextColPath)
    setSelectedDocId(nextDocId)
    setSearch('')
    setEditingFieldKey(null)
    setShowAddField(false)
  }

  function handleNavigateInput(e: FormEvent) {
    e.preventDefault()
    try {
      const parsed = parseFirestorePath(pathInput)
      navigateToCollection(parsed.collectionPath, parsed.documentId)
    } catch (ex) {
      toast((ex as Error).message, false)
    }
  }

  function openSubcollection(subName: string) {
    if (!selectedDoc) return
    const clean = subName.trim()
    if (!isValidFirestoreSegment(clean)) {
      toast('اسم المجموعة الفرعية يجب أن يتكون من حروف إنجليزية وأرقام و _ و - فقط', false)
      return
    }
    const parentDocPath = `${collectionPath}/${selectedDoc.id}`
    setCustomSubsByDoc((prev) => ({
      ...prev,
      [parentDocPath]: [...new Set([...(prev[parentDocPath] ?? []), clean])],
    }))
    setSubInput('')
    navigateToCollection(`${parentDocPath}/${clean}`, null)
  }

  function startEditField(key: string, value: unknown) {
    const type = inferFieldType(value)
    setEditingFieldKey(key)
    setEditingFieldType(type)
    setEditingFieldValue(formatFieldForEditor(value))
  }

  async function saveEditedField(e: FormEvent) {
    e.preventDefault()
    if (!selectedDoc || !editingFieldKey) return
    let parsedValue: unknown
    try {
      parsedValue = parseFieldValue(editingFieldValue, editingFieldType)
    } catch (ex) {
      toast((ex as Error).message, false)
      return
    }
    setBusy(true)
    try {
      await updateDoc(docRefFor(collectionPath, selectedDoc.id), {
        [editingFieldKey]: parsedValue,
      })
      setEditingFieldKey(null)
      toast(`تم تحديث الحقل ${editingFieldKey}`)
    } catch (ex) {
      toast((ex as Error).message, false)
    } finally {
      setBusy(false)
    }
  }

  async function addNewField(e: FormEvent) {
    e.preventDefault()
    if (!selectedDoc) return
    const key = newFieldKey.trim()
    if (!key) {
      toast('أدخل اسم الحقل أولاً', false)
      return
    }
    if (key === '__proto__' || key === 'constructor' || key === 'prototype' || key.includes('.')) {
      toast('اسم الحقل غير مسموح (تجنب النقاط والكلمات المحجوزة)', false)
      return
    }
    let parsedValue: unknown
    try {
      parsedValue = parseFieldValue(newFieldValue, newFieldType)
    } catch (ex) {
      toast((ex as Error).message, false)
      return
    }
    setBusy(true)
    try {
      await updateDoc(docRefFor(collectionPath, selectedDoc.id), {
        [key]: parsedValue,
      })
      setNewFieldKey('')
      setNewFieldType('string')
      setNewFieldValue('')
      setShowAddField(false)
      toast(`تمت إضافة الحقل ${key}`)
    } catch (ex) {
      toast((ex as Error).message, false)
    } finally {
      setBusy(false)
    }
  }

  async function removeField(key: string) {
    if (!selectedDoc) return
    setBusy(true)
    try {
      await updateDoc(docRefFor(collectionPath, selectedDoc.id), {
        [key]: deleteField(),
      })
      setConfirmDeleteField(null)
      if (editingFieldKey === key) setEditingFieldKey(null)
      toast(`تم حذف الحقل ${key}`)
    } catch (ex) {
      toast((ex as Error).message, false)
    } finally {
      setBusy(false)
    }
  }

  async function saveRawJson(overwrite: boolean) {
    if (!selectedDoc) return
    let parsed: Record<string, unknown>
    try {
      parsed = parseDocumentJsonInput(rawJson)
    } catch (ex) {
      toast((ex as Error).message, false)
      return
    }
    setBusy(true)
    try {
      const ref = docRefFor(collectionPath, selectedDoc.id)
      if (overwrite) {
        await setDoc(ref, parsed)
        toast('تم استبدال المستند بالكامل')
      } else {
        await setDoc(ref, parsed, { merge: true })
        toast('تم دمج وتحديث المستند')
      }
    } catch (ex) {
      toast((ex as Error).message, false)
    } finally {
      setBusy(false)
    }
  }

  async function createDocument(e: FormEvent) {
    e.preventDefault()
    let parsed: Record<string, unknown>
    try {
      parsed = parseDocumentJsonInput(newDocJson)
    } catch (ex) {
      toast((ex as Error).message, false)
      return
    }
    const cleanId = newDocId.trim()
    if (cleanId && !isValidFirestoreSegment(cleanId)) {
      toast('معرّف المستند يجب أن يحتوي على حروف إنجليزية وأرقام و _ و - فقط', false)
      return
    }

    setBusy(true)
    try {
      const segs = collectionPath.split('/').filter(Boolean)
      if (cleanId) {
        await setDoc(doc(db, segs[0], ...segs.slice(1), cleanId), parsed)
        setSelectedDocId(cleanId)
      } else {
        const added = await addDoc(collection(db, segs[0], ...segs.slice(1)), parsed)
        setSelectedDocId(added.id)
      }
      setShowAddDoc(false)
      setNewDocId('')
      setNewDocJson('{\n  \n}')
      toast('تم إنشاء المستند في Firestore')
    } catch (ex) {
      toast((ex as Error).message, false)
    } finally {
      setBusy(false)
    }
  }

  async function cloneDocument(e: FormEvent) {
    e.preventDefault()
    if (!cloneModal) return
    const targetId = cloneDocId.trim()
    if (!isValidFirestoreSegment(targetId)) {
      toast('أدخل معرّفاً صالحاً للمستند الجديد (حروف إنجليزية وأرقام و _ و -)', false)
      return
    }
    setBusy(true)
    try {
      const payload = stripDangerousKeys(cloneModal.data) as Record<string, unknown>
      await setDoc(docRefFor(collectionPath, targetId), payload)
      setCloneModal(null)
      setCloneDocId('')
      setSelectedDocId(targetId)
      toast(`تم نسخ المستند إلى ${targetId}`)
    } catch (ex) {
      toast((ex as Error).message, false)
    } finally {
      setBusy(false)
    }
  }

  async function removeDocument(target: DocRecord) {
    setBusy(true)
    try {
      await deleteDoc(docRefFor(collectionPath, target.id))
      setConfirmDeleteDoc(null)
      if (selectedDocId === target.id) setSelectedDocId(null)
      toast(`تم حذف المستند ${target.id}`)
    } catch (ex) {
      toast((ex as Error).message, false)
    } finally {
      setBusy(false)
    }
  }

  async function copyPath(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      toast(`تم نسخ المسار: ${text}`)
    } catch {
      toast(text)
    }
  }

  const sortedFieldEntries = useMemo(() => {
    if (!selectedDoc) return []
    return Object.entries(selectedDoc.data).sort(([a], [b]) => a.localeCompare(b))
  }, [selectedDoc])

  return (
    <div className="space-y-4">
      {/* Top Path Navigator Bar */}
      <div className="card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database size={18} className="text-brand-600" />
            <div>
              <h2 className="text-base font-extrabold text-navy-900">وحدة تحكم Firestore المباشرة (Firebase Console)</h2>
              <p className="text-xs text-slate-500">
                تصفح وأنشئ وعدّل واحذف أي مجموعة أو مستند أو حقل أو مجموعة فرعية مباشرة بصلاحيات المالك الكاملة.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="عدد المستندات المعروضة"
              className="input !w-auto !py-1.5 text-xs"
              value={docLimit}
              onChange={(e) => setDocLimit(Number(e.target.value))}
            >
              <option value={50}>حد العرض: 50</option>
              <option value={100}>حد العرض: 100</option>
              <option value={250}>حد العرض: 250</option>
              <option value={500}>حد العرض: 500</option>
            </select>
            <button
              type="button"
              className="btn-ghost !px-3 !py-1.5 text-xs"
              onClick={() => setReloadNonce((n) => n + 1)}
            >
              <RefreshCw size={14} /> تحديث
            </button>
          </div>
        </div>

        <form onSubmit={handleNavigateInput} className="flex flex-wrap gap-2">
          <input
            dir="ltr"
            className="input flex-1 text-start font-mono text-xs"
            placeholder="أدخل مسار المجموعة أو المستند مثل: stores أو stores/ID/products أو settings/site"
            value={pathInput}
            onChange={(e) => setPathInput(e.target.value)}
          />
          <button type="submit" className="btn-brand !px-4 !py-2 text-xs">
            انتقال للمسار
          </button>
        </form>

        {/* Breadcrumbs */}
        <div className="flex flex-wrap items-center gap-1 text-xs" dir="ltr">
          <span className="font-bold text-slate-400">db /</span>
          {pathSegments.map((seg, idx) => {
            const subPath = pathSegments.slice(0, idx + 1).join('/')
            const isCol = idx % 2 === 0
            return (
              <span key={subPath} className="inline-flex items-center gap-1">
                {idx > 0 && <ChevronLeft size={13} className="rotate-180 text-slate-400" />}
                {isCol ? (
                  <button
                    type="button"
                    onClick={() => navigateToCollection(subPath, null)}
                    className={`rounded px-1.5 py-0.5 font-mono font-bold hover:bg-navy-50 ${
                      subPath === collectionPath ? 'bg-navy-900 text-white hover:bg-navy-900' : 'text-navy-900'
                    }`}
                  >
                    {seg}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigateToCollection(pathSegments.slice(0, idx).join('/'), seg)}
                    className="rounded px-1.5 py-0.5 font-mono text-slate-600 hover:bg-slate-100"
                  >
                    {seg}
                  </button>
                )}
              </span>
            )
          })}
          {selectedDoc && (
            <span className="inline-flex items-center gap-1">
              <ChevronLeft size={13} className="rotate-180 text-slate-400" />
              <span className="rounded bg-brand-50 px-1.5 py-0.5 font-mono font-bold text-brand-700">
                {selectedDoc.id}
              </span>
            </span>
          )}
        </div>
      </div>

      {/* Main 3-Pane Explorer */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Pane 1: Root Collections */}
        <div className="card space-y-2 p-3 lg:col-span-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-extrabold text-slate-500">المجموعات الرئيسية</span>
            <Layers size={14} className="text-slate-400" />
          </div>
          <div className="space-y-1">
            {ROOT_COLLECTIONS.map((col) => {
              const active = collectionPath === col.id || collectionPath.startsWith(`${col.id}/`)
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => navigateToCollection(col.id, null)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-start text-xs font-bold transition ${
                    active ? 'bg-navy-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate">{col.label}</span>
                  <FolderOpen size={14} className="shrink-0 opacity-75" />
                </button>
              )
            })}
          </div>
        </div>

        {/* Pane 2: Documents in Active Collection */}
        <div className="card flex flex-col p-3 lg:col-span-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate font-mono text-xs font-extrabold text-navy-900" dir="ltr">
                {collectionPath}
              </div>
              <div className="text-[11px] text-slate-500">
                {loadingDocs ? 'جاري التحميل…' : `${filteredDocs.length} من ${docs.length} مستند`}
              </div>
            </div>
            <button
              type="button"
              className="btn-brand shrink-0 !px-2.5 !py-1.5 text-xs"
              onClick={() => {
                setNewDocId('')
                setNewDocJson('{\n  \n}')
                setShowAddDoc(true)
              }}
            >
              <Plus size={14} /> مستند
            </button>
          </div>

          <div className="mb-2">
            <SearchBox value={search} onChange={setSearch} placeholder="تصفية بالمعرّف أو المحتوى…" />
          </div>

          {loadErr ? (
            <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{loadErr}</div>
          ) : loadingDocs ? (
            <div className="py-10 text-center text-xs text-slate-400">جاري تحميل المستندات…</div>
          ) : filteredDocs.length === 0 ? (
            <Empty text="لا توجد مستندات في هذا المسار. يمكنك إضافة أول مستند الآن." />
          ) : (
            <div className="max-h-[540px] flex-1 space-y-1 overflow-y-auto pe-0.5">
              {filteredDocs.map((d) => {
                const active = selectedDoc?.id === d.id
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelectedDocId(d.id)}
                    className={`w-full rounded-lg border p-2.5 text-start transition ${
                      active
                        ? 'border-brand-500 bg-brand-50/70'
                        : 'border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-mono text-xs font-extrabold text-navy-900" dir="ltr">
                        {d.id}
                      </span>
                      <FileText size={13} className="shrink-0 text-slate-400" />
                    </div>
                    <div className="mt-1 truncate text-[11px] text-slate-500">{primaryDocSummary(d.data)}</div>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Pane 3: Document Inspector & Editor */}
        <div className="card flex flex-col p-4 lg:col-span-5">
          {!selectedDoc ? (
            <Empty text="اختر مستنداً من القائمة لمعاينة حقوله ومجموعاته الفرعية وتعديلها" />
          ) : (
            <div className="space-y-4">
              {/* Document Header */}
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-slate-400">المستند المحدد</div>
                  <div className="truncate font-mono text-sm font-extrabold text-navy-900" dir="ltr">
                    {selectedDocFullPath}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    title="نسخ المسار"
                    className="btn-ghost !px-2.5 !py-1.5 text-xs"
                    onClick={() => void copyPath(selectedDocFullPath!)}
                  >
                    <Copy size={13} /> نسخ
                  </button>
                  <button
                    type="button"
                    className="btn-ghost !px-2.5 !py-1.5 text-xs"
                    onClick={() => {
                      setCloneModal(selectedDoc)
                      setCloneDocId(`${selectedDoc.id}_copy`)
                    }}
                  >
                    نسخ لمعرّف جديد
                  </button>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                    onClick={() => setConfirmDeleteDoc(selectedDoc)}
                  >
                    <Trash2 size={13} /> حذف المستند
                  </button>
                </div>
              </div>

              {/* Subcollections Section */}
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-navy-900">المجموعات الفرعية (Subcollections)</span>
                  <span className="text-[11px] text-slate-500">اضغط لفتحها أو أنشئ مجموعة فرعية جديدة</span>
                </div>
                {availableSubcollections.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {availableSubcollections.map((sub) => (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => openSubcollection(sub)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-[11px] font-bold text-navy-900 hover:border-brand-500 hover:bg-brand-50"
                      >
                        {sub}
                      </button>
                    ))}
                  </div>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    openSubcollection(subInput)
                  }}
                  className="flex gap-2"
                >
                  <input
                    dir="ltr"
                    className="input bg-white !py-1.5 text-start font-mono text-xs"
                    placeholder="اسم مجموعة فرعية مثل: products أو notes"
                    value={subInput}
                    onChange={(e) => setSubInput(e.target.value)}
                  />
                  <button type="submit" className="btn-ghost shrink-0 !bg-white !px-3 !py-1.5 text-xs">
                    فتح
                  </button>
                </form>
              </div>

              {/* Mode Switch */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                  <button
                    type="button"
                    onClick={() => setEditorMode('fields')}
                    className={`inline-flex items-center gap-1 rounded-md px-3 py-1 text-xs font-bold ${
                      editorMode === 'fields' ? 'bg-navy-900 text-white' : 'text-slate-600'
                    }`}
                  >
                    <ListTree size={13} /> عرض الحقول ({sortedFieldEntries.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorMode('json')}
                    className={`inline-flex items-center gap-1 rounded-md px-3 py-1 text-xs font-bold ${
                      editorMode === 'json' ? 'bg-navy-900 text-white' : 'text-slate-600'
                    }`}
                  >
                    <Braces size={13} /> محرر JSON الخام
                  </button>
                </div>
                {editorMode === 'fields' && (
                  <button
                    type="button"
                    onClick={() => setShowAddField((v) => !v)}
                    className="btn-brand !px-3 !py-1.5 text-xs"
                  >
                    <Plus size={13} /> إضافة حقل
                  </button>
                )}
              </div>

              {/* Fields Visual Editor */}
              {editorMode === 'fields' && (
                <div className="space-y-2.5">
                  {showAddField && (
                    <form onSubmit={addNewField} className="space-y-2.5 rounded-xl border border-brand-200 bg-brand-50/40 p-3">
                      <div className="text-xs font-extrabold text-navy-900">إضافة حقل جديد</div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input
                          dir="ltr"
                          className="input bg-white !py-1.5 text-start font-mono text-xs"
                          placeholder="اسم الحقل (key)"
                          value={newFieldKey}
                          onChange={(e) => setNewFieldKey(e.target.value)}
                        />
                        <select
                          className="input bg-white !py-1.5 text-xs"
                          value={newFieldType}
                          onChange={(e) => {
                            const nextType = e.target.value as FirestoreFieldType
                            setNewFieldType(nextType)
                            if (nextType === 'boolean') setNewFieldValue('true')
                            else if (nextType === 'null') setNewFieldValue('')
                            else if (nextType === 'array') setNewFieldValue('[]')
                            else if (nextType === 'map') setNewFieldValue('{}')
                          }}
                        >
                          {FIELD_TYPES.map((t) => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      {newFieldType === 'boolean' ? (
                        <select
                          className="input bg-white !py-1.5 text-xs"
                          value={newFieldValue || 'true'}
                          onChange={(e) => setNewFieldValue(e.target.value)}
                        >
                          <option value="true">true</option>
                          <option value="false">false</option>
                        </select>
                      ) : newFieldType !== 'null' ? (
                        <textarea
                          dir="ltr"
                          rows={newFieldType === 'array' || newFieldType === 'map' ? 3 : 2}
                          className="input bg-white text-start font-mono text-xs"
                          placeholder="قيمة الحقل"
                          value={newFieldValue}
                          onChange={(e) => setNewFieldValue(e.target.value)}
                        />
                      ) : null}
                      <div className="flex justify-end gap-2">
                        <button type="button" className="btn-ghost !px-3 !py-1 text-xs" onClick={() => setShowAddField(false)}>
                          إلغاء
                        </button>
                        <button type="submit" disabled={busy} className="btn-brand !px-3 !py-1 text-xs">
                          حفظ الحقل
                        </button>
                      </div>
                    </form>
                  )}

                  {sortedFieldEntries.length === 0 ? (
                    <Empty text="المستند فارغ حالياً بدون حقول" />
                  ) : (
                    <div className="max-h-[430px] divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
                      {sortedFieldEntries.map(([key, value]) => {
                        const fieldType = inferFieldType(value)
                        const isEditing = editingFieldKey === key
                        return (
                          <div key={key} className="p-2.5 text-xs">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono font-extrabold text-navy-900" dir="ltr">
                                    {key}
                                  </span>
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                                    {fieldType}
                                  </span>
                                </div>
                                {!isEditing && (
                                  <div className="mt-1 break-all font-mono text-[11px] text-slate-600" dir="ltr">
                                    {formatFieldPreview(value, 140)}
                                  </div>
                                )}
                              </div>
                              {!isEditing && (
                                <div className="flex shrink-0 items-center gap-1">
                                  <button
                                    type="button"
                                    title="تعديل"
                                    onClick={() => startEditField(key, value)}
                                    className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-navy-900"
                                  >
                                    <Pencil size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    title="حذف الحقل"
                                    onClick={() => setConfirmDeleteField(key)}
                                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              )}
                            </div>

                            {isEditing && (
                              <form onSubmit={saveEditedField} className="mt-2 space-y-2 rounded-lg bg-slate-50 p-2">
                                <select
                                  className="input bg-white !py-1 text-xs"
                                  value={editingFieldType}
                                  onChange={(e) => {
                                    const t = e.target.value as FirestoreFieldType
                                    setEditingFieldType(t)
                                    if (t === 'boolean' && editingFieldValue !== 'true' && editingFieldValue !== 'false') {
                                      setEditingFieldValue('true')
                                    } else if (t === 'null') {
                                      setEditingFieldValue('')
                                    }
                                  }}
                                >
                                  {FIELD_TYPES.map((t) => (
                                    <option key={t.value} value={t.value}>
                                      {t.label}
                                    </option>
                                  ))}
                                </select>
                                {editingFieldType === 'boolean' ? (
                                  <select
                                    className="input bg-white !py-1 text-xs"
                                    value={editingFieldValue || 'true'}
                                    onChange={(e) => setEditingFieldValue(e.target.value)}
                                  >
                                    <option value="true">true</option>
                                    <option value="false">false</option>
                                  </select>
                                ) : editingFieldType !== 'null' ? (
                                  <textarea
                                    dir="ltr"
                                    rows={editingFieldType === 'array' || editingFieldType === 'map' ? 5 : 2}
                                    className="input bg-white text-start font-mono text-xs"
                                    value={editingFieldValue}
                                    onChange={(e) => setEditingFieldValue(e.target.value)}
                                  />
                                ) : null}
                                <div className="flex justify-end gap-1.5">
                                  <button
                                    type="button"
                                    className="btn-ghost !px-2.5 !py-1 text-xs"
                                    onClick={() => setEditingFieldKey(null)}
                                  >
                                    إلغاء
                                  </button>
                                  <button type="submit" disabled={busy} className="btn-brand !px-2.5 !py-1 text-xs">
                                    <Save size={12} /> حفظ
                                  </button>
                                </div>
                              </form>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Raw JSON Editor */}
              {editorMode === 'json' && (
                <div className="space-y-3">
                  <textarea
                    dir="ltr"
                    rows={15}
                    className="input text-start font-mono text-xs leading-relaxed"
                    value={rawJson}
                    onChange={(e) => setRawJson(e.target.value)}
                  />
                  <div className="flex flex-wrap justify-between gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void saveRawJson(false)}
                      className="btn-brand !px-3.5 !py-2 text-xs"
                    >
                      <Save size={14} /> حفظ ودمج (Merge)
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void saveRawJson(true)}
                      className="btn-ghost !px-3.5 !py-2 text-xs"
                    >
                      استبدال المستند بالكامل (Overwrite)
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Add Document Modal */}
      {showAddDoc && (
        <Modal title={`إضافة مستند في: ${collectionPath}`} onClose={() => setShowAddDoc(false)}>
          <form onSubmit={createDocument} className="space-y-4">
            <Field label="معرّف المستند (اختياري — اتركه فارغاً للتوليد التلقائي)">
              <input
                dir="ltr"
                className="input text-start font-mono text-xs"
                placeholder="مثال: custom_plan أو اتركه فارغاً"
                value={newDocId}
                onChange={(e) => setNewDocId(e.target.value)}
              />
            </Field>
            <Field label="حقول المستند بصيغة JSON">
              <textarea
                dir="ltr"
                rows={8}
                className="input text-start font-mono text-xs"
                value={newDocJson}
                onChange={(e) => setNewDocJson(e.target.value)}
              />
            </Field>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setShowAddDoc(false)}>
                إلغاء
              </button>
              <button type="submit" disabled={busy} className="btn-brand">
                إنشاء المستند
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Clone Document Modal */}
      {cloneModal && (
        <Modal title={`نسخ المستند ${cloneModal.id}`} onClose={() => setCloneModal(null)}>
          <form onSubmit={cloneDocument} className="space-y-4">
            <Field label="معرّف المستند الجديد في نفس المجموعة *">
              <input
                dir="ltr"
                required
                className="input text-start font-mono text-xs"
                value={cloneDocId}
                onChange={(e) => setCloneDocId(e.target.value)}
              />
            </Field>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setCloneModal(null)}>
                إلغاء
              </button>
              <button type="submit" disabled={busy} className="btn-brand">
                نسخ الآن
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Delete Document Confirm */}
      {confirmDeleteDoc && (
        <Confirm
          text={`هل أنت متأكد من حذف المستند «${confirmDeleteDoc.id}» من «${collectionPath}»؟ هذا الإجراء نهائي.`}
          onYes={() => void removeDocument(confirmDeleteDoc)}
          onNo={() => setConfirmDeleteDoc(null)}
        />
      )}

      {/* Delete Field Confirm */}
      {confirmDeleteField && (
        <Confirm
          text={`هل تريد حذف الحقل «${confirmDeleteField}» من المستند الحالي؟`}
          onYes={() => void removeField(confirmDeleteField)}
          onNo={() => setConfirmDeleteField(null)}
        />
      )}
    </div>
  )
}
