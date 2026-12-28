// Board layout: four columns that each show a state Kata already records, so
// the board adds no workflow vocabulary of its own.
//
//   Open             open, nobody has claimed it
//   In progress      open and claimed (an owner whose claim has not expired)
//   Needs attention  open and waiting on a human: an agent's stuck or
//                    needs-human signal, a notify request, or needs-review
//   Closed           closed, each card saying why (done, won't do, ...)
//
// Blocked and parked work keeps its state and carries a marker instead, as
// `kata ready` filters it without changing who owns it. Moving a card performs
// the matching Kata action: claim, release, clear what asked for a human,
// reopen, or close through the completion form. Only the waiting party raises
// attention, so no move puts a card into Needs attention.

import { attentionReasons, needsReviewLabel, requestKeys, type AttentionViewer } from './attention'
import type { KataTaskSummary } from './types'
import { scheduledDate } from './view'

export interface BoardContext {
  now?: Date
  /** Whose attention the board reads; see AttentionViewer. */
  viewer?: AttentionViewer | undefined
}

import { defaultDoneLimit } from './doneLimits'

export { defaultDoneLimit, maxDoneLimit } from './doneLimits'

export type BoardColumnID = 'open' | 'in-progress' | 'attention' | 'done'

export const boardColumnOrder: readonly BoardColumnID[] = [
  'open',
  'in-progress',
  'attention',
  'done',
]

export const boardColumnTitles: Record<BoardColumnID, string> = {
  open: 'Open',
  'in-progress': 'In progress',
  attention: 'Needs attention',
  done: 'Closed',
}

export interface BoardColumn<T extends KataTaskSummary> {
  id: BoardColumnID
  title: string
  /** Cards in display order: each parent is followed by its children in this column. */
  issues: T[]
  /** Nesting depth of each card: 0 for top level, 1 for a child, and so on. */
  depths: Map<string, number>
  /** Issues that belong in the column, including any Closed hides past its limit. */
  total: number
  /** Cards shown after column-local folding, in display order. */
  visibleIssues: T[]
  /** Number of visible cards before the component pages the column. */
  visibleTotal: number
  /** Cards hidden beneath a folded ancestor in this column. */
  hiddenUIDs: Set<string>
  /** Parent UIDs currently displayed as folded slim rows in this column. */
  foldedUIDs: Set<string>
  /** Number of in-column descendants under each card in this column. */
  descendantCounts: Map<string, number>
}

export interface Board<T extends KataTaskSummary> {
  columns: BoardColumn<T>[]
}

/** Header action for folding or unfolding every expandable card on the board. */
export interface BoardTreeAction {
  /** True when every visible parent is expanded, so the action collapses them. */
  collapse: boolean
  /** Collapses all visible parents, or expands the stored collapsed set. */
  run: () => void
}

/** What a move does. An empty plan never happens: no change returns undefined. */
export interface BoardMovePlan {
  /** Close through the completion form, which asks for a reason and evidence. */
  close?: true
  reopen?: true
  /** Take the unowned issue as the viewer. */
  claim?: true
  /** Release the current owner. */
  release?: true
  /** Clear the signals that put the issue in Needs attention. */
  clearAttention?: {
    metadata: Record<string, string | null>
    removeLabels: string[]
  }
}

/** Why a card is not on the ready queue even though it is open. */
export interface CardMarkers {
  /** Open issues this one waits on, as short or qualified IDs. */
  waitingOn: string[]
  /** A future schedule or someday, both of which `kata next` skips. */
  parked?: { kind: 'scheduled'; date: string } | { kind: 'someday' }
}

export function columnFor(issue: KataTaskSummary, context: BoardContext = {}): BoardColumnID {
  if (issue.status === 'closed') return 'done'
  if (attentionReasons(issue, context.viewer).length > 0) return 'attention'
  return isClaimed(issue, context.now ?? new Date()) ? 'in-progress' : 'open'
}

