import { useKittyTheme } from "../kitty-theme"
import { sessionGroup } from "@alwith/module-chat/client"
import { ModelIcon } from "@alwith/module-chat/desktop"
import { Pane } from "@alwith/module-chat/plugins"
import { Popover } from "@base-ui/react/popover"
import { ScrollArea } from "@base-ui/react/scroll-area"
import { Input } from "@nyssance/shadcn/vega/components/ui/input"
import { AddToCollectionAction, CollectionPanel, CreateCollectionMenu, useDispatchCollection, useReportCollection } from "@alwith/module-chat/collections"
import {
  AccountLanguageMenu,
  AccountMenu,
  AccountMenuGroup,
  AccountMenuItem,
  ActivityList,
  HoverInfoAction,
  MENU_HIGHLIGHT,
  NavigationHeader,
  NavigationItemButton,
  NavigationLeading,
  NavigationMenuIconButton,
  NavigationStack,
  NavigationTabs,
  SessionList,
  SessionListFilter,
  SessionRow,
  type SessionSummary,
  useActivityNotification,
  useNavigationView,
  useSessionListExpansion,
  useSessionListHost,
  useSidebarOverlay
} from "@alwith/module-chat/session-list"
import { DesktopNavigationFooter } from "@alwith/module-desktop-shell/react"
import { ActivityIcon, BriefcaseIcon, CandyCane, Gift, Heart, Snowflake, Sparkle, Star, TreePine, ChevronsLeftIcon, ChevronsRightIcon, Clock3Icon, FolderIcon, FolderMinusIcon, PlusIcon, SearchIcon, SettingsIcon, StarIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"

import app from "../../alwith.app.json"
import { logoutPlatform, usePlatformAuth } from "../auth/store"
import { useClient } from "../client"
import { changeLanguage, LANGUAGES } from "../i18n"
import type { ThemeId } from "../seasonal-theme"
import type { LeadingPage } from "./leading"
import { quotaHighlights, resetCountdown, type WeeklyQuota } from "./weekly-quota"

const motifs = {
  classic: [Heart, Sparkle, Heart],
  green: [Snowflake, TreePine, Snowflake],
  pink: [Sparkle, CandyCane, Heart],
  red: [Star, Gift, Sparkle]
}

function SidebarPattern({ theme }: { theme: ThemeId }) {
  const [Left, Center, Right] = motifs[theme]
  return (
    <svg aria-hidden="true" className="sidebar-pattern" viewBox="0 0 240 128" fill="currentColor">
      <path opacity=".36" d="M0 99Q42 78 109 104T240 87V128H0Z" />
      <path opacity=".45" d="M0 110Q46 129 132 100T240 108V128H0Z" />
      <Left x={24} y={61} size={24} strokeWidth={1.5} transform="rotate(-14 36 73)" />
      <Center x={160} y={46} size={49} strokeWidth={1.4} />
      <Right x={206} y={28} size={16} strokeWidth={1.6} transform="rotate(15 214 36)" />
      <Sparkle x={77} y={31} size={11} />
      <Sparkle x={127} y={72} size={15} />
      <circle cx="62" cy="91" r="2" /><circle cx="146" cy="28" r="2" />
      <circle cx="101" cy="58" r="1.5" /><circle cx="225" cy="71" r="2" />
    </svg>
  )
}

function QuotaSummary({ quota }: { quota: WeeklyQuota }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  useSidebarOverlay(open)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (quota.resetsAt === null && quota.creditExpiresAt === null) return
    const tick = () => setNow(Date.now())
    tick()
    const timer = window.setInterval(tick, 60_000)
    document.addEventListener("visibilitychange", tick)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", tick)
    }
  }, [quota.resetsAt, quota.creditExpiresAt])
  const { low, expiring } = quotaHighlights(quota, now)
  const countdown = resetCountdown(quota.resetsAt, now)
  const format = (ms: number) => {
    const date = new Date(ms)
    const pad = (n: number) => String(n).padStart(2, "0")
    return `${date.getMonth() + 1}/${date.getDate()} ${pad(date.getHours())}:${pad(date.getMinutes())}`
  }
  const remaining = quota.remaining === null ? "—" : `${quota.remaining}%`
  const reset = quota.resetsAt === null ? "—" : format(quota.resetsAt)
  const label = t("quota.details", { remaining, reset })
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className="quota-ring" aria-label={label} openOnHover delay={150} closeDelay={100}>
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="11" fill="none" stroke="currentColor" strokeWidth="1.8"
            data-low={low} opacity={quota.remaining === 0 ? .6 : .18} />
          {!!quota.remaining && (
            <circle cx="12" cy="12" r="11" fill="none" stroke="currentColor" strokeWidth="1.8"
              data-low={low} pathLength="100" strokeDasharray={`${quota.remaining} 100`}
              strokeLinecap="round" transform="rotate(-90 12 12)" />
          )}
          <rect x="8.25" y="8.25" width="7.5" height="7.5" rx="1.4" transform="rotate(45 12 12)"
            data-expiring={expiring} fill="currentColor" opacity={expiring ? 1 : .35} />
        </svg>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="top" align="end" sideOffset={6} className="z-50">
          <Popover.Popup initialFocus={false} className="rounded-lg border bg-popover p-3 text-popover-foreground shadow-md" aria-label={label}>
            <div className="codex-quota">
              <span><ModelIcon provider="chatgpt" />{low ? <strong>{remaining}</strong> : remaining}</span>
              <span><Clock3Icon aria-hidden />{countdown ? t(countdown.key, countdown) : "—"}</span>
            </div>
            <div className="mt-1 text-[11px] text-muted-foreground">{t("quota.resetTime", { reset })}</div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

