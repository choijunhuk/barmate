import { useEffect, useRef, useState } from 'react'
import { testAiKey, aiErrorView } from '../../lib/ai'
import { loadAiKey, saveAiKey, clearAiKey, isKeyRemembered, maskKey } from '../../lib/ai/keyStore'
import { PROVIDER_LABEL, KEY_GUIDE_URL } from '../../lib/ai/providers'
import type { AiKey, AiProvider } from '../../lib/ai/types'
import { Button } from '../../components/ui/primitives'

const PROVIDERS: AiProvider[] = ['gemini', 'claude']

const GUIDE_STEPS: Record<AiProvider, string[]> = {
  gemini: [
    'aistudio.google.com/apikey에 접속해 Google 계정으로 로그인해요',
    '"API 키 만들기"를 눌러요',
    '만들어진 키를 복사해요',
    '여기에 붙여넣고 연결 테스트를 눌러요',
  ],
  claude: [
    'platform.claude.com에 로그인해요',
    '결제 정보를 등록하고 크레딧을 충전해요 (사용한 만큼 차감돼요)',
    'API Keys에서 키를 만들어요',
    '복사해서 여기에 붙여넣고 연결 테스트를 눌러요',
  ],
}

const GEMINI_NOTICE =
  '무료 Gemini 키로 보낸 사진·질문은 Google이 서비스 개선에 쓸 수 있고 사람이 검토할 수도 있어요. 민감한 정보는 보내지 마세요.'

const BAD_CHARS_MESSAGE = '키에 공백이나 사용할 수 없는 문자가 있어요. 다시 복사해 붙여넣어 주세요'
const WRONG_PROVIDER_MESSAGE = '선택한 AI 회사와 다른 회사의 키 같아요. 위에서 회사를 확인해주세요'
const SAVE_FAILED_MESSAGE = '이 기기에 키를 저장하지 못했어요. 브라우저 저장공간 설정을 확인해주세요'
const DELETE_FAILED_MESSAGE = '키를 삭제하지 못했어요. 브라우저 저장공간 설정을 확인해주세요'
const SESSION_ONLY_NOTICE = '기억하기가 꺼져 있어 이 탭을 닫으면 키가 지워져요'

// 요청을 보내기 전에 걸러낸다 — 다른 회사로 키를 보내면 유출이고, 헤더에 못 쓰는 문자는 fetch가 TypeError를 낸다
function keyFormatError(provider: AiProvider, key: string): string | null {
  if (!/^[\x21-\x7E]+$/.test(key)) return BAD_CHARS_MESSAGE
  if (provider === 'gemini' && key.startsWith('sk-ant-')) return WRONG_PROVIDER_MESSAGE
  if (provider === 'claude' && key.startsWith('AIza')) return WRONG_PROVIDER_MESSAGE
  return null
}

type TestState = { kind: 'idle' } | { kind: 'testing' } | { kind: 'ok' } | { kind: 'error'; message: string }

