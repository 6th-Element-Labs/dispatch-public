import type { ConversationSummary, GmailAccount, MessageProjection } from './contracts.js'
import type { ThemeController } from './theme.js'
import './inbox-shell.css'
import './inbox-layout.css'

const labels = ['Customers', 'Finance', 'Travel']
const palette = ['#337fff', '#9c68f4', '#00aa99', '#fa9b38', '#dd5992']
const avatars = ['#0078ed', '#6358df', '#e04c83', '#009e90', '#e98533', '#9446cd', '#397fa8']

export function styleAvatar(el: HTMLElement, seed: string): void {
  let hash = 0
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  el.style.setProperty('--avatar', avatars[hash % avatars.length]!)
}

export function shortTime(iso: string, fallback: string): string {
  const date = new Date(iso)
  if (!Number.isFinite(date.getTime())) return fallback
  const day = new Date()
  if (date.toDateString() === day.toDateString())
    return date.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })
  day.setDate(day.getDate() - 1)
  if (date.toDateString() === day.toDateString()) return 'Yesterday'
  return date.toLocaleDateString('en', { month: 'short', day: 'numeric' })
}

function accountName(account?: GmailAccount): string {
  if (!account) return 'All'
  if (
    account.name &&
    !/@/.test(account.name) &&
    !/^(gmail|google|default|personal account)$/i.test(account.name) &&
    account.name.length < 16
  )
    return account.name
  const [user, domain] = account.email?.split('@') ?? []
  const name = !domain || domain === 'gmail.com' ? user : domain.split('.')[0]
  return name ? name.charAt(0).toUpperCase() + name.slice(1) : account.name
}

function makeButton(label: string, icon: string, click: () => void): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.title = label
  button.setAttribute('aria-label', label)
  button.innerHTML = `<i class="ti ti-${icon}" aria-hidden="true"></i>`
  button.onclick = click
  return button
}

// Stars and labels are browser preferences. Store opaque identities, never mail text.
function key(item: ConversationSummary): string {
  return 'dispatch.organize.v1:' + JSON.stringify([item.accountId, item.threadId])
}
function tags(item: ConversationSummary): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key(item)) ?? '[]')
    return Array.isArray(stored) ? stored.filter((value) => value === 'Starred' || labels.includes(value)) : []
  } catch {
    return []
  }
}

interface Actions {
  theme: ThemeController
  selectFilter: (filter: string) => void
  changeTags: () => void
  toggleCodex: () => void
  submit: (suggest: boolean) => void
  current: () => ConversationSummary | undefined
  error: (message: string) => void
}

