import { useEffect, useRef, useState } from 'react'
import { CircleCut } from '@untitledui/icons'

import ChangeProfileMobile from '@/components/Template/ChangeProfileMobile'
import ChangeProfilePopup from '@/components/Template/ChangeProfilePopup'
import Header, { MobileSearchBar } from '@/components/Template/Header'
import Sidebar from '@/components/Template/Sidebar'
import { useBreakpoint } from '@/hooks/use-breakpoint'
import { getStoredUser } from '@/services/api'
import {
  getPrimaryNavigationItemsForUser,
  getSecondaryNavigationItemsForUser,
} from '@/services/accessControl'
import { subscribeProjectLaunchScreen } from '@/services/projectLaunchOverlay'

// Module-level flag: false until the first AppLayout mounts, reset on full page reload.
let hasLayoutMounted = false

const defaultUser = {
  name: 'Al fatih',
  role: 'Frontend Developer',
}

function normalizeUser(user) {
  const normalizedName =
    user?.name ||
    user?.full_name ||
    user?.fullName ||
    user?.username ||
    defaultUser.name

  const normalizedRole =
    user?.role ||
    user?.job_position ||
    user?.jobPosition ||
    user?.position ||
    user?.department ||
    defaultUser.role

  return {
    ...defaultUser,
    ...user,
    name: normalizedName,
    role: normalizedRole,
  }
}

function toTitleCase(value) {
  return String(value ?? '')
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function findNavigationLabel(items, path) {
  for (const item of items) {
    if (item.href === path) {
      return item.label
    }

    if (item.children?.length) {
      const childLabel = findNavigationLabel(item.children, path)

      if (childLabel) {
        return childLabel
      }
    }
  }

  return ''
}

function getActivePageLabel(items, path) {
  const matchedLabel = findNavigationLabel(items, path)

  if (matchedLabel) {
    return matchedLabel
  }

  const normalizedPath = String(path ?? '').trim().replace(/^\/+/, '')

  if (!normalizedPath) {
    return 'Dashboard'
  }

  return toTitleCase(normalizedPath)
}

function AppLayout({
  children,
  className = '',
  headerProps = {},
  user,
}) {
  const isDesktop = useBreakpoint('lg')
  const [, setProfileVersion] = useState(0)
  // Closed only on the very first page load; later page changes (which remount
  // AppLayout) start with the sidebar open on desktop.
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => hasLayoutMounted && isDesktop)
  const previousIsDesktopRef = useRef(isDesktop)
  const [isChangeProfileOpen, setIsChangeProfileOpen] = useState(false)
  const [launchingProjectName, setLaunchingProjectName] = useState('')
  const resolvedUser = normalizeUser({
    ...(getStoredUser() || {}),
    ...(user || {}),
  })
  const primaryNavigationItems = getPrimaryNavigationItemsForUser(resolvedUser)
  const secondaryNavigationItems = getSecondaryNavigationItemsForUser(resolvedUser)
  const activePath = headerProps.activePath ?? '/dashboard'
  const activePageLabel = getActivePageLabel(
    [...primaryNavigationItems, ...secondaryNavigationItems],
    activePath,
  )

  useEffect(() => {
    hasLayoutMounted = true
  }, [])

  useEffect(() => {
    // Close the sidebar only when the viewport actually switches between desktop and mobile.
    if (previousIsDesktopRef.current === isDesktop) {
      return
    }

    previousIsDesktopRef.current = isDesktop
    setIsSidebarOpen(false)
  }, [isDesktop])

  useEffect(() => {
    return subscribeProjectLaunchScreen(({ isOpen, projectName }) => {
      setLaunchingProjectName(isOpen ? projectName : '')
    })
  }, [])

  const appShellClassName = [
    'dashboard-shell',
    isSidebarOpen ? 'dashboard-shell--sidebar-open' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  const handleSidebarAction = (action) => {
    if (action === 'change-profile') {
      setIsChangeProfileOpen(true)
    }
  }

  const closeSidebar = () => setIsSidebarOpen(false)

  return (
    <div className={appShellClassName}>
      <Sidebar
        isOpen={isSidebarOpen}
        isMobile={!isDesktop}
        activePath={activePath}
        userName={resolvedUser.name}
        userRole={resolvedUser.role}
        primaryItems={primaryNavigationItems}
        secondaryItems={secondaryNavigationItems}
        onAction={handleSidebarAction}
        onClose={closeSidebar}
        onOpen={() => setIsSidebarOpen(true)}
      />

      <div className="dashboard-stage">
        <Header
          title={headerProps.title}
          hideBreadcrumb={headerProps.hideBreadcrumb}
          directoryProps={{ currentLabel: activePageLabel }}
          searchProps={headerProps.searchProps}
          isSidebarOpen={isSidebarOpen}
          onMenuToggle={() => setIsSidebarOpen((current) => !current)}
        />

        <MobileSearchBar searchProps={headerProps.searchProps} />

        <main
          className="dashboard-main"
          style={{ position: 'relative', overflowX: 'hidden' }}
        >
          <div style={{ position: 'relative' }}>{children}</div>
        </main>
      </div>

      {!isDesktop && isSidebarOpen ? (
        <div className="sidebar-overlay" aria-hidden="true" onClick={closeSidebar} />
      ) : null}

      {launchingProjectName ? (
        <div className="dashboard-popup-overlay dashboard-launch-overlay" role="presentation">
          <div
            className="dashboard-popup dashboard-launch-popup"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dashboard-launch-popup-title"
          >
            <div className="dashboard-popup__header">
              <div>
                <p className="dashboard-popup__eyebrow">Dashboard</p>
                <h2 className="dashboard-popup__title" id="dashboard-launch-popup-title">
                  Opening Project
                </h2>
              </div>
            </div>

            <div className="dashboard-popup__body dashboard-launch-popup__body">
              <CircleCut
                size={28}
                className="dashboard-popup__spinner dashboard-launch-popup__spinner"
              />
              <p className="dashboard-launch-popup__title">Opening project...</p>
              <p className="dashboard-launch-popup__detail">
                Sedang membuka {launchingProjectName}. Mohon tunggu sebentar.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {isDesktop ? (
        <ChangeProfilePopup
          isOpen={isChangeProfileOpen}
          user={resolvedUser}
          onClose={() => setIsChangeProfileOpen(false)}
          onUpdated={() => setProfileVersion((currentVersion) => currentVersion + 1)}
        />
      ) : (
        <ChangeProfileMobile
          isOpen={isChangeProfileOpen}
          user={resolvedUser}
          onClose={() => setIsChangeProfileOpen(false)}
          onUpdated={() => setProfileVersion((currentVersion) => currentVersion + 1)}
        />
      )}
    </div>
  )
}

export default AppLayout