export default function AiKeySettingsPage() {
  const [saved, setSaved] = useState<AiKey | null>(() => loadAiKey())
  const [provider, setProvider] = useState<AiProvider>('gemini')
  const [apiKey, setApiKey] = useState('')
  const [remember, setRemember] = useState(true)
  const [test, setTest] = useState<TestState>({ kind: 'idle' })
  const [saveFailed, setSaveFailed] = useState(false)
  const [deleteFailed, setDeleteFailed] = useState(false)

  // 진행 중인 테스트 결과가 아직 유효한지(제공사·키 그대로인지) 확인용
  const latest = useRef({ provider, key: apiKey.trim() })
  useEffect(() => {
    latest.current = { provider, key: apiKey.trim() }
  }, [provider, apiKey])

  const trimmed = apiKey.trim()
  const guideProvider = saved?.provider ?? provider

  async function runTest() {
    const tested = { provider, key: trimmed }
    const formatError = keyFormatError(tested.provider, tested.key)
    if (formatError) {
      setTest({ kind: 'error', message: formatError })
      return
    }
    setTest({ kind: 'testing' })
    let next: TestState
    try {
      await testAiKey({ provider: tested.provider, apiKey: tested.key })
      next = { kind: 'ok' }
    } catch (e) {
      next = {
        kind: 'error',
        message: aiErrorView(e, '연결에 실패했어요. 잠시 후 다시 시도해주세요').message,
      }
    }
    if (latest.current.provider === tested.provider && latest.current.key === tested.key) {
      setTest(next)
    }
  }

  function save() {
    if (!saveAiKey({ provider, apiKey: trimmed }, remember)) {
      setSaveFailed(true)
      return
    }
    setSaveFailed(false)
    setSaved(loadAiKey())
    setApiKey('')
    setTest({ kind: 'idle' })
  }

  function remove() {
    if (!clearAiKey()) {
      setDeleteFailed(true)
      return
    }
    setSaveFailed(false)
    setDeleteFailed(false)
    setSaved(null)
  }

  function changeStorage() {
    if (!saved) return
    if (!saveAiKey(saved, !isKeyRemembered())) {
      setSaveFailed(true)
      return
    }
    setSaveFailed(false)
    setSaved({ ...saved })
  }

  const testing = test.kind === 'testing'

  return (
    <div className="space-y-5 p-4">
      <h1 className="font-display text-xl font-bold">🔑 AI 키 설정</h1>

      {saved ? (
        <section className="space-y-3 rounded-2xl border border-line bg-surface p-4">
          <p className="text-sm text-muted">저장된 키</p>
          <p className="font-medium text-ink">{PROVIDER_LABEL[saved.provider]}</p>
          <p className="font-mono text-sm text-ink">{maskKey(saved.apiKey)}</p>
          {!isKeyRemembered() && <p className="text-sm text-muted">{SESSION_ONLY_NOTICE}</p>}
          <Button variant="secondary" size="sm" onClick={changeStorage}>
            {isKeyRemembered() ? '이 탭에서만 사용하기' : '이 기기에 기억하기'}
          </Button>
          <Button variant="secondary" size="sm" onClick={remove}>
            키 삭제
          </Button>
          {saveFailed && <p role="alert" className="text-sm text-wine-700">{SAVE_FAILED_MESSAGE}</p>}
          {deleteFailed && <p role="alert" className="text-sm text-wine-700">{DELETE_FAILED_MESSAGE}</p>}
        </section>
      ) : (
        <section className="space-y-4 rounded-2xl border border-line bg-surface p-4">
          <div className="space-y-1.5">
            <label htmlFor="ai-provider" className="text-sm font-medium text-ink">
              AI 제공사
            </label>
            <select
              id="ai-provider"
              value={provider}
              onChange={(e) => {
                setProvider(e.target.value as AiProvider)
                setTest({ kind: 'idle' })
                setSaveFailed(false)
              }}
              className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink"
            >
              {PROVIDERS.map((p) => (
                <option key={p} value={p}>
                  {PROVIDER_LABEL[p]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ai-key" className="text-sm font-medium text-ink">
              API 키
            </label>
            <input
              id="ai-key"
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={apiKey}
              onChange={(e) => {
                setApiKey(e.target.value)
                setTest({ kind: 'idle' })
                setSaveFailed(false)
              }}
              className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
            />
            이 기기에 기억하기
          </label>
          <p className="text-xs text-muted">끄면 이 탭에서만 사용하고, 탭을 닫으면 키가 지워져요. 공용 기기에서는 꺼주세요.</p>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => void runTest()}
              disabled={!trimmed || testing}
            >
              연결 테스트
            </Button>
            <Button onClick={save} disabled={test.kind !== 'ok'}>
              저장
            </Button>
          </div>

          <div aria-live="polite" className="min-h-5 text-sm">
            {testing && <p className="text-muted">연결 확인 중…</p>}
            {test.kind === 'ok' && <p className="font-medium text-green-700">✅ 연결됨</p>}
            {test.kind === 'error' && <p className="text-wine-700">{test.message}</p>}
            {saveFailed && <p className="text-wine-700">{SAVE_FAILED_MESSAGE}</p>}
          </div>
        </section>
      )}

      <section className="space-y-2 rounded-2xl bg-surface-2 p-4 text-sm text-muted">
        <p>🔒 키는 이 기기에만 저장돼요. BarMate 서버로 보내지 않아요</p>
        <p>사진·질문은 선택한 AI 회사로 직접 전송돼요</p>
        {guideProvider === 'gemini' && <p>{GEMINI_NOTICE}</p>}
      </section>

      <section className="space-y-2 rounded-2xl border border-line bg-surface p-4">
        <h2 className="text-sm font-semibold text-ink">키 발급 방법</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
          {GUIDE_STEPS[guideProvider].map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <a
          href={KEY_GUIDE_URL[guideProvider]}
          target="_blank"
          rel="noreferrer"
          className="inline-block text-sm font-medium text-wine-700 underline"
        >
          {PROVIDER_LABEL[guideProvider]} 키 발급 페이지 ↗
        </a>
      </section>
    </div>
  )
}
