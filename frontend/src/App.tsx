
import { useEffect, useState } from 'react'
import './App.css'

type AnalysisResult = {
  objective: string
  target_users: string[]
  features: string[]
  constraints: string[]
  deliverables: string[]
  missing_information: string[]
  questions: string[]
  completeness_score: number
  generated_brief: string
}

type ChecklistItem = {
  id: string
  category: string
  text: string
  checked: boolean
}

type SavedBrief = {
  id: number
  request: string
  result: AnalysisResult
  checklist: ChecklistItem[]
  date: string
}

type Tab = 'Overview' | 'New Analysis' | 'Saved Briefs' | 'Profile'

type WorkspaceState = {
  request: string
  activeTab: Tab
  analysis: AnalysisResult | null
  checklist: ChecklistItem[]
  newChecklistItem: string
  selectedBrief: SavedBrief | null
}

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'
const STORAGE_KEY = 'briefready_saved_briefs'
const WORKSPACE_KEY = 'briefready_workspace'
const PROFILE_KEY = 'briefready_profile'

type UserProfile = {
  name: string
  email: string
  role: string
  team: string
  focus: string
  username?: string
  phone?: string
}

const samples = [
  'Build an e-commerce website with user login and online payments.',
  'Create a hospital appointment booking platform.',
  'Develop a student management system for a college.',
]

const navigation: {
  name: Tab
  icon: string
  number: string
  description: string
}[] = [
  {
    name: 'Overview',
    icon: '◈',
    number: '01',
    description: 'Your intelligence dashboard',
  },
  {
    name: 'New Analysis',
    icon: '✳',
    number: '02',
    description: 'Transform a new project idea',
  },
  {
    name: 'Saved Briefs',
    icon: '▤',
    number: '03',
    description: 'Your project brief library',
  },
]