export function buildBoard<T extends KataTaskSummary>(
  issues: readonly T[],
  options: BoardContext & {
    doneLimit?: number
    pending?: ReadonlyMap<string, BoardColumnID>
    /** Closed issues the server counted; Closed then shows every closed issue given. */
    doneTotal?: number | undefined
    /** Parent UIDs whose same-column descendants are folded. */
    collapsedParents?: ReadonlySet<string> | readonly string[] | undefined
    /** Parent UIDs temporarily unfolded, along with their in-column ancestors. */
    revealParents?: ReadonlySet<string> | readonly string[] | undefined
  } = {},
): Board<T> {
  const columns = boardColumnOrder.map<BoardColumn<T>>((id) => ({
    id,
    title: boardColumnTitles[id],
    issues: [],
    depths: new Map(),
    total: 0,
    visibleIssues: [],
    visibleTotal: 0,
    hiddenUIDs: new Set(),
    foldedUIDs: new Set(),
    descendantCounts: new Map(),
  }))
  const byID = new Map(columns.map((column) => [column.id, column]))
  for (const issue of issues) {
    const target = byID.get(options.pending?.get(issue.uid) ?? columnFor(issue, options))!
    target.issues.push(issue)
  }
  for (const column of columns) {
    column.issues.sort(column.id === 'done' ? byClosedDesc : byPriorityThenUpdated)
    column.total = column.issues.length
  }
  const parents = parentIssueUIDs(issues)
  const collapsed = uidSet(options.collapsedParents)
  const reveal = uidSet(options.revealParents)
  const done = byID.get('done')!
  const doneSorted = [...done.issues]
  if (options.doneTotal !== undefined) {
    done.total = Math.max(options.doneTotal, done.issues.length)
  }
  for (const column of columns) nestChildren(column)
  if (options.doneTotal === undefined) {
    const limit = options.doneLimit ?? defaultDoneLimit
    if (done.issues.length <= limit) {
      applyFold(done, parents, collapsed, reveal)
    } else {
      applyFold(done, parents, collapsed, reveal)
      const fullVisible = done.visibleIssues
      const fullVisibleTotal = fullVisible.length
      const fullDescendantCounts = done.descendantCounts
      const visibleUIDs = new Set(fullVisible.map((issue) => issue.uid))
      const selectedUIDs = new Set(
        doneSorted
          .filter((issue) => visibleUIDs.has(issue.uid))
          .slice(0, limit)
          .map((issue) => issue.uid),
      )
      // Page over visible rows so folded descendants never consume page slots,
      // while keeping their parent's full in-column hidden count.
      done.issues = doneSorted.filter((issue) => selectedUIDs.has(issue.uid))
      nestChildren(done)
      applyFold(done, parents, collapsed, reveal)
      for (const [uid, count] of fullDescendantCounts) {
        if (selectedUIDs.has(uid) || done.descendantCounts.has(uid)) {
          done.descendantCounts.set(uid, count)
        }
      }
      done.visibleTotal = fullVisibleTotal
    }
  } else {
    applyFold(done, parents, collapsed, reveal)
  }
  for (const column of columns) {
    if (column.id !== 'done') applyFold(column, parents, collapsed, reveal)
  }
  return { columns }
}

function uidSet(value: ReadonlySet<string> | readonly string[] | undefined): Set<string> {
  if (value === undefined) return new Set<string>()
  return new Set<string>(value)
}

/** Parent UIDs that have subtasks, from child counts or a child's parent reference. */
export function parentIssueUIDs(issues: readonly KataTaskSummary[]): Set<string> {
  const parents = new Set<string>()
  for (const issue of issues) {
    if ((issue.child_counts?.total ?? 0) > 0) parents.add(issue.uid)
    const parentUID = issue.parent?.uid
    if (parentUID !== undefined && parentUID !== issue.uid) parents.add(parentUID)
  }
  return parents
}

/** All ancestor UIDs of the target cards that are present in the given list. */
export function ancestorIssueUIDs(
  issues: readonly KataTaskSummary[],
  targetUIDs: Iterable<string>,
): Set<string> {
  const byUID = new Map(issues.map((issue) => [issue.uid, issue]))
  const ancestors = new Set<string>()
  for (const target of targetUIDs) {
    const seen = new Set<string>([target])
    let parentUID = byUID.get(target)?.parent?.uid
    while (parentUID !== undefined && !seen.has(parentUID)) {
      ancestors.add(parentUID)
      seen.add(parentUID)
      parentUID = byUID.get(parentUID)?.parent?.uid
    }
  }
  return ancestors
}