export function installInbox(root: HTMLElement, actions: Actions) {
  document.documentElement.classList.add('dispatch-inbox')
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!
  const click = (selector: string) => () => root.querySelector<HTMLElement>(selector)?.click()
  const rail = get('.dispatch-rail')
  const head = get('[data-toolbar-messages]')
  if (!document.documentElement.classList.contains('dispatch-native')) {
    head.insertAdjacentHTML('afterbegin', '<span class="inbox-lights" aria-hidden="true"><i></i><i></i><i></i></span>')
  }
  const brand = Object.assign(document.createElement('strong'), { textContent: 'Dispatch' })
  get('[data-mailboxes-toggle]').after(brand)
  const newMail = makeButton('New message', 'edit', click('[data-compose]'))
  newMail.className = 'btn inbox-head-compose'
  brand.after(newMail)
  head.insertAdjacentHTML('afterend', '<div class="inbox-chips" role="group" aria-label="Account filters"></div>')
  get<HTMLInputElement>('[data-search]').placeholder = 'Search mail'
  get('[data-panel=agent]').append('Codex')
  const apps = document.createElement('nav')
  apps.className = 'inbox-apps'
  apps.setAttribute('aria-label', 'Dispatch apps')
  apps.innerHTML = `<button data-inbox-mail><i class="ti ti-mail"></i>Mail</button>
    <div data-bottom></div><button data-appearance aria-label="Toggle dark appearance" title="Toggle dark appearance"><i class="ti ti-moon"></i></button>
    <button data-preferences aria-label="Settings" title="Settings"><i class="ti ti-adjustments-horizontal"></i></button>
    <button data-profile aria-label="Gmail accounts" title="Gmail accounts"><i class="ti ti-user"></i></button>`
  rail.before(apps)
  get('[data-inbox-mail]').onclick = click('.dispatch-rail [data-mailbox=inbox]')
  get('[data-appearance]').onclick = () => actions.theme.set(actions.theme.resolved === 'light' ? 'dark' : 'light')
  get('[data-preferences]').onclick = click('[data-setup-open]')
  get('[data-profile]').onclick = click('[data-gmail-sync-open]')
  const compose = get('[data-compose]')
  compose.className = 'inbox-compose'
  compose.innerHTML = '<i class="ti ti-edit"></i>New Message<kbd>⌘N</kbd>'
  rail.prepend(compose)
  compose.insertAdjacentHTML('afterend', '<h4>Mailboxes</h4>')
  const listHead = document.createElement('div')
  listHead.className = 'inbox-list-head'
  listHead.innerHTML = '<div><p data-inbox-subtitle></p></div>'
  get('.dispatch-messages').prepend(listHead)
  listHead.firstElementChild!.prepend(get('.dispatch-folder'))
  const density = get('[data-density]')
  get('[data-folder-toggle]').title = 'Mailboxes and panels'
  density.innerHTML = '<i class="ti ti-filter-2"></i>'
  listHead.append(density, makeButton('New message', 'edit', click('[data-compose]')))
  get('[data-mail-state=unread]').insertAdjacentHTML('beforeend', '<span data-tab-count></span>')
  get('[data-activity-toggle]').setAttribute('aria-label', 'Mail activity')
  get('[data-activity-toggle]').title = 'Mail activity'
  const filterButton = (label: string, icon: string) => {
    const button = makeButton(label, icon, () => actions.selectFilter(label))
    button.append(label)
    button.dataset.organize = label
    button.title = label + ' · Current mailbox' + (label === 'Attachments' ? '' : ' · Only in this browser')
    return button
  }
  get('.dispatch-rail [data-mailbox=inbox]').after(filterButton('Starred', 'star'))
  rail.insertAdjacentHTML('beforeend', '<h4>Labels</h4>')
  labels.forEach((label) => rail.append(filterButton(label, 'circle-filled')))
  rail.insertAdjacentHTML('beforeend', '<h4>Smart folders</h4>')
  const tasks = makeButton('Open tasks', 'circle-check', click('.inbox-apps [data-work-nav=todos]'))
  tasks.append('Open tasks')
  rail.append(filterButton('Attachments', 'paperclip'), tasks)
  rail.insertAdjacentHTML('beforeend', '<div class="inbox-accounts"><h4>Accounts</h4><div data-accounts></div></div>')

  const toolbar = get('.dispatch-reader-toolbar')
  function group(...nodes: HTMLElement[]) {
    const capsule = document.createElement('div')
    capsule.className = 'inbox-capsule'
    capsule.append(...nodes)
    toolbar.append(capsule)
  }
  for (const button of toolbar.querySelectorAll<HTMLElement>('.dispatch-reader-action')) {
    button.title = button.getAttribute('aria-label') ?? ''
  }
  const menu = get('[data-reader-menu]')
  menu.prepend(get('[data-spam]'), get('[data-ask]'))
  group(get('[data-reply]'), get('[data-reply-all]'), get('[data-forward]'))
  group(get('[data-move-inbox]'), get('[data-archive]'), get('[data-trash]'), get('[data-read-state]'))
  const star = makeButton('Star · Only in this browser', 'star', () => toggle('Starred'))
  star.dataset.star = ''
  const organizer = document.createElement('div')
  organizer.className = 'inbox-organizer'
  const pop = document.createElement('div')
  pop.className = 'inbox-tags'
  pop.hidden = true
  pop.innerHTML = '<h4>Labels · Only in this browser</h4>'
  const tag = makeButton('Labels', 'folder-symlink', () => {
    if (!menu.hidden) get('[data-reader-more]').click()
    showLabels(pop.hidden)
  })
  get('[data-reader-more]').addEventListener('click', () => showLabels(false))
  tag.setAttribute('aria-expanded', 'false')
  function showLabels(open: boolean) {
    pop.hidden = !open
    tag.setAttribute('aria-expanded', String(open))
  }
  for (const label of labels) {
    const button = makeButton(label, 'circle-filled', () => toggle(label))
    button.append(label)
    button.dataset.label = label
    pop.append(button)
  }
  document.addEventListener('click', (e) => {
    if (!organizer.contains(e.target as Node)) showLabels(false)
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !pop.hidden) {
      showLabels(false)
      tag.focus()
    }
  })
  organizer.append(tag, pop)
  group(star, organizer, get('.dispatch-reader-more'))
  get('.dispatch-agent-header').append(makeButton('Close Codex', 'layout-sidebar-right-collapse', actions.toggleCodex))
  const shortcuts = document.createElement('div')
  shortcuts.className = 'inbox-agent-actions'
  const reply = makeButton('Draft reply', 'edit', click('[data-reply]'))
  reply.append('Draft reply')
  const todo = makeButton('See to-dos', 'list-check', click('.work-related button'))
  todo.append('See to-dos')
  shortcuts.append(reply, todo)
  get('[data-agent-stream]').after(shortcuts)
  const draftTools = get('.dispatch-draft-header-actions')
  draftTools.prepend(get('[data-send-draft]'))
  const revise = get('[data-revise-draft]')
  const discard = get('[data-discard-draft]')
  for (const action of [revise, discard]) {
    action.title = action.textContent!.trim()
    action.setAttribute('aria-label', action.title)
    action.dataset.expandedDraftAction = ''
    action.replaceChildren(action.querySelector('i')!)
  }
  get('[data-pop-out-draft]').before(revise)
  draftTools.append(discard)
  const draftFooter = get('.dispatch-draft .card-footer')
  draftFooter.append(get('[data-draft-account]').closest('.dispatch-draft-field')!)
  const draftTitle = get('.dispatch-draft-title')
  const draftHead = draftTitle.parentElement!
  function configureDraft(collapsed: boolean) {
    if (collapsed) draftHead.prepend(draftTitle)
    else draftFooter.append(draftTitle)
  }
  configureDraft(false)
  const askBar = document.createElement('div')
  askBar.className = 'inbox-ask'
  askBar.innerHTML = `<button data-suggest><i class="ti ti-sparkles"></i> Suggest replies</button>
    <form><i class="ti ti-sparkles"></i><input data-quick aria-label="Ask Codex about this email" placeholder="Ask Codex about this email…" autocomplete="off"><button type="submit" aria-label="Open Codex"><i class="ti ti-arrow-up"></i></button></form>`
  get('[data-reader]').append(askBar)
  const quick = get<HTMLInputElement>('[data-quick]')
  const prompt = get<HTMLTextAreaElement>('[data-prompt]')
  quick.oninput = () => {
    prompt.value = quick.value
    prompt.dispatchEvent(new Event('input', { bubbles: true }))
  }
  quick.onfocus = () => {
    if (quick.readOnly) get('[data-ask]').click()
  }
  askBar.querySelector('form')!.onsubmit = (e) => {
    e.preventDefault()
    if (quick.readOnly) get('[data-ask]').click()
    else actions.submit(false)
  }
  get('[data-suggest]').onclick = () => actions.submit(true)

  let accounts: GmailAccount[] = []
  const counts = new Map<string, number>()
  let filter = ''
  function paintTags(item?: ConversationSummary) {
    const active = item ? tags(item) : []
    tag.disabled = star.disabled = !item
    todo.hidden = !item?.accountId
    star.setAttribute('aria-pressed', String(active.includes('Starred')))
    const starred = active.includes('Starred')
    star.firstElementChild!.className = starred ? 'inbox-star' : 'ti ti-star'
    star.firstElementChild!.textContent = starred ? '★' : ''
    pop
      .querySelectorAll<HTMLElement>('[data-label]')
      .forEach((button) => button.setAttribute('aria-pressed', String(active.includes(button.dataset.label!))))
  }
  function toggle(label: string) {
    const item = actions.current()
    if (!item) return
    const next = new Set(tags(item))
    if (!next.delete(label)) next.add(label)
    try {
      if (next.size) localStorage.setItem(key(item), JSON.stringify([...next]))
      else localStorage.removeItem(key(item))
    } catch {
      actions.error('Could not save this label in the browser.')
      return
    }
    paintTags(item)
    actions.changeTags()
  }
  function dot(id?: string) {
    const el = document.createElement('span')
    el.className = 'inbox-dot'
    el.style.backgroundColor =
      palette[
        Math.max(
          0,
          accounts.findIndex((a) => a.id === id),
        ) % palette.length
      ]!
    return el
  }
  function accountButton(account?: GmailAccount) {
    const label = accountName(account)
    const button = makeButton(account?.email ?? 'All accounts', 'stack-2', () => {
      const select = get<HTMLSelectElement>('[data-account]')
      select.value = account?.id ?? ''
      select.dispatchEvent(new Event('change'))
    })
    button.dataset.scope = account?.id ?? ''
    if (account) button.replaceChildren(dot(account.id))
    const name = document.createElement('span')
    name.textContent = label
    const count = document.createElement('small')
    button.append(name, count)
    return button
  }
  let lastScope = ''
  let lastMailbox = ''
  function updateCounts() {
    const selected = accounts.find((a) => a.id === lastScope)
    root.querySelectorAll<HTMLElement>('[data-scope]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.scope === lastScope))
      button.querySelector('small')!.textContent = String(counts.get(button.dataset.scope!) || '')
    })
    const count = counts.get(lastScope)
    const scope = selected ? accountName(selected) : `${accounts.length} account${accounts.length === 1 ? '' : 's'}`
    get('[data-inbox-subtitle]').textContent = filter
      ? `${lastMailbox} · ${scope}`
      : scope + (lastMailbox === 'Inbox' && count !== undefined ? ` · ${count} unread` : '')
    get('[data-tab-count]').textContent = !filter && lastMailbox === 'Inbox' && count ? ' ' + count : ''
    const account = selected ?? accounts[0]
    if (account) {
      const user = account.email.split('@')[0] || account.name
      const parts = user.split(/[. _-]/).filter(Boolean)
      get('[data-profile]').textContent = (
        parts.length > 1
          ? parts
              .slice(0, 2)
              .map((s) => s[0])
              .join('')
          : user.slice(0, 2)
      ).toUpperCase()
    }
  }
  return {
    get filter() {
      return filter
    },
    set filter(value: string) {
      filter = value
    },
    matches(item: ConversationSummary, hasFiles?: number) {
      return (
        !filter || (filter === 'Attachments' ? Boolean(hasFiles ?? item.hasAttachment) : tags(item).includes(filter))
      )
    },
    setAccounts(items: GmailAccount[]) {
      accounts = items
      get('.inbox-chips').replaceChildren(accountButton(), ...items.map(accountButton))
      get('[data-accounts]').replaceChildren(...items.map(accountButton))
      get('.inbox-accounts').hidden = !items.length
      updateCounts()
    },
    count(id: string, unread: number) {
      counts.set(id, unread)
      updateCounts()
    },
    heading(mailbox: string, id?: string, searching = false) {
      lastScope = id ?? ''
      lastMailbox = mailbox
      get('[data-mailbox-title]').textContent = searching
        ? 'Search results'
        : filter || (mailbox === 'Inbox' && !id && accounts.length > 1 ? 'All Inboxes' : mailbox)
      rail
        .querySelectorAll<HTMLElement>('[data-organize]')
        .forEach((button) => button.classList.toggle('active', button.dataset.organize === filter))
      updateCounts()
    },
    paintTags,
    configureDraft,
    panels(folders: boolean) {
      root.classList.toggle('inbox-folded', !folders)
    },
    syncPrompt() {
      // A single-line field must never silently flatten a longer pending request.
      const multiline = /[\r\n]/.test(prompt.value)
      quick.readOnly = multiline
      quick.placeholder = multiline ? 'Continue your prompt in Codex…' : 'Ask Codex about this email…'
      const text = multiline ? '' : prompt.value
      if (quick.value !== text) quick.value = text
    },
    decorateRow(
      item: ConversationSummary,
      avatar: HTMLElement,
      account: HTMLElement,
      top: HTMLElement,
      time: HTMLElement,
    ) {
      styleAvatar(avatar, item.sender.address || item.sender.name)
      time.title = item.receivedFullLabel
      time.textContent = shortTime(item.receivedAt, item.receivedLabel)
      if (tags(item).includes('Starred'))
        top.append(
          Object.assign(document.createElement('span'), {
            className: 'inbox-star',
            textContent: '★',
            title: 'Starred',
          }),
        )
      top.append(time)
      const owner = accounts.find((a) => a.id === item.accountId)
      account.replaceChildren(
        dot(item.accountId),
        (owner ? accountName(owner) : item.accountLabel || '') +
          (item.messageCount > 1 ? ` · ${item.messageCount} messages` : ''),
      )
    },
    sender(message: MessageProjection, avatar: HTMLElement, identity: HTMLElement, time: HTMLElement, id?: string) {
      styleAvatar(avatar, message.sender.address || message.sender.name)
      time.title = message.receivedFullLabel
      time.textContent = shortTime(message.receivedAt, message.receivedLabel)
      const address = identity.querySelector('small:not(.dispatch-thread-snippet)')
      if (!address) return
      const owner = accounts.find((a) => a.id === id)
      if (owner) {
        const badge = document.createElement('span')
        badge.className = 'inbox-badge'
        badge.textContent = accountName(owner)
        badge.title = owner.email
        identity.append(badge)
      }
      const details = document.createElement('details')
      const summary = document.createElement('summary')
      const to = message.to?.map((t) => (t.address === owner?.email ? 'me' : t.name || t.address)).join(', ')
      summary.textContent = to ? 'To ' + to : 'Show details'
      details.append(summary, address)
      identity.append(details)
    },
    attachments(article: HTMLElement, files: HTMLElement, toggle: HTMLElement) {
      const cards = article.querySelector('.dispatch-thread-attachments')
      if (cards) cards.before(toggle, files)
      else article.append(toggle, files)
    },
    history(body: HTMLElement, open: boolean) {
      const earlier = Array.from(body.children).slice(1)
      if (earlier.length) {
        const history = document.createElement('details')
        history.className = 'inbox-earlier'
        history.open = open
        const summary = document.createElement('summary')
        summary.textContent = `${earlier.length} earlier message${earlier.length === 1 ? '' : 's'}`
        history.append(summary, ...earlier)
        body.append(history)
      }
      if (!earlier.length) return
      const reply = makeButton('Reply to thread', 'arrow-back-up', click('[data-reply]'))
      reply.append(' Reply')
      reply.className = 'inbox-bottom-reply'
      body.append(reply)
    },
  }
}