/** U's hover-card actions on a session row: 收藏, and inside a group, remove from it. */
function SessionRowActions({ sessionRow, collectionId }: { sessionRow: SessionSummary; collectionId?: string }) {
  const chat = useSessionListHost().t
  const dispatch = useDispatchCollection()
  const report = useReportCollection()
  return (
    <>
      <AddToCollectionAction sessionId={sessionRow.sessionId} allowRemove={collectionId === undefined} />
      {collectionId !== undefined && (
        <HoverInfoAction
          icon={<FolderMinusIcon />}
          label={chat("collection.removeFromGroup")}
          onClick={() => report(dispatch({ type: "remove", collectionId, sessionId: sessionRow.sessionId }))}
        />
      )}
    </>
  )
}

/** The persistent Atlas navigation column: U's header, Collections, Chats and Activity panels and account menu, from module-chat. */
export function Navigation({ quota, selectedId, screen, leadingPage, onOpenPlugins, onSwitchScreen, onNew, onNewInCollection, onSelect, onSettings }: {
  quota: WeeklyQuota | null
  leadingPage: LeadingPage
  onOpenPlugins: () => void
  selectedId: string | null
  screen: "main" | "leading"
  onSwitchScreen: () => void
  onNew: () => void
  onNewInCollection: (collectionId: string) => void
  onSelect: (row: SessionSummary) => void
  onSettings: () => void
}) {
  const { t, i18n } = useTranslation()
  const { icon: appIcon, mode, id } = useKittyTheme()
  const user = usePlatformAuth((state) => state.user)
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null)
  const expansion = useSessionListExpansion()
  // Chats or Activity, kept per client while the app runs; Activity's dot follows the Runtime's run states.
  const chat = useSessionListHost().t
  const SwitchIcon = screen === "main" ? ChevronsLeftIcon : ChevronsRightIcon
  const switchLabel = chat(screen === "main" ? "sessionList.openLeading" : "sessionList.backToMain")
  const [view, setView] = useNavigationView()
  const [activityQuery, setActivityQuery] = useState<string | null>(null)
  const activityNotification = useActivityNotification(view)
  const tabs = [
    { key: "collections", title: chat("collection.title"), icon: <StarIcon /> },
    { key: "sessions", title: chat("sessionList.chats"), icon: <FolderIcon /> },
    { key: "activity", title: chat("sessionList.activity"), icon: <ActivityIcon /> }
  ]
  // Groups start closed; open the one holding the shown session once.
  const group = useClient((state) => {
    const row = state.sessionList.find((item) => item.sessionId === selectedId)
    return row && state.projectContext ? sessionGroup(state.projectContext, row).id : null
  })
  const { setOpen } = expansion
  const opened = useRef<string | null>(null)
  useEffect(() => {
    // Only when the shown session moves to another group; a reset (double-clicking Chats) stays closed.
    if (group === null || opened.current === group) return
    opened.current = group
    setOpen(group, true)
  }, [group, setOpen])

  return (
    <>
      <div className="desktop-shell-navigation-header">
        <NavigationHeader
          title={<span className="ps-2">{app.productName}</span>}
          actions={[{ key: "new", icon: <PlusIcon />, label: t("newChat"), shortcut: "CmdOrCtrl+N", onClick: onNew }]}
        >
          <NavigationItemButton active={screen === "leading" && (leadingPage === "plugins" || leadingPage === "extensions")} className={MENU_HIGHLIGHT} onClick={onOpenPlugins}>
            <NavigationLeading><BriefcaseIcon /></NavigationLeading>
            <span>{chat("plugins.catalog.customize")}</span>
          </NavigationItemButton>
        </NavigationHeader>
      </div>
      <NavigationTabs
        tabs={tabs}
        view={view}
        onViewChange={setView}
        onReset={(key) => key === "sessions" && expansion.reset?.()}
        trailing={
          view === "sessions" ? (
            <SessionListFilter onCollapseAll={() => expansion.reset?.()} />
          ) : view === "collections" ? (
            <CreateCollectionMenu />
          ) : view === "activity" ? (
            <NavigationMenuIconButton
              aria-label={t("searchActivity")}
              title={t("searchActivity")}
              aria-expanded={activityQuery !== null}
              onClick={() => setActivityQuery(query => query === null ? "" : null)}
            >
              <SearchIcon />
            </NavigationMenuIconButton>
          ) : null
        }
        notifications={activityNotification ? new Set(["activity"]) : undefined}
      />
      {view === "activity" && activityQuery !== null && (
        <div className="shrink-0 px-2 pb-2">
          <Input
            autoFocus
            aria-label={t("searchActivity")}
            placeholder={t("searchActivity")}
            value={activityQuery}
            onChange={event => setActivityQuery(event.target.value)}
            onKeyDown={event => {
              if (event.key === "Escape" && !event.nativeEvent.isComposing) setActivityQuery(null)
            }}
            className="h-8"
          />
        </div>
      )}
      {mode === "advanced" && <SidebarPattern theme={id} />}
      <Pane className="session-list-scroll" viewportRef={setViewport} viewportClassName="desktop-shell-navigation-list px-0">
        <ScrollArea.Content render={<NavigationStack />} style={{ minWidth: 0 }}>
          {view === "collections" ? (
            <CollectionPanel
              renderRow={(sessionRow, onHoverCardOpenChange, collectionId) => (
                <SessionRow
                  key={sessionRow.sessionId}
                  sessionRow={sessionRow}
                  active={sessionRow.sessionId === selectedId}
                  onSelect={onSelect}
                  onHoverCardOpenChange={onHoverCardOpenChange}
                  actions={<SessionRowActions sessionRow={sessionRow} collectionId={collectionId} />}
                />
              )}
              onSelect={onSelect}
              onNewChat={onNewInCollection}
            />
          ) : view === "activity" ? (
            <ActivityList query={activityQuery ?? ""} selectedId={selectedId} onSelect={onSelect} rowActions={(row) => <SessionRowActions sessionRow={row} />} />
          ) : (
            <SessionList selectedId={selectedId} onSelect={onSelect} viewport={viewport} expansion={expansion} rowActions={(row) => <SessionRowActions sessionRow={row} />} />
          )}
        </ScrollArea.Content>
      </Pane>
      <DesktopNavigationFooter>
        <NavigationItemButton
          className={`${MENU_HIGHLIGHT} ${screen === "main" ? "justify-start" : "justify-end"}`}
          aria-label={switchLabel}
          title={switchLabel}
          onClick={onSwitchScreen}
        >
          <NavigationLeading><SwitchIcon strokeWidth={1.5} style={{ width: 22, height: 22 }} /></NavigationLeading>
        </NavigationItemButton>
        <div data-sidebar-footer-row className="flex h-[var(--navigation-row-height)] items-center gap-1">
          <div className="min-w-0 flex-1">
            {user && (
              <AccountMenu
                // Without a platform avatar the account shows this app's icon.
                user={{ name: user.nickname || user.login_email, email: user.login_email, avatar: user.avatar || appIcon }}
                onSignOut={logoutPlatform}
              >
                <AccountMenuGroup>
                  <AccountMenuItem onClick={onSettings}>
                    <SettingsIcon />
                    {t("settings")}
                  </AccountMenuItem>
                  <AccountLanguageMenu languages={LANGUAGES} value={i18n.language} onChange={changeLanguage} />
                </AccountMenuGroup>
              </AccountMenu>
            )}
          </div>
          {quota && <QuotaSummary quota={quota} />}
        </div>
      </DesktopNavigationFooter>
    </>
  )
}