/** Folded parent UIDs that no longer refer to a present card with subtasks. */
export function staleCollapsedParents(
  issues: readonly KataTaskSummary[],
  collapsedParents: Iterable<string>,
): string[] {
  const present = new Set(issues.map((issue) => issue.uid))
  const parents = parentIssueUIDs(issues)
  const stale = new Set<string>()
  for (const uid of collapsedParents) {
    if (present.has(uid) && !parents.has(uid)) stale.add(uid)
  }
  return [...stale]
}

function applyFold<T extends KataTaskSummary>(
  column: BoardColumn<T>,
  parents: ReadonlySet<string>,
  collapsed: ReadonlySet<string>,
  reveal: ReadonlySet<string>,
): void {
  const inColumn = new Set(column.issues.map((issue) => issue.uid))
  const children = new Map<string, T[]>()
  const roots: T[] = []
  for (const issue of column.issues) {
    const parent = issue.parent?.uid
    if (parent !== undefined && parent !== issue.uid && inColumn.has(parent)) {
      const siblings = children.get(parent) ?? []
      siblings.push(issue)
      children.set(parent, siblings)
    } else {
      roots.push(issue)
    }
  }
  const folded = new Set<string>()
  for (const issue of column.issues) {
    if (parents.has(issue.uid) && collapsed.has(issue.uid) && !reveal.has(issue.uid)) {
      folded.add(issue.uid)
    }
  }
  const descendantCounts = new Map<string, number>()
  for (const issue of column.issues) {
    descendantCounts.set(issue.uid, 0)
    if (!children.has(issue.uid)) continue
    const seen = new Set<string>([issue.uid])
    let count = 0
    const countChildren = (uid: string): void => {
      for (const child of children.get(uid) ?? []) {
        if (seen.has(child.uid)) continue
        seen.add(child.uid)
        count += 1
        countChildren(child.uid)
      }
    }
    countChildren(issue.uid)
    descendantCounts.set(issue.uid, count)
  }
  const hidden = new Set<string>()
  const seen = new Set<string>()
  const visit = (issue: T, hiddenByAncestor: boolean): void => {
    if (seen.has(issue.uid)) return
    seen.add(issue.uid)
    if (hiddenByAncestor) hidden.add(issue.uid)
    const childHidden = hiddenByAncestor || folded.has(issue.uid)
    for (const child of children.get(issue.uid) ?? []) visit(child, childHidden)
  }
  for (const root of roots) visit(root, false)
  for (const issue of column.issues) visit(issue, false)
  column.foldedUIDs = folded
  column.hiddenUIDs = hidden
  column.descendantCounts = descendantCounts
  column.visibleIssues = column.issues.filter((issue) => !hidden.has(issue.uid))
  column.visibleTotal = column.visibleIssues.length
}

export function planBoardMove(
  issue: KataTaskSummary,
  target: BoardColumnID,
  context: BoardContext = {},
): BoardMovePlan | undefined {
  const from = columnFor(issue, context)
  if (from === target || target === 'attention') return undefined
  if (target === 'done') return { close: true }

  const plan: BoardMovePlan = {}
  if (from === 'done') {
    plan.reopen = true
    // Signals left from before the close would put the reopened card straight
    // back in Needs attention; work.* means nothing on a closed issue anyway.
    const reopened = { ...issue, status: 'open' as const }
    if (attentionReasons(reopened, context.viewer).length > 0) {
      plan.clearAttention = clearSignals(reopened, target, context.viewer)
    }
  }
  if (from === 'attention') plan.clearAttention = clearSignals(issue, target, context.viewer)
  const owned = isClaimed(issue, context.now ?? new Date())
  if (target === 'in-progress' && !owned) plan.claim = true
  else if (target === 'open' && issue.owner) plan.release = true
  return plan
}

/** Handling a task where it stands: clear what asked for a human, move nothing. */
export function planMarkHandled(issue: KataTaskSummary, context: BoardContext = {}): BoardMovePlan {
  const stays = isClaimed(issue, context.now ?? new Date()) ? 'in-progress' : 'open'
  return { clearAttention: clearSignals(issue, stays, context.viewer) }
}

/** The columns a card can move to, in board order. */
export function moveTargets(issue: KataTaskSummary, context: BoardContext = {}): BoardColumnID[] {
  return boardColumnOrder.filter((id) => planBoardMove(issue, id, context) !== undefined)
}