function createId() {
  return globalThis.crypto?.randomUUID?.() ??
    `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function createBriefId() {
  return Date.now() + Math.floor(Math.random() * 100000)
}

function normalizeAnalysis(value: unknown): AnalysisResult | null {
  if (!value || typeof value !== 'object') return null

  const data = value as Record<string, unknown>

  if (typeof data.objective !== 'string') return null

  return {
    objective: data.objective,
    target_users: Array.isArray(data.target_users)
      ? data.target_users.filter((item): item is string => typeof item === 'string')
      : [],
    features: Array.isArray(data.features)
      ? data.features.filter((item): item is string => typeof item === 'string')
      : [],
    constraints: Array.isArray(data.constraints)
      ? data.constraints.filter((item): item is string => typeof item === 'string')
      : [],
    deliverables: Array.isArray(data.deliverables)
      ? data.deliverables.filter((item): item is string => typeof item === 'string')
      : [],
    missing_information: Array.isArray(data.missing_information)
      ? data.missing_information.filter((item): item is string => typeof item === 'string')
      : [],
    questions: Array.isArray(data.questions)
      ? data.questions.filter((item): item is string => typeof item === 'string')
      : [],
    completeness_score: typeof data.completeness_score === 'number'
      ? Math.max(0, Math.min(100, data.completeness_score))
      : 0,
    generated_brief: typeof data.generated_brief === 'string'
      ? data.generated_brief
      : '',
  }
}

function normalizeChecklist(value: unknown): ChecklistItem[] {
  if (!Array.isArray(value)) return []

  return value
    .filter(item => item && typeof item === 'object')
    .map(item => ({
      id: typeof item.id === 'string' ? item.id : createId(),
      category: typeof item.category === 'string'
        ? item.category
        : 'REQUIREMENT',
      text: typeof item.text === 'string' ? item.text : '',
      checked: item.checked === true,
    }))
    .filter(item => item.text.trim().length > 0)
}

function normalizeSavedBriefs(value: unknown): SavedBrief[] {
  if (!Array.isArray(value)) return []

  return value.flatMap((item, index) => {
    if (!item || typeof item !== 'object') return []

    const brief = item as Record<string, unknown>
    const result = normalizeAnalysis(brief.result)

    if (!result) return []

    return [{
      id: typeof brief.id === 'number'
        ? brief.id
        : createBriefId() + index,
      request: typeof brief.request === 'string'
        ? brief.request
        : '',
      result,
      checklist: normalizeChecklist(brief.checklist),
      date: typeof brief.date === 'string'
        ? brief.date
        : 'Unknown date',
    }]
  })
}

function loadWorkspace(): Partial<WorkspaceState> {
  try {
    const stored = localStorage.getItem(WORKSPACE_KEY)

    if (!stored) return {}

    const parsed = JSON.parse(stored)

    if (!parsed || typeof parsed !== 'object') return {}

    const validTabs: Tab[] = [
  'Overview',
  'New Analysis',
  'Saved Briefs',
  'Profile',
]

    return {
      request: typeof parsed.request === 'string'
        ? parsed.request
        : '',

      activeTab: validTabs.includes(parsed.activeTab)
        ? parsed.activeTab
        : 'Overview',

      analysis: normalizeAnalysis(parsed.analysis),

      checklist: normalizeChecklist(parsed.checklist),

      newChecklistItem: typeof parsed.newChecklistItem === 'string'
        ? parsed.newChecklistItem
        : '',

      selectedBrief: null,
    }
  } catch {
    return {}
  }
}

function createChecklist(result: AnalysisResult): ChecklistItem[] {
  const items: ChecklistItem[] = []

  if (result.objective.trim()) {
    items.push({
      id: createId(),
      category: 'OBJECTIVE',
      text: result.objective,
      checked: false,
    })
  }

  const categories: {
    name: string
    values: string[]
  }[] = [
    { name: 'TARGET USER', values: result.target_users },
    { name: 'FEATURE', values: result.features },
    { name: 'CONSTRAINT', values: result.constraints },
    { name: 'DELIVERABLE', values: result.deliverables },
    { name: 'MISSING INFORMATION', values: result.missing_information },
    { name: 'CLARIFICATION QUESTION', values: result.questions },
  ]

  categories.forEach(category => {
    category.values.forEach(value => {
      if (value.trim()) {
        items.push({
          id: createId(),
          category: category.name,
          text: value,
          checked: false,
        })
      }
    })
  })

  return items
}

function RippleMap({ result }: { result: AnalysisResult }) {
  const sections = [
    {
      number: '02',
      title: 'TARGET USERS',
      icon: '◉',
      items: result.target_users,
      empty: 'Target users need confirmation',
    },
    {
      number: '03',
      title: 'CORE FEATURES',
      icon: '✳',
      items: result.features,
      empty: 'Features not identified',
    },
    {
      number: '04',
      title: 'CONSTRAINTS',
      icon: '⌘',
      items: result.constraints,
      empty: 'Constraints need confirmation',
    },
    {
      number: '05',
      title: 'DELIVERABLES',
      icon: '▣',
      items: result.deliverables,
      empty: 'Deliverables need confirmation',
    },
  ]

  return (
    <section className="ripplemap-section">
      <div className="ripplemap-header">
        <div>
          <span className="eyebrow">INTELLIGENCE LAYER / 01</span>
          <h3>Ripple<span>Map.</span></h3>
          <p>Explore how project requirements connect.</p>
        </div>

        <span className="ripplemap-status">
          REQUIREMENT STRUCTURE
        </span>
      </div>

      <div className="ripplemap-flow">
        <div className="ripple-node objective-node">
          <div className="ripple-node-top">
            <span>01 / PROJECT OBJECTIVE</span>
            <span>◎</span>
          </div>

          <h4>{result.objective || 'Objective not identified'}</h4>
        </div>

        <div className="ripple-connector">
          <span />
          <small>PROJECT REQUIREMENTS</small>
          <span />
        </div>

        <div className="ripple-branches">
          {sections.map(section => (
            <article className="ripple-node" key={section.number}>
              <div className="ripple-node-top">
                <span>{section.number} / {section.title}</span>
                <span>{section.icon}</span>
              </div>

              {section.items.length > 0 ? (
                <ul>
                  {section.items.map((item, index) => (
                    <li key={`${item}-${index}`}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="ripple-pending">{section.empty}</p>
              )}

              <div className="ripple-node-footer">
                {section.items.length
                  ? `${section.items.length} IDENTIFIED`
                  : 'AWAITING INPUT'}
              </div>
            </article>
          ))}
        </div>

        <div className="ripple-connector">
          <span />
          <small>UNRESOLVED DEPENDENCIES</small>
          <span />
        </div>

        <div className="ripple-node unresolved-node">
          <div className="ripple-node-top">
            <span>06 / DECISION DEBT</span>
            <span>!</span>
          </div>

          {result.missing_information.length > 0 ? (
            <ul>
              {result.missing_information.map((item, index) => (
                <li key={`${item}-${index}`}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="ripple-pending">
              No unresolved information detected.
            </p>
          )}

          <div className="ripple-node-footer">
            {result.missing_information.length} OPEN DECISIONS
          </div>
        </div>
      </div>

      <div className="ripplemap-legend">
        <span><i className="legend-dot identified" /> IDENTIFIED</span>
        <span><i className="legend-dot pending" /> NEEDS CONFIRMATION</span>
        <span><i className="legend-dot unresolved" /> UNRESOLVED</span>
      </div>
    </section>
  )
}

function App() {
  const [initialWorkspace] = useState<Partial<WorkspaceState>>(
    () => loadWorkspace()
  )

  // Intentionally not persisted: refresh always returns to the intro.
  const [entered, setEntered] = useState(false)

  const [apiStatus, setApiStatus] = useState('Connecting')

  const [request, setRequest] = useState(
    () => initialWorkspace.request ?? ''
  )

  const [activeTab, setActiveTab] = useState<Tab>(
    () => initialWorkspace.activeTab ?? 'Overview'
  )

  const [analysis, setAnalysis] = useState<AnalysisResult | null>(
    () => initialWorkspace.analysis ?? null
  )

  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysisError, setAnalysisError] = useState('')

  const [checklist, setChecklist] = useState<ChecklistItem[]>(
    () => initialWorkspace.checklist ?? []
  )

  const [newChecklistItem, setNewChecklistItem] = useState(
    () => initialWorkspace.newChecklistItem ?? ''
  )

  const [savedBriefs, setSavedBriefs] = useState<SavedBrief[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      return stored ? normalizeSavedBriefs(JSON.parse(stored)) : []
    } catch {
      return []
    }
  })

  const [selectedBrief, setSelectedBrief] = useState<SavedBrief | null>(null)
  const [saveMessage, setSaveMessage] = useState('')
  const [profile, setProfile] = useState<UserProfile>(() => {
  const defaultProfile: UserProfile = {
    name: 'Kumpati Revanth Kalyan',
    email: '',
    role: 'Team Lead',
    team: 'KAIRO',
    focus: 'UI/UX · Frontend · Backend · AI Integration · Testing',
  }

  try {
    const stored = localStorage.getItem(PROFILE_KEY)
    return stored
      ? { ...defaultProfile, ...JSON.parse(stored) }
      : defaultProfile
  } catch {
    return defaultProfile
  }
})
useEffect(() => {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
  } catch {
    setSaveMessage('Unable to save profile in browser storage.')
  }
}, [profile])
  useEffect(() => {
    let cancelled = false

    const checkAPI = async () => {
      try {
        const response = await fetch(`${API_URL}/health`)

        if (!response.ok) {
          throw new Error('API unavailable')
        }

        const data = await response.json()

        if (!cancelled) {
          setApiStatus(data.status === 'ok' ? 'Operational' : 'Unavailable')
        }
      } catch {
        if (!cancelled) setApiStatus('Offline')
      }
    }

    checkAPI()

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedBriefs))
    } catch {
      setSaveMessage('Unable to save briefs in browser storage.')
    }
  }, [savedBriefs])

  useEffect(() => {
    try {
      const workspace: WorkspaceState = {
        request,
        activeTab,
        analysis,
        checklist,
        newChecklistItem,
        selectedBrief: null,
      }

      localStorage.setItem(WORKSPACE_KEY, JSON.stringify(workspace))
    } catch {
      setSaveMessage('Unable to save workspace in browser storage.')
    }
  }, [
    request,
    activeTab,
    analysis,
    checklist,
    newChecklistItem,
  ])

  const navigateTo = (tab: Tab) => {
    setActiveTab(tab)
    setSelectedBrief(null)
    setSaveMessage('')
    setNewChecklistItem('')

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }

  const openAnalysis = () => {
    setSelectedBrief(null)
    navigateTo('New Analysis')
  }

  const updateRequest = (value: string) => {
    setRequest(value)
    setAnalysis(null)
    setChecklist([])
    setNewChecklistItem('')
    setAnalysisError('')
    setSaveMessage('')
  }

  const handleAnalyze = async () => {
    if (!request.trim() || isAnalyzing) return

    setIsAnalyzing(true)
    setAnalysisError('')
    setAnalysis(null)
    setChecklist([])
    setNewChecklistItem('')
    setSaveMessage('')
    setSelectedBrief(null)

    try {
      const response = await fetch(`${API_URL}/analyze`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          project_request: request.trim(),
        }),
      })

      if (!response.ok) {
        let message = `Server returned error ${response.status}`

        try {
          const errorData = await response.json()
          message = errorData.detail || message
        } catch {
          // Keep the original error.
        }

        throw new Error(message)
      }

      const rawData: unknown = await response.json()
      const data = normalizeAnalysis(rawData)

      if (!data) {
        throw new Error('The server returned an invalid analysis response.')
      }

      setAnalysis(data)
      setChecklist(createChecklist(data))

      window.setTimeout(() => {
        document.getElementById('analysis-results')?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        })
      }, 100)
    } catch (error) {
      setAnalysisError(
        error instanceof Error
          ? error.message
          : 'Unable to analyse this request. Please try again.'
      )
    } finally {
      setIsAnalyzing(false)
    }
  }

  const handleSaveBrief = (
    result: AnalysisResult,
    originalRequest: string,
    currentChecklist: ChecklistItem[]
  ) => {
    const alreadySaved = savedBriefs.some(brief =>
      brief.request.trim() === originalRequest.trim() &&
      brief.result.generated_brief === result.generated_brief
    )

    if (alreadySaved) {
      setSaveMessage('This analysis is already in your library.')
      return
    }

    const newBrief: SavedBrief = {
      id: createBriefId(),
      request: originalRequest,
      result,
      checklist: currentChecklist.map(item => ({ ...item })),
      date: new Date().toLocaleDateString(),
    }

    setSavedBriefs(previous => [newBrief, ...previous])
    setSaveMessage('Brief saved successfully.')
  }

  const updateChecklistItem = (
    id: string,
    updates: Partial<ChecklistItem>,
    isSaved: boolean
  ) => {
    if (isSaved && selectedBrief) {
      const updatedBrief: SavedBrief = {
        ...selectedBrief,
        checklist: selectedBrief.checklist.map(item =>
          item.id === id ? { ...item, ...updates } : item
        ),
      }

      setSelectedBrief(updatedBrief)

      setSavedBriefs(previous =>
        previous.map(brief =>
          brief.id === updatedBrief.id ? updatedBrief : brief
        )
      )
    } else {
      setChecklist(previous =>
        previous.map(item =>
          item.id === id ? { ...item, ...updates } : item
        )
      )
    }
  }

  const addChecklistItem = (isSaved: boolean) => {
    const text = newChecklistItem.trim()

    if (!text) return

    const newItem: ChecklistItem = {
      id: createId(),
      category: 'CUSTOM ITEM',
      text,
      checked: false,
    }

    if (isSaved && selectedBrief) {
      const updatedBrief: SavedBrief = {
        ...selectedBrief,
        checklist: [...selectedBrief.checklist, newItem],
      }

      setSelectedBrief(updatedBrief)

      setSavedBriefs(previous =>
        previous.map(brief =>
          brief.id === updatedBrief.id ? updatedBrief : brief
        )
      )
    } else {
      setChecklist(previous => [...previous, newItem])
    }

    setNewChecklistItem('')
    setSaveMessage('')
  }

  const deleteChecklistItem = (id: string, isSaved: boolean) => {
    if (isSaved && selectedBrief) {
      const updatedBrief: SavedBrief = {
        ...selectedBrief,
        checklist: selectedBrief.checklist.filter(item => item.id !== id),
      }

      setSelectedBrief(updatedBrief)

      setSavedBriefs(previous =>
        previous.map(brief =>
          brief.id === updatedBrief.id ? updatedBrief : brief
        )
      )
    } else {
      setChecklist(previous =>
        previous.filter(item => item.id !== id)
      )
    }

    setSaveMessage('')
  }

  const handleDeleteBrief = (id: number) => {
    setSavedBriefs(previous =>
      previous.filter(brief => brief.id !== id)
    )

    setSelectedBrief(null)
    setSaveMessage('Saved brief deleted.')
  }

  const handleCopyBrief = async (result: AnalysisResult) => {
    try {
      await navigator.clipboard.writeText(result.generated_brief)
      setSaveMessage('Generated brief copied to clipboard.')
    } catch {
      setSaveMessage('Unable to copy. Please copy manually.')
    }
  }

  const renderAnalysisResults = (
    result: AnalysisResult,
    originalRequest: string,
    isSaved = false,
    currentChecklist: ChecklistItem[] = []
  ) => {
    const confirmedCount = currentChecklist.filter(
      item => item.checked
    ).length

    const completionPercentage = currentChecklist.length > 0
      ? Math.round((confirmedCount / currentChecklist.length) * 100)
      : 0

    const alreadySaved = !isSaved && Boolean(
      savedBriefs.some(brief =>
        brief.request.trim() === originalRequest.trim() &&
        brief.result.generated_brief === result.generated_brief
      )
    )

    return (
      <section className="analysis-results" id="analysis-results">
        <div className="section-title">
          <div>
            <span className="eyebrow">03 / ANALYSIS OUTPUT</span>
            <h2>Your project, <span>clarified.</span></h2>
            <p>Here is what we identified from your project request.</p>
          </div>

          <div className="completeness-score">
            <strong>{result.completeness_score}%</strong>
            <small>COMPLETENESS</small>
          </div>
        </div>

        <RippleMap result={result} />

        <div className="result-block checklist-block">
          <div className="checklist-heading">
            <div>
              <span className="eyebrow">REQUIREMENT VERIFICATION</span>
              <h3>Project checklist</h3>
              <p>Review and confirm your project requirements.</p>
            </div>

            <div className="checklist-percentage">
              <strong>{completionPercentage}%</strong>
              <small>CONFIRMED</small>
            </div>
          </div>

          <div
            className="checklist-progress"
            role="progressbar"
            aria-label="Checklist completion"
            aria-valuenow={completionPercentage}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="checklist-progress-fill"
              style={{ width: `${completionPercentage}%` }}
            />
          </div>

          <div className="checklist-count">
            <span>
              {confirmedCount} of {currentChecklist.length} confirmed
            </span>

            <span>
              {currentChecklist.length === 0
                ? 'NO ITEMS YET'
                : confirmedCount === currentChecklist.length
                  ? 'ALL REVIEWED ✓'
                  : 'REVIEW PENDING'}
            </span>
          </div>

          <div className="checklist-items">
            {currentChecklist.map(item => (
              <div className="checklist-item" key={item.id}>
                <label className="checklist-label">
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={event =>
                      updateChecklistItem(
                        item.id,
                        { checked: event.target.checked },
                        isSaved
                      )
                    }
                  />

                  <span className="custom-checkbox">
                    {item.checked ? '✓' : ''}
                  </span>
                </label>

                <div className="checklist-item-content">
                  <small>{item.category}</small>

                  <input
                    className="checklist-edit-input"
                    type="text"
                    value={item.text}
                    aria-label={`Edit ${item.category.toLowerCase()}`}
                    onChange={event =>
                      updateChecklistItem(
                        item.id,
                        { text: event.target.value },
                        isSaved
                      )
                    }
                  />
                </div>

                <button
                  type="button"
                  className="checklist-delete"
                  aria-label="Delete checklist item"
                  onClick={() => deleteChecklistItem(item.id, isSaved)}
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          {currentChecklist.length === 0 && (
            <p className="result-empty">
              No items yet. Add your first requirement.
            </p>
          )}

          <div className="checklist-add">
            <input
              type="text"
              placeholder="Add a requirement..."
              value={newChecklistItem}
              aria-label="New checklist item"
              onChange={event => setNewChecklistItem(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter') addChecklistItem(isSaved)
              }}
            />

            <button
              type="button"
              disabled={!newChecklistItem.trim()}
              onClick={() => addChecklistItem(isSaved)}
            >
              + ADD
            </button>
          </div>
        </div>

        <div className="result-block questions-block">
          <span className="eyebrow">QUESTIONS TO CLARIFY</span>

          {result.questions.length > 0 ? (
            <ol className="clarification-list">
              {result.questions.map((question, index) => (
                <li key={`${question}-${index}`}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  {question}
                </li>
              ))}
            </ol>
          ) : (
            <p className="result-empty">
              No clarification questions generated.
            </p>
          )}
        </div>

        <div className="result-block generated-brief-block">
          <div className="generated-brief-header">
            <div>
              <span className="eyebrow">STRUCTURED OUTPUT</span>
              <h3>Generated project brief</h3>
            </div>

            <button
              className="clear-btn"
              onClick={() => handleCopyBrief(result)}
            >
              COPY ↗
            </button>
          </div>

          <pre>{result.generated_brief}</pre>
        </div>

        <div className="result-actions">
          {!isSaved && (
            <button
              className="analyze-btn"
              disabled={alreadySaved}
              onClick={() =>
                handleSaveBrief(
                  result,
                  originalRequest,
                  currentChecklist
                )
              }
            >
              {alreadySaved ? 'ALREADY SAVED ✓' : 'SAVE BRIEF'}
              {!alreadySaved && <span>↗</span>}
            </button>
          )}

          {isSaved && selectedBrief && (
            <button
              className="clear-btn"
              onClick={() => handleDeleteBrief(selectedBrief.id)}
            >
              DELETE BRIEF
            </button>
          )}

          <button
            className="clear-btn"
            onClick={() => {
              setAnalysis(null)
              setChecklist([])
              setAnalysisError('')
              setSaveMessage('')
              setRequest('')
              setNewChecklistItem('')
              setSelectedBrief(null)
              navigateTo('New Analysis')
            }}
          >
            NEW ANALYSIS
          </button>
        </div>

        {saveMessage && (
          <p className="save-message" role="status">
            {saveMessage}
          </p>
        )}
      </section>
    )
  }

  return (
    <>
      {!entered ? (
        <main className="intro-screen">
          <div className="intro-grid" />

          <div className="intro-top">
            <div className="intro-brand">
<img
  src="/briefready-logo.png"
  alt="BRIEFREADY"
  className="intro-logo"
/>
BRIEFREADY            </div>
            <span className="intro-version">
              PROJECT INTELLIGENCE / 2026
            </span>
          </div>

          <div className="intro-center">
            <div className="intro-orb">
              <div className="intro-orb-ring ring-a" />
              <div className="intro-orb-ring ring-b" />
              <div className="intro-orb-ring ring-c" />
              <div className="intro-orb-core" />
              <span className="intro-orb-dot dot-a" />
              <span className="intro-orb-dot dot-b" />
              <span className="intro-orb-dot dot-c" />
            </div>

            <div className="intro-kicker">
              A NEW WAY TO THINK ABOUT PROJECTS
            </div>

            <h1>BRIEF<span>READY</span></h1>

            <p className="intro-tagline">
              Think beyond the request.
            </p>

            <p className="intro-description">
              From vague ideas to structured clarity.<br />
              Understand the decisions behind every project.
            </p>

            <div className="intro-divider" />

            <div className="created-label">
              DESIGNED & DEVELOPED BY
            </div>

            <div className="intro-team">
              TEAM <span>KAIRO</span>
            </div>

            <div className="team-members">
              <div className="member-card">
                <span className="member-index">01 / TEAM LEAD</span>
                <strong>Kumpati Revanth Kalyan</strong>
                <small>UI/UX · Technical Development</small>
              </div>

              <div className="member-card">
                <span className="member-index">02 / TEAM MEMBER</span>
                <strong>Kumpati Rishitha Krishna</strong>
                <small>System Development</small>
              </div>
            </div>

            <button
              className="enter-button"
              onClick={() => setEntered(true)}
            >
              ENTER WORKSPACE <span>↗</span>
            </button>
          </div>

          <div className="intro-bottom">
            <span>BRIEFREADY © 2026</span>
            <span>BUILT TO BRING CLARITY TO COMPLEXITY</span>
            <span>TEAM KAIRO ↗</span>
          </div>
        </main>
      ) : (
        <main className="app-shell">
          <header className="topbar">
            <div className="breadcrumb">
<img
  src="/briefready-logo.png"
  alt="BRIEFREADY"
  className="brand-mark"
/>              <span className="brand-name">
                BRIEF<span>READY</span>
              </span>
              <span className="breadcrumb-divider">/</span>
              <span className="current-page">{activeTab}</span>
            </div>

            <nav className="nav-cards" aria-label="Workspace navigation">
              {navigation.map(item => (
                <button
                  key={item.name}
                  className={`nav-card ${activeTab === item.name ? 'active' : ''}`}
                  onClick={() => navigateTo(item.name)}
                >
                  <span className="nav-card-number">
                    {item.number}
                  </span>

                  <span className="nav-card-icon">
                    {item.icon}
                  </span>

                  <span className="nav-card-copy">
                    <strong>{item.name}</strong>
                    <small>{item.description}</small>
                  </span>

                  <span className="nav-card-arrow">↗</span>
                </button>
              ))}
            </nav>

            <div className="top-right">
              <button
  type="button"
  className="avatar"
  title={`Open profile · API: ${apiStatus}`}
  aria-label="Open profile"
  onClick={() => navigateTo('Profile')}
>
  {profile.name.trim().charAt(0).toUpperCase() || 'K'}
</button>
            </div>
          </header>

          <section className="main-area">
            <div className="content">
              {activeTab === 'Overview' && (
                <>
                  <section className="hero-stage">
                    <div className="hero-copy">
                      <div className="eyebrow">
                        <span className="live-dot" />
                        DECISION INTELLIGENCE PLATFORM
                      </div>

                      <h1>
                        Think beyond<br />
                        the <span>request.</span>
                      </h1>

                      <p className="intro">
                        Turn vague project ideas into structured requirements,
                        discover missing decisions, and understand what could be affected.
                      </p>

                      <div className="hero-meta">
                        <span>01 / ANALYSE</span>
                        <span>02 / DISCOVER</span>
                        <span>03 / CLARIFY</span>
                      </div>
                    </div>

                    <div className="hero-visual">
                      <div className="orb-graphic">
                        <div className="orb-ring ring-one" />
                        <div className="orb-ring ring-two" />
                        <div className="orb-ring ring-three" />
                        <div className="orb-core" />

                        <span className="orb-node node-one" />
                        <span className="orb-node node-two" />
                        <span className="orb-node node-three" />
                        <span className="orb-node node-four" />
                        <span className="orb-node node-five" />

                        <span className="visual-label top-label">
                          INTELLIGENCE / 001
                        </span>

                        <span className="visual-label bottom-label">
                          CONNECTED PROJECT THINKING
                        </span>
                      </div>
                    </div>
                  </section>

                  <div className="metrics-strip">
                    <div>
                      <span className="metric-symbol">⌘</span>
                      <span>
                        <strong>RIPPLEMAP</strong>
                        <small>DECISION CONNECTIONS</small>
                      </span>
                    </div>

                    <div>
                      <span className="metric-symbol">◷</span>
                      <span>
                        <strong>DECISION DEBT</strong>
                        <small>UNRESOLVED CHOICES</small>
                      </span>
                    </div>

                    <div>
                      <span className="metric-symbol">◎</span>
                      <span>
                        <strong>SCOPE RADAR</strong>
                        <small>REQUIREMENT GAPS</small>
                      </span>
                    </div>

                    <div>
                      <span className="metric-symbol">✳</span>
                      <span>
                        <strong>AI + RULES</strong>
                        <small>HYBRID INTELLIGENCE</small>
                      </span>
                    </div>
                  </div>

                  <section className="intake-section" id="request-intake">
                    <div className="section-title">
                      <div>
                        <span className="eyebrow">01 / REQUEST INTAKE</span>
                        <h2>Start with the idea.</h2>
                        <p>
                          Describe your project in your own words.
                          Clarity comes next.
                        </p>
                      </div>

                      <span className="step-count">STEP 01 — 03</span>
                    </div>

                    <div className="request-panel">
                      <div className="panel-top">
                        <span>PROJECT REQUEST</span>
                        <span className="input-indicator">
                          ● INPUT AREA
                        </span>
                      </div>

                      <textarea
                        value={request}
                        onChange={event => updateRequest(event.target.value)}
                        placeholder="Describe what you want to build. It doesn't have to be perfect. Start with the idea..."
                        rows={6}
                      />

                      <div className="panel-bottom">
                        <span>{request.trim().length} characters</span>

                        <button
                          className="clear-btn"
                          onClick={() => updateRequest('')}
                          disabled={!request}
                        >
                          Clear
                        </button>
                      </div>

                      <div className="action-row">
                        <span>✳ &nbsp; AI + RULE-BASED ANALYSIS</span>

                        <button
                          className="analyze-btn"
                          disabled={!request.trim()}
                          onClick={openAnalysis}
                        >
                          Continue to analysis <span>↗</span>
                        </button>
                      </div>
                    </div>

                    <div className="samples">
                      <span className="eyebrow">
                        NEED A STARTING POINT?
                      </span>

                      <div className="sample-list">
                        {samples.map((sample, index) => (
                          <button
                            key={index}
                            onClick={() => updateRequest(sample)}
                          >
                            <span>0{index + 1}</span>
                            {sample}
                            <b>↗</b>
                          </button>
                        ))}
                      </div>
                    </div>
                  </section>

                  <section className="intelligence-section">
                    <div className="section-title">
                      <div>
                        <span className="eyebrow">
                          02 / INTELLIGENCE LAYER
                        </span>
                        <h2>See beyond the brief.</h2>
                      </div>

                      <span className="coming-soon">
                        CORE MODULES
                      </span>
                    </div>

                    <div className="module-grid">
                      <div className="module-card">
                        <div className="module-card-top">
                          <span className="module-number">
                            01 / CONNECTIONS
                          </span>
                          <span className="module-arrow">↗</span>
                        </div>

                        <div className="module-visual">
                          <div className="network-art">
                            <div className="network-line line-a" />
                            <div className="network-line line-b" />
                            <div className="network-line line-c" />
                            <div className="network-line line-d" />
                            <span className="network-node center-node" />
                            <span className="network-node n-a" />
                            <span className="network-node n-b" />
                            <span className="network-node n-c" />
                            <span className="network-node n-d" />
                            <span className="network-node n-e" />
                          </div>
                        </div>

                        <div className="module-content">
                          <span className="module-label">
                            DEPENDENCY EXPLORATION
                          </span>
                          <h3>RippleMap</h3>
                          <p>
                            Explore how one decision affects the rest of the project.
                          </p>
                        </div>

                        <div className="module-footer">
                          <span>DECISION NETWORK</span>
                          <strong>01</strong>
                        </div>
                      </div>

                      <div className="module-card">
                        <div className="module-card-top">
                          <span className="module-number">
                            02 / UNCERTAINTY
                          </span>
                          <span className="module-arrow">↗</span>
                        </div>

                        <div className="module-visual">
                          <div className="debt-art">
                            <div className="debt-orbit orbit-a" />
                            <div className="debt-orbit orbit-b" />
                            <div className="debt-ring">
                              <strong>?</strong>
                            </div>
                            <span className="debt-dot dot-a" />
                            <span className="debt-dot dot-b" />
                          </div>
                        </div>

                        <div className="module-content">
                          <span className="module-label">
                            UNRESOLVED DECISIONS
                          </span>
                          <h3>Decision Debt</h3>
                          <p>
                            Identify unanswered decisions before they become project risks.
                          </p>
                        </div>

                        <div className="module-footer">
                          <span>CLARITY TRACKER</span>
                          <strong>02</strong>
                        </div>
                      </div>

                      <div className="module-card">
                        <div className="module-card-top">
                          <span className="module-number">
                            03 / SCOPE
                          </span>
                          <span className="module-arrow">↗</span>
                        </div>

                        <div className="module-visual">
                          <div className="radar-art">
                            <div className="radar-circle radar-a" />
                            <div className="radar-circle radar-b" />
                            <div className="radar-circle radar-c" />
                            <div className="radar-sweep" />
                            <span className="radar-point point-a" />
                            <span className="radar-point point-b" />
                            <span className="radar-point point-c" />
                          </div>
                        </div>

                        <div className="module-content">
                          <span className="module-label">
                            SCOPE ANALYSIS
                          </span>
                          <h3>Scope Radar</h3>
                          <p>
                            Reveal missing requirements, uncertainty and scope gaps.
                          </p>
                        </div>

                        <div className="module-footer">
                          <span>REQUIREMENT SCAN</span>
                          <strong>03</strong>
                        </div>
                      </div>
                    </div>
                  </section>
                </>
              )}

              {activeTab === 'New Analysis' && (
                <section className="simple-page">
                  <span className="eyebrow">02 / NEW ANALYSIS</span>

                  <h1>
                    Let's clarify<br />
                    <span>the idea.</span>
                  </h1>

                  <p>
                    Describe your project and let BRIEFREADY
                    identify its requirements and unanswered decisions.
                  </p>

                  <div className="request-panel">
                    <div className="panel-top">
                      <span>PROJECT REQUEST</span>
                      <span className="input-indicator">
                        ● INPUT AREA
                      </span>
                    </div>

                    <textarea
                      value={request}
                      onChange={event => updateRequest(event.target.value)}
                      placeholder="Describe what you want to build. Include whatever details you already know..."
                      rows={7}
                      disabled={isAnalyzing}
                    />

                    <div className="panel-bottom">
                      <span>{request.trim().length} characters</span>

                      <button
                        className="clear-btn"
                        onClick={() => updateRequest('')}
                        disabled={!request || isAnalyzing}
                      >
                        Clear
                      </button>
                    </div>

                    <div className="action-row">
                      <span>
                        ✳ &nbsp;
                        {isAnalyzing
                          ? 'PROCESSING PROJECT REQUEST'
                          : 'RULE-BASED ANALYSIS ENGINE'}
                      </span>

                      <button
                        className="analyze-btn"
                        disabled={!request.trim() || isAnalyzing}
                        onClick={handleAnalyze}
                      >
                        {isAnalyzing
                          ? 'Analysing...'
                          : 'Analyse request ↗'}
                      </button>
                    </div>
                  </div>

                  {isAnalyzing && (
                    <div className="analysis-loading" role="status">
                      <span className="live-dot" />
                      <div>
                        <strong>Analysing your project...</strong>
                        <p>
                          Identifying requirements, constraints and
                          unresolved information.
                        </p>
                      </div>
                    </div>
                  )}

                  {analysisError && (
                    <div className="analysis-error" role="alert">
                      <strong>ANALYSIS COULD NOT BE COMPLETED</strong>
                      <p>{analysisError}</p>

                      <button
                        className="clear-btn"
                        onClick={handleAnalyze}
                        disabled={isAnalyzing || !request.trim()}
                      >
                        TRY AGAIN ↗
                      </button>
                    </div>
                  )}

                  {analysis &&
                    renderAnalysisResults(
                      analysis,
                      request.trim(),
                      false,
                      checklist
                    )}

                  {!analysis && !analysisError && !isAnalyzing && (
                    <p className="development-note">
                      Your analysis results will appear here once the
                      request has been processed.
                    </p>
                  )}
                </section>
              )}

              {activeTab === 'Saved Briefs' && (
                <section className="simple-page">
                  <span className="eyebrow">03 / YOUR LIBRARY</span>

                  <h1>
                    Saved <span>briefs.</span>
                  </h1>

                  <p>
                    Your saved project analyses, organised in one place.
                  </p>

                  {selectedBrief ? (
                    <>
                      <button
                        className="clear-btn"
                        onClick={() => {
                          setSelectedBrief(null)
                          setSaveMessage('')
                          setNewChecklistItem('')
                        }}
                      >
                        ← BACK TO LIBRARY
                      </button>

                      <div className="result-block saved-request">
                        <span className="eyebrow">ORIGINAL REQUEST</span>
                        <p>{selectedBrief.request}</p>
                        <small>SAVED ON {selectedBrief.date}</small>
                      </div>

                      {renderAnalysisResults(
                        selectedBrief.result,
                        selectedBrief.request,
                        true,
                        selectedBrief.checklist
                      )}
                    </>
                  ) : savedBriefs.length > 0 ? (
                    <div className="saved-brief-list">
                      {savedBriefs.map(brief => (
                        <button
                          className="saved-brief-card"
                          key={brief.id}
                          onClick={() => {
                            setSelectedBrief(brief)
                            setSaveMessage('')
                            setNewChecklistItem('')
                          }}
                        >
                          <div>
                            <span className="eyebrow">
                              SAVED / {brief.date}
                            </span>

                            <h3>
                              {brief.result.objective || 'Untitled project'}
                            </h3>

                            <p>
                              {brief.result.features.length} features
                              {' · '}
                              {brief.result.missing_information.length} unresolved items
                              {' · '}
                              {brief.checklist.filter(item => item.checked).length}
                              {' / '}
                              {brief.checklist.length} confirmed
                            </p>
                          </div>

                          <div className="saved-brief-score">
                            <strong>
                              {brief.result.completeness_score}%
                            </strong>
                            <span>↗</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="empty-library">
                      <div className="empty-icon">▤</div>

                      <h2>Your library is waiting.</h2>

                      <p>
                        No saved briefs yet. Start a new analysis
                        to build your first one.
                      </p>

                      <button
                        className="analyze-btn"
                        onClick={openAnalysis}
                      >
                        START A PROJECT ↗
                      </button>
                    </div>
                  )}
                </section>
              )}
{activeTab === 'Profile' && (
  <section className="profile-page">
    <span className="eyebrow">ACCOUNT / SETTINGS</span>

    <div className="profile-heading">
      <div>
        <h1>Account <span>settings.</span></h1>
        <p>Manage your personal information and account preferences.</p>
      </div>
    </div>

    <div className="profile-layout">
      <section className="profile-card profile-identity">
        <div className="profile-avatar-large">
          {profile.name.trim().charAt(0).toUpperCase() || 'U'}
        </div>

        <h2>{profile.name || 'Your name'}</h2>
        <p>{profile.email || 'No email added'}</p>

        <span className="profile-status">
          <i />
          PERSONAL ACCOUNT
        </span>
      </section>

      <section className="profile-card profile-details">
        <div className="profile-section-heading">
          <div>
            <span className="eyebrow">PROFILE DETAILS</span>
            <h2>Personal information</h2>
          </div>
          <span className="profile-edit-label">EDITABLE</span>
        </div>

        <label className="profile-field">
          <span>FULL NAME</span>
          <input
            value={profile.name}
            onChange={event =>
              setProfile({ ...profile, name: event.target.value })
            }
            placeholder="Enter your full name"
          />
        </label>

        <label className="profile-field">
          <span>EMAIL ADDRESS</span>
          <input
            type="email"
            value={profile.email}
            onChange={event =>
              setProfile({ ...profile, email: event.target.value })
            }
            placeholder="Enter your email address"
          />
        </label>

        <label className="profile-field">
          <span>USERNAME</span>
          <input
            value={profile.username ?? ''}
            onChange={event =>
              setProfile({ ...profile, username: event.target.value })
            }
            placeholder="Choose a username"
          />
        </label>

        <label className="profile-field">
          <span>PHONE NUMBER</span>
          <input
            type="tel"
            value={profile.phone ?? ''}
            onChange={event =>
              setProfile({ ...profile, phone: event.target.value })
            }
            placeholder="Enter your phone number"
          />
        </label>

        <div className="profile-divider" />

        <div className="profile-section-heading">
          <div>
            <span className="eyebrow">ACCOUNT</span>
            <h2>Account information</h2>
          </div>
        </div>

        <div className="profile-account-info">
          <span>ACCOUNT TYPE</span>
          <strong>Personal workspace</strong>
        </div>

        <p className="profile-save-note">
          <span />
          Changes are saved automatically on this browser.
        </p>
      </section>
    </div>
  </section>
)}
              <footer>
                <span>BRIEFREADY © 2026</span>
                <span>THINK BEYOND THE REQUEST.</span>
                <span>TEAM KAIRO ↗</span>
              </footer>
            </div>
          </section>
        </main>
      )}
    </>
  )
}

export default App
