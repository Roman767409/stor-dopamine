// Admin "Logs" screen: audit log from GET /api/admin/logs with filters, pagination
// and an expandable details payload
import { Fragment, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import api from '../api'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import LoadingSkeleton from '../components/LoadingSkeleton'
import { getErrorKey, isForbidden } from '../utils/apiErrors'
import { summarizeLog } from '../utils/auditSummary'
import { formatDp, formatLocalDateTime } from '../utils/format'
import Pagination from '../components/Pagination'
import Button from '../components/ui/Button'
import DatePicker from '../components/ui/DatePicker'
import Dropdown from '../components/ui/Dropdown'
import { IconSearch } from '../components/ui/icons'
import { errorClass, focusRing, labelClass } from '../utils/styles'

const PAGE_SIZE = 20
const SEARCH_DEBOUNCE_MS = 300
const REQUEST_ID_PREVIEW_LENGTH = 8
const ENTITY_ID_PREVIEW_LENGTH = 8

const EMPTY_FILTERS = { action: '', dateFrom: '', dateTo: '' }

function shortRequestId(requestId) {
  if (!requestId) return '—'
  return requestId.length > REQUEST_ID_PREVIEW_LENGTH
    ? `${requestId.slice(0, REQUEST_ID_PREVIEW_LENGTH)}…`
    : requestId
}

// First characters of the entity id; the full value goes into the title tooltip
function shortEntityId(entityId) {
  return String(entityId).slice(0, ENTITY_ID_PREVIEW_LENGTH)
}

// Badge colors by the kind of action: removals red, creations green, changes accent
function actionBadgeClass(action) {
  if (/DELET|DEACTIV|REMOV|FAIL|REVOK/.test(action)) return 'bg-error-soft text-error'
  if (/CREAT|PURCHAS|ACTIVAT|REGISTER|ADDED/.test(action)) return 'bg-success-soft text-success'
  if (/UPDAT|RESET|CHANG|EDIT|SET/.test(action)) return 'bg-accent-soft text-accent'
  return 'bg-neutral-soft text-primary'
}

function AdminLogsPage() {
  const { t } = useTranslation()
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [actor, setActor] = useState('')
  // Actor text that actually went into the request (updated after a pause in typing)
  const [actorQuery, setActorQuery] = useState('')
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  // Last server answer together with the request key it belongs to
  // (error and filterError are translation keys)
  const [result, setResult] = useState({
    key: null,
    items: [],
    total: 0,
    error: null,
    filterError: null,
  })
  const [forbidden, setForbidden] = useState(false)
  const [actions, setActions] = useState([])
  const [expandedId, setExpandedId] = useState(null)

  const params = { page, page_size: PAGE_SIZE }
  if (filters.action) params.action = filters.action
  if (actorQuery) params.actor = actorQuery
  if (filters.dateFrom) params.date_from = filters.dateFrom
  if (filters.dateTo) params.date_to = filters.dateTo
  const requestKey = JSON.stringify([params, attempt])
  const isLoading = result.key !== requestKey
  const hasFilters = Boolean(filters.action || actorQuery || filters.dateFrom || filters.dateTo)

  // Action names for the filter; the select keeps only "All actions" if this fails
  useEffect(() => {
    const controller = new AbortController()
    let cancelled = false
    api
      .get('/api/admin/logs/actions', { signal: controller.signal })
      .then((response) => {
        if (!cancelled) setActions(response.data.actions ?? [])
      })
      .catch((error) => {
        if (!cancelled && isForbidden(error)) setForbidden(true)
      })
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [])

  // Send the actor search after a pause in typing, not on every letter
  useEffect(() => {
    const timer = setTimeout(() => {
      setActorQuery(actor.trim())
      setPage(1)
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [actor])

  useEffect(() => {
    // Abort and ignore the request if filters, page or attempt change while it is in flight
    const controller = new AbortController()
    let cancelled = false
    const [requestParams] = JSON.parse(requestKey)

    api
      .get('/api/admin/logs', { params: requestParams, signal: controller.signal })
      .then((response) => {
        if (cancelled) return
        const { items, total } = response.data
        setResult({ key: requestKey, items, total, error: null, filterError: null })
        const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE))
        if (requestParams.page > lastPage) setPage(lastPage)
      })
      .catch((error) => {
        if (cancelled) return
        if (isForbidden(error)) setForbidden(true)
        // Invalid filter values (e.g. INVALID_DATE_RANGE) are shown next to the filters
        const isFilterError = error.response?.status === 422
        const errorKey = getErrorKey(error, 'admin.logs.loadError')
        setResult({
          key: requestKey,
          items: [],
          total: 0,
          error: isFilterError ? null : errorKey,
          filterError: isFilterError ? errorKey : null,
        })
      })

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [requestKey])

  function updateFilter(name, value) {
    setFilters((prev) => ({ ...prev, [name]: value }))
    setPage(1)
  }

  function resetFilters() {
    setFilters(EMPTY_FILTERS)
    setActor('')
    setActorQuery('')
    setPage(1)
  }

  if (forbidden) {
    return <ErrorState message={t('errors.FORBIDDEN')} />
  }

  const { items: logs, total, error, filterError } = result
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const dateError = !isLoading && filterError ? t(filterError) : ''

  return (
    <>
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Dropdown
          id="logs-action"
          label={t('admin.logs.actionType')}
          value={filters.action}
          options={[{ value: '', label: t('admin.logs.allActions') }, ...actions.map((type) => ({ value: type, label: type }))]}
          onChange={(value) => updateFilter('action', value)}
          menuClassName="min-w-64"
        />
        <div className="flex flex-col">
          <label htmlFor="logs-search" className={`${labelClass} mb-1.5`}>
            {t('admin.logs.userEmail')}
          </label>
          <div className="field-pill">
            <input
              id="logs-search"
              type="search"
              placeholder="name@example.com"
              maxLength={254}
              value={actor}
              onChange={(event) => setActor(event.target.value)}
            />
          </div>
        </div>
        {/* "From" cannot be later than "To" and the other way round; the days between are tinted */}
        <DatePicker
          id="logs-date-from"
          label={t('admin.logs.from')}
          value={filters.dateFrom}
          max={filters.dateTo || undefined}
          rangeEnd={filters.dateTo}
          invalid={Boolean(dateError)}
          describedBy={dateError ? 'logs-date-error' : undefined}
          onChange={(value) => updateFilter('dateFrom', value)}
        />
        <DatePicker
          id="logs-date-to"
          label={t('admin.logs.to')}
          value={filters.dateTo}
          min={filters.dateFrom || undefined}
          rangeStart={filters.dateFrom}
          invalid={Boolean(dateError)}
          describedBy={dateError ? 'logs-date-error' : undefined}
          onChange={(value) => updateFilter('dateTo', value)}
        />
        {dateError && (
          <p id="logs-date-error" role="alert" className={`${errorClass} -mt-2 px-5 sm:col-span-2 xl:col-span-2 xl:col-start-3`}>
            {dateError}
          </p>
        )}
      </div>

      {isLoading && <LoadingSkeleton variant="list" />}

      {!isLoading && error && <ErrorState message={t(error)} onRetry={() => setAttempt((value) => value + 1)} />}

      {!isLoading && !error && logs.length === 0 && (
        <EmptyState
          icon={<IconSearch />}
          title={t('admin.logs.emptyTitle')}
          text={hasFilters ? t('admin.logs.emptyText') : undefined}
          actionLabel={hasFilters ? t('common.resetFilters') : undefined}
          onAction={hasFilters ? resetFilters : undefined}
        />
      )}

      {!isLoading && !error && logs.length > 0 && (
        <>
          {/* Scrolls sideways inside the card when the screen is too narrow */}
          <div
            role="region"
            aria-label={t('admin.logs.title')}
            tabIndex={0}
            className={`glass overflow-x-auto rounded-3xl px-4 py-2 sm:px-6 ${focusRing}`}
          >
            <table className="admin-table min-w-[40rem]">
              <thead>
                <tr>
                  <th scope="col">{t('admin.logs.time')}</th>
                  <th scope="col">{t('admin.logs.user')}</th>
                  <th scope="col">{t('admin.logs.action')}</th>
                  <th scope="col" className="hidden lg:table-cell">
                    {t('admin.logs.requestId')}
                  </th>
                  <th scope="col" className="text-right">
                    <span className="sr-only">{t('admin.logs.details')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => {
                  const isExpanded = expandedId === log.id
                  const detailsId = `details-${log.id}`
                  const hasDetails = log.details !== null && log.details !== undefined
                  const fullDetails = hasDetails ? JSON.stringify(log.details, null, 2) : ''
                  return (
                    <Fragment key={log.id}>
                      <tr>
                        <td className="whitespace-nowrap text-secondary">{formatLocalDateTime(log.created_at)}</td>
                        <td>
                          <span className="break-all">{log.actor_email || '—'}</span>
                        </td>
                        <td>
                          <span className={`badge break-all ${actionBadgeClass(log.action)}`}>{log.action}</span>
                          {log.entity_id && (
                            <span className="ml-2 text-micro text-secondary" title={String(log.entity_id)}>
                              {shortEntityId(log.entity_id)}
                            </span>
                          )}
                          <span className="mt-1 block text-micro text-secondary break-words">
                            {summarizeLog(log, t, formatDp)}
                          </span>
                        </td>
                        <td
                          className="hidden whitespace-nowrap text-secondary lg:table-cell"
                          title={log.request_id || undefined}
                        >
                          {shortRequestId(log.request_id)}
                        </td>
                        <td className="text-right">
                          <Button
                            variant="secondary"
                            size="s"
                            aria-expanded={isExpanded}
                            aria-controls={detailsId}
                            onClick={() => setExpandedId(isExpanded ? null : log.id)}
                          >
                            {isExpanded ? t('admin.logs.hide') : t('admin.logs.show')}
                          </Button>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="border-t-0">
                          <td colSpan={5} className="pt-0">
                            <p className="mb-2 text-micro text-secondary break-all lg:hidden">
                              {t('admin.logs.requestIdValue', { id: log.request_id || '—' })}
                            </p>
                            <pre id={detailsId} className="code-block">
                              {hasDetails ? fullDetails : t('admin.logs.noDetails')}
                            </pre>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>

          <Pagination page={page} totalPages={totalPages} onChange={setPage} className="mt-8" />
        </>
      )}
    </>
  )
}

export default AdminLogsPage