export function cardMarkers(issue: KataTaskSummary, today: string): CardMarkers {
  const markers: CardMarkers = {
    waitingOn: (issue.open_blocked_by ?? []).map((blocker) =>
      blocker.qualified_id.startsWith(`${issue.project_name}#`)
        ? blocker.short_id
        : blocker.qualified_id,
    ),
  }
  const scheduled = scheduledDate(issue)
  if (scheduled && scheduled > today) markers.parked = { kind: 'scheduled', date: scheduled }
  else if (issue.metadata.someday === true) markers.parked = { kind: 'someday' }
  return markers
}

/** Who "Ask…" addresses: the owner, else the author, as kata's own reminders do. */
export function askRecipient(issue: KataTaskSummary): string {
  return issue.owner || issue.author
}

/** True when an issue has subtasks, which the board shows as an epic. */
export function isEpic(issue: KataTaskSummary): boolean {
  return (issue.child_counts?.total ?? 0) > 0
}

function isClaimed(issue: KataTaskSummary, now: Date): boolean {
  if (!issue.owner) return false
  const expires = issue.assignment_expires_on
  return expires === undefined || Date.parse(expires) > now.getTime()
}

function clearSignals(
  issue: KataTaskSummary,
  target: BoardColumnID,
  viewer: AttentionViewer | undefined,
): NonNullable<BoardMovePlan['clearAttention']> {
  const metadata: Record<string, string | null> = {}
  const attention = issue.metadata['work.attention']
  if (attention === 'stuck' || attention === 'needs-human') {
    // In progress means actively working, which the convention spells "ok".
    metadata['work.attention'] = target === 'in-progress' ? 'ok' : null
    metadata['work.attention_msg'] = null
  }
  // Like `kata notify --clear`: only the requests this viewer is handling.
  for (const key of requestKeys(issue, viewer)) metadata[key] = null
  return {
    metadata,
    removeLabels: (issue.labels ?? []).filter((label) => label === needsReviewLabel),
  }
}

// Reorders an already sorted column so each card's children in the same
// column follow it directly, keeping the sort order among siblings.
function nestChildren<T extends KataTaskSummary>(column: BoardColumn<T>): void {
  const inColumn = new Set(column.issues.map((issue) => issue.uid))
  const children = new Map<string, T[]>()
  const roots: T[] = []
  for (const issue of column.issues) {
    const parent = issue.parent?.uid
    if (parent !== undefined && parent !== issue.uid && inColumn.has(parent)) {
      const siblings = children.get(parent) ?? []
      siblings.push(issue)
      children.set(parent, siblings)
    } else {
      roots.push(issue)
    }
  }
  const ordered: T[] = []
  const depths = new Map<string, number>()
  const visit = (issue: T, depth: number): void => {
    if (depths.has(issue.uid)) return
    depths.set(issue.uid, depth)
    ordered.push(issue)
    for (const child of children.get(issue.uid) ?? []) visit(child, depth + 1)
  }
  for (const root of roots) visit(root, 0)
  // A parent cycle has no root; keep those cards rather than dropping them.
  for (const issue of column.issues) visit(issue, 0)
  column.issues = ordered
  column.depths = depths
}

// Priority first; among equal priorities the most-discussed ("hot") card
// leads, then the most recently updated.
function byPriorityThenUpdated(a: KataTaskSummary, b: KataTaskSummary): number {
  const pa = a.priority ?? Number.POSITIVE_INFINITY
  const pb = b.priority ?? Number.POSITIVE_INFINITY
  if (pa !== pb) return pa - pb
  const comments = (b.comment_count ?? 0) - (a.comment_count ?? 0)
  if (comments !== 0) return comments
  return newerFirst(a.updated_at, b.updated_at)
}

export function byClosedDesc(a: KataTaskSummary, b: KataTaskSummary): number {
  return newerFirst(a.closed_at ?? a.updated_at, b.closed_at ?? b.updated_at)
}

// Timestamps compare by value: the daemon drops trailing zeros from
// fractional seconds, so their text sorts out of order. An unreadable time
// sorts last.
function newerFirst(a: string, b: string): number {
  const at = Date.parse(a)
  const bt = Date.parse(b)
  if (Number.isNaN(at) || Number.isNaN(bt))
    return Number(Number.isNaN(at)) - Number(Number.isNaN(bt))
  return bt - at
}
