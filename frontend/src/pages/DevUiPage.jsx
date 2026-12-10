// Design-system sheet (/dev/ui, dev server only; see App.jsx): every shared component and
// state, to compare with the Figma "Component states" screenshots 56 (Light) and 57 (Dark)
// from docs/DESIGN.md. Not translated: a tool for the team, like /screens.
//
// The theme switch previews Light, Dark or Winter without saving anything; ?theme=dark
// (or light, winter) opens the page with that theme. "Saved" goes back to the real theme.
// Columns with forced states use the .is-hover / .is-pressed / .is-focus classes.
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Modal from '../components/Modal'
import FormField from '../components/FormField'
import PasswordInput from '../components/PasswordInput'
import LoadingSkeleton from '../components/LoadingSkeleton'
import Button from '../components/ui/Button'
import IconButton from '../components/ui/IconButton'
import { Badge, Chip } from '../components/ui/Badge'
import Checkbox from '../components/ui/Checkbox'
import DatePicker from '../components/ui/DatePicker'
import Dropdown from '../components/ui/Dropdown'
import GlassSurface from '../components/ui/GlassSurface'
import Skeleton from '../components/ui/Skeleton'
import Spinner from '../components/ui/Spinner'
import { ToastCard } from '../components/ui/Toast'
import { IconCart, IconChevronDown, IconHeart, IconSearch, IconUser } from '../components/ui/icons'
import { useToast } from '../context/ToastContext'
import useTheme from '../hooks/useTheme'
import { setThemePreview } from '../utils/theme'

const PREVIEWS = [
  { value: null, label: 'Saved' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'winter', label: 'Winter' },
]

const TEXT_STYLES = [
  ['text-hero', 'Display/Hero 48/58'],
  ['text-section', 'Display/Section 40/48'],
  ['text-h1', 'Heading/H1 36/44'],
  ['text-h2', 'Heading/H2 28/36'],
  ['text-h3', 'Heading/H3 22/28'],
  ['text-h4', 'Heading/H4 20/28'],
  ['text-modal', 'Heading/Modal 24/30'],
  ['text-price text-accent', 'Price/M 18/24 · 44,900 DP'],
  ['text-body-l', 'Body/L 16/24'],
  ['text-body-m', 'Body/M 15/22'],
  ['text-body-s', 'Body/S 14/20'],
  ['text-label-s text-secondary', 'Label/S 13/18'],
  ['text-button-l', 'Button/L 20/28'],
  ['text-caption text-secondary', 'Caption 13/18'],
  ['text-micro text-secondary', 'Micro 12/16'],
]

const SWATCHES = [
  ['bg/page', 'var(--color-bg-page)'],
  ['text/primary', 'var(--color-text-primary)'],
  ['text/secondary', 'var(--color-text-secondary)'],
  ['accent/default', 'var(--color-accent-default)'],
  ['accent/ink (text)', 'var(--color-accent-ink)'],
  ['accent/soft', 'var(--color-accent-soft)'],
  ['border/input', 'var(--color-border-input)'],
  ['border/focus', 'var(--color-border-focus)'],
  ['state/error', 'var(--color-state-error)'],
  ['state/error-soft', 'var(--color-state-error-soft)'],
  ['state/success', 'var(--color-state-success)'],
  ['state/success-soft', 'var(--color-state-success-soft)'],
  ['neutral/soft', 'var(--color-neutral-soft)'],
  ['overlay/scrim', 'var(--color-overlay-scrim)'],
]

const SORT_OPTIONS = [
  { value: 'popular', label: 'Most popular' },
  { value: 'new', label: 'Newest' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'name', label: 'Name A–Z' },
]

const STATES = ['Default', 'Hover', 'Pressed', 'Focus', 'Disabled']
const STATE_CLASS = { Hover: 'is-hover', Pressed: 'is-pressed', Focus: 'is-focus' }

// Colorful block standing in for a product photo
const photoStyle = {
  backgroundImage:
    'radial-gradient(60% 60% at 30% 30%, #7ee0ff 0%, transparent 70%), radial-gradient(60% 60% at 75% 70%, #ff8fc2 0%, transparent 70%), linear-gradient(135deg, #ffe2a8, #c9b6ff)',
}

function Section({ title, note, children }) {
  return (
    <section className="flex flex-col gap-4 border-t border-input/40 py-8">
      <h2 className="text-h4">{title}</h2>
      {note && <p className="-mt-2 text-caption text-secondary">{note}</p>}
      {children}
    </section>
  )
}

function Row({ children }) {
  return <div className="flex flex-wrap items-end gap-x-6 gap-y-5">{children}</div>
}

// One labeled sample; `stretch` lets a field take the full column width
function State({ label, stretch = false, children }) {
  return (
    <div className={`flex flex-col gap-2 ${stretch ? 'items-stretch' : 'items-start'}`}>
      <span className="text-micro text-secondary">{label}</span>
      {children}
    </div>
  )
}

function ButtonStates({ variant, size, text }) {
  return (
    <Row>
      {STATES.map((state) => (
        <State key={state} label={state}>
          <Button variant={variant} size={size} disabled={state === 'Disabled'} className={STATE_CLASS[state] ?? ''}>
            {text}
          </Button>
        </State>
      ))}
    </Row>
  )
}

function DevUiPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const requested = searchParams.get('theme')
  const preview = ['light', 'dark', 'winter'].includes(requested) ? requested : null
  const { theme, mode, winter } = useTheme()
  const toast = useToast()

  const [sort, setSort] = useState('popular')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [agree, setAgree] = useState(true)
  const [chip, setChip] = useState('all')
  const [jellyChip, setJellyChip] = useState(30)
  const [dateFrom, setDateFrom] = useState(() => new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10))
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().slice(0, 10))
  const [favorite, setFavorite] = useState(false)

  // Preview the chosen theme while the page is open
  useEffect(() => {
    setThemePreview(preview)
    return () => setThemePreview(null)
  }, [preview])

  function choosePreview(value) {
    const next = new URLSearchParams(searchParams)
    if (value) next.set('theme', value)
    else next.delete('theme')
    setSearchParams(next, { replace: true })
  }

  return (
    <main className="mx-auto w-full max-w-[1200px] px-4 py-10 sm:px-6">
      <header className="flex flex-col gap-4 pb-6">
        <p className="text-caption text-secondary">Dev · Design system</p>
        <h1 className="text-h1">Component states</h1>
        <p className="max-w-2xl text-body-m text-secondary">
          Shared components from docs/DESIGN.md in every state. Compare with the Figma screenshots 56 (light) and 57
          (dark). Shown theme: <strong className="text-primary">{theme}</strong> · saved Light / Dark choice: {mode}
          {winter ? ' · Winter is on for this account' : ''}.
        </p>
        <div role="group" aria-label="Preview theme" className="segmented self-start">
          {PREVIEWS.map((option) => (
            <button
              key={option.label}
              type="button"
              aria-pressed={preview === option.value}
              onClick={() => choosePreview(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </header>

      <Section title="Typography" note="Unbounded: display, headings, prices. Nunito: text and UI. Latin, Polish and Cyrillic.">
        <div className="flex flex-col gap-3">
          {TEXT_STYLES.map(([className, name]) => (
            <div key={name} className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-6">
              <span className="w-48 shrink-0 text-micro text-secondary">{name}</span>
              <span className={`min-w-0 break-words ${className}`}>Zażółć gęślą · Їжак ґудзик · Save 30%</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Colors" note="Tokens of the shown theme (styles/tokens.css).">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {SWATCHES.map(([name, color]) => (
            <GlassSurface key={name} radius="lg" className="flex flex-col gap-2 p-2">
              <span className="h-12 rounded-xl" style={{ background: color }} />
              <span className="text-micro">{name}</span>
            </GlassSurface>
          ))}
        </div>
      </Section>

      <Section title="Button — accent (M)">
        <ButtonStates variant="accent" size="m" text="Add to cart" />
      </Section>

      <Section title="Button — secondary (M)">
        <ButtonStates variant="secondary" size="m" text="Compare" />
      </Section>

      <Section title="Button — small (S) accent / secondary">
        <ButtonStates variant="accent" size="s" text="Add" />
        <ButtonStates variant="secondary" size="s" text="Edit" />
      </Section>

      <Section title="Button — loading and L" note="Loading keeps focus (aria-disabled) and sets aria-busy. L is full width, only for log in / sign up.">
        <Row>
          <State label="Loading M">
            <Button loading>Add to cart</Button>
          </State>
          <State label="Loading S">
            <Button variant="secondary" size="s" loading>
              Saving
            </Button>
          </State>
          <State label="With icon">
            <Button icon={<IconCart />}>Add to cart</Button>
          </State>
        </Row>
        <div className="flex max-w-sm flex-col gap-3">
          <Button size="l">Log in</Button>
          <Button size="l" variant="secondary">
            Continue with Google
          </Button>
        </div>
      </Section>

      <Section title="Icon button (header)">
        <Row>
          {STATES.map((state) => (
            <State key={state} label={state}>
              <IconButton
                label={`Favorites (${state})`}
                icon={<IconHeart />}
                disabled={state === 'Disabled'}
                className={STATE_CLASS[state] ?? ''}
              />
            </State>
          ))}
          <State label="Active">
            <IconButton label="Cart (active)" icon={<IconCart />} active />
          </State>
          <State label={`Toggle (${favorite ? 'on' : 'off'})`}>
            <IconButton label="Favorite" icon={<IconHeart />} pressed={favorite} onClick={() => setFavorite(!favorite)} />
          </State>
          <State label="Counter">
            <IconButton label="Cart, 3 items" icon={<IconCart />}>
              <Badge variant="accent" count className="absolute -right-2 -top-2" aria-hidden="true">
                3
              </Badge>
            </IconButton>
          </State>
          <State label="Profile">
            <IconButton label="Profile menu" icon={<IconUser />} />
          </State>
        </Row>
      </Section>

      <Section title="Input — underline">
        <div className="grid grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          <FormField id="dev-email" label="Email" type="email" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} />
          <FormField id="dev-filled" label="Filled" defaultValue="anna@dopamine.shop" />
          <State label="Hover" stretch>
            <input aria-label="Hover sample" className="field-underline is-hover" defaultValue="anna@dopamine.shop" />
          </State>
          <State label="Focus" stretch>
            <input aria-label="Focus sample" className="field-underline is-focus" defaultValue="anna@dopamine.shop" />
          </State>
          <FormField id="dev-error" label="Email" defaultValue="anna@" error="Enter a valid email address" />
          <FormField id="dev-disabled" label="Disabled" defaultValue="anna@dopamine.shop" disabled />
          <div className="flex flex-col">
            <label htmlFor="dev-password" className="field-label mb-1">
              Password
            </label>
            <PasswordInput id="dev-password" defaultValue="secret-password" autoComplete="off" />
          </div>
          <div className="flex flex-col">
            <label htmlFor="dev-password-error" className="field-label is-invalid mb-1">
              Password
            </label>
            <PasswordInput id="dev-password-error" defaultValue="wrong" aria-invalid="true" aria-describedby="dev-password-error-text" autoComplete="off" />
            <p id="dev-password-error-text" className="field-error mt-1.5">
              Incorrect email or password
            </p>
          </div>
        </div>
      </Section>

      <Section title="Input — pill (search, tracking, dropdown trigger)">
        <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
          <FormField id="dev-search" variant="pill" label="Search" placeholder="Search products" icon={<IconSearch />} />
          <State label="Filled" stretch>
            <div className="field-pill">
              <IconSearch />
              <input aria-label="Filled sample" defaultValue="Wireless headphones" />
            </div>
          </State>
          <State label="Hover" stretch>
            <div className="field-pill is-hover">
              <IconSearch />
              <input aria-label="Hover sample" placeholder="e.g. DS-1A2B3C4D5E" />
            </div>
          </State>
          <State label="Focus" stretch>
            <div className="field-pill is-focus">
              <IconSearch />
              <input aria-label="Focus sample" placeholder="e.g. DS-1A2B3C4D5E" />
            </div>
          </State>
          <FormField id="dev-tracking" variant="pill" label="Tracking number" defaultValue="abc" error="Use the format DS-XXXXXXXXXX" />
          <FormField id="dev-pill-disabled" variant="pill" label="Disabled" placeholder="Search products" icon={<IconSearch />} disabled />
        </div>
      </Section>

      <Section title="Checkbox">
        <Row>
          <State label="Default">
            <Checkbox label="Only in stock" />
          </State>
          <State label="Checked">
            <Checkbox label="I agree" checked={agree} onChange={(event) => setAgree(event.target.checked)} />
          </State>
          <State label="Hover">
            <Checkbox aria-label="Hover sample" className="is-hover" />
          </State>
          <State label="Focus">
            <Checkbox aria-label="Focus sample" className="is-focus" defaultChecked />
          </State>
          <State label="Disabled">
            <Checkbox label="Disabled" disabled />
          </State>
          <State label="Disabled checked">
            <Checkbox label="Disabled" disabled defaultChecked />
          </State>
        </Row>
      </Section>

      <Section title="Badges and chips">
        <Row>
          <State label="Badge soft">
            <Badge>Bestseller</Badge>
          </State>
          <State label="Badge accent">
            <Badge variant="accent">New</Badge>
          </State>
          <State label="Neutral / success / error">
            <div className="flex gap-2">
              <Badge variant="neutral">Created</Badge>
              <Badge variant="success">+12%</Badge>
              <Badge variant="error">−8%</Badge>
            </div>
          </State>
          <State label="Counter">
            <div className="flex gap-2">
              <Badge variant="accent" count>
                3
              </Badge>
              <Badge variant="accent" count>
                99+
              </Badge>
            </div>
          </State>
        </Row>
        <Row>
          {[
            ['all', 'All products'],
            ['food', 'Asian food'],
            ['drinks', 'Drinks'],
          ].map(([value, text]) => (
            <State key={value} label={chip === value ? 'Selected' : 'Default'}>
              <Chip selected={chip === value} onClick={() => setChip(value)}>
                {text}
              </Chip>
            </State>
          ))}
          <State label="Hover">
            <Chip className="is-hover">Clothes</Chip>
          </State>
          <State label="Focus">
            <Chip className="is-focus">Shoes</Chip>
          </State>
          <State label="Disabled">
            <Chip disabled>Toys</Chip>
          </State>
        </Row>
        <Row>
          {[7, 30, 90].map((days) => (
            <State key={days} label={jellyChip === days ? 'Jelly, selected' : 'Jelly'}>
              <Chip variant="jelly" selected={jellyChip === days} onClick={() => setJellyChip(days)}>
                {days} days
              </Chip>
            </State>
          ))}
          <State label="Jelly, hover">
            <Chip variant="jelly" className="is-hover">
              Custom dates
            </Chip>
          </State>
        </Row>
      </Section>

      <Section title="Dropdown" note="Glass menu, radius 16, padding 8, rows 36; opens 8px under the trigger; the chevron turns. Keyboard: arrows, Home / End, Enter, Esc, letters.">
        <div className="grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {/* Static open state, as on screenshot 07. First in the DOM, so the live menus open over it */}
          <State label="Open (static sample)" stretch>
            <div className="relative mb-56" aria-hidden="true">
              <div className="field-pill is-open">
                <span>{SORT_OPTIONS[0].label}</span>
                <IconChevronDown className="dropdown-chevron" />
              </div>
              <div className="menu glass glass-overlay left-0">
                <div className="menu-list">
                  {SORT_OPTIONS.map((option, index) => (
                    <div key={option.value} className={`menu-item ${index === 0 ? 'is-selected' : ''} ${index === 2 ? 'is-highlighted' : ''}`}>
                      {option.label}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </State>
          <Dropdown label="Sort by" value={sort} options={SORT_OPTIONS} onChange={setSort} />
          <Dropdown label="Language (aligned right)" value="en" options={[{ value: 'en', label: 'English' }, { value: 'pl', label: 'Polski' }, { value: 'uk', label: 'Українська' }]} align="end" />
          <Dropdown label="Disabled" value="popular" options={SORT_OPTIONS} disabled />
        </div>
      </Section>

      <Section
        title="Date picker"
        note="Pill trigger with the date in the UI language; glass panel 8px under the field. Today: accent ring, chosen: jelly pill, the days between From and To: accent/soft. Keyboard: arrows, PageUp / PageDown, Home / End, Enter, Esc."
      >
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <DatePicker
            id="dev-date-from"
            label="From"
            value={dateFrom}
            max={dateTo || undefined}
            rangeEnd={dateTo}
            onChange={setDateFrom}
          />
          <DatePicker id="dev-date-to" label="To" value={dateTo} min={dateFrom || undefined} rangeStart={dateFrom} onChange={setDateTo} />
          <DatePicker id="dev-date-empty" label="Empty" value="" onChange={() => {}} />
          <DatePicker id="dev-date-error" label="Error" value="" onChange={() => {}} error="Choose a date" />
        </div>
      </Section>

      <Section title="Glass surfaces" note="Fill gradient + 1.5px edge on top; the photo sits under the edge. Radius 24 cards, 32 large cards, 16 photos.">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <GlassSurface className="flex flex-col gap-3 p-3">
            <div className="aspect-square rounded-2xl" style={photoStyle} />
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-body-m font-bold">Spicy ramen bowl with egg</p>
                <p className="text-caption text-secondary">Asian food</p>
              </div>
              <IconButton label="Add to favorites" icon={<IconHeart />} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-price text-accent">8.90 DP</span>
              <Button size="s">Add</Button>
            </div>
          </GlassSurface>
          <GlassSurface radius="2xl" className="flex flex-col justify-end gap-2 p-8">
            <p className="text-h3">Large card</p>
            <p className="text-body-s text-secondary">Radius 32, card padding 32.</p>
          </GlassSurface>
          <GlassSurface overlay radius="lg" className="flex flex-col gap-2 p-4">
            <p className="text-label-title font-bold">Overlay surface</p>
            <p className="text-body-s text-secondary">Page color under the tint + Shadow/Overlay S (menus, toasts, modals).</p>
          </GlassSurface>
          <div className="relative overflow-hidden rounded-3xl" style={photoStyle}>
            <GlassSurface className="m-6 p-4">
              <p className="text-body-s font-bold">Glass over a photo</p>
            </GlassSurface>
          </div>
        </div>
      </Section>

      <Section title="Loading — skeletons and spinner" note="neutral/soft, shimmer 1.2s; no shimmer with prefers-reduced-motion. Spinner 40px, accent.">
        <div className="grid grid-cols-1 items-start gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <LoadingSkeleton count={1} gridClassName="grid-cols-1" />
          <div className="sm:col-span-2">
            <LoadingSkeleton variant="list" count={2} />
          </div>
          <div className="flex flex-col items-start gap-4">
            <Skeleton className="h-11 w-full rounded-full" />
            <Spinner />
            <Button loading size="s" variant="secondary">
              Loading
            </Button>
          </div>
        </div>
      </Section>

      <Section title="Toasts" note="Top right under the header, 12px apart. Info and success hide after 4s (paused on hover / focus); errors stay until closed.">
        <div className="flex max-w-sm flex-col gap-3">
          <ToastCard type="success" message="Added to cart" onClose={() => {}} />
          <ToastCard type="info" message="Your order is on the way" onClose={() => {}} />
          <ToastCard type="error" message="Something went wrong. Try again" onClose={() => {}} />
        </div>
        <Row>
          <Button size="s" variant="secondary" onClick={() => toast.success('Added to cart')}>
            Show success
          </Button>
          <Button size="s" variant="secondary" onClick={() => toast.info('+1,000 DP added to your balance')}>
            Show info
          </Button>
          <Button size="s" variant="secondary" onClick={() => toast.error('Payment failed. The card was declined')}>
            Show error
          </Button>
        </Row>
      </Section>

      <Section title="Modal" note="Glass panel, radius 32, Shadow/Overlay L over overlay/scrim. Esc closes (an open dropdown first), Tab stays inside.">
        <Row>
          <Button onClick={() => setIsModalOpen(true)}>Open modal</Button>
        </Row>
      </Section>

      {isModalOpen && (
        <Modal title="Test payment" onClose={() => setIsModalOpen(false)}>
          <div className="flex flex-col gap-5">
            <p className="text-body-m text-secondary">1,000 DP for $2.00. Use the test card 4242 4242 4242 4242.</p>
            <FormField id="dev-modal-card" label="Card number" placeholder="1234 5678 9012 3456" inputMode="numeric" />
            <Dropdown label="Pack" value="1000" options={[{ value: '1000', label: '1,000 DP' }, { value: '5000', label: '5,000 DP' }]} />
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={() => setIsModalOpen(false)}>
                Cancel
              </Button>
              <Button onClick={() => setIsModalOpen(false)}>Pay</Button>
            </div>
          </div>
        </Modal>
      )}
    </main>
  )
}

export default DevUiPage
