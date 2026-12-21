import { ChevronRight, User01, XClose } from '@untitledui/icons'
import { useEffect, useState } from 'react'
import { FocusScope } from 'react-aria'

import {
  defaultNavigationPath,
  implementedNavigationPaths,
  primaryNavigationItems,
  secondaryNavigationItems,
} from '@/constants/navigation'
import { submitLogout } from '@/services/logoutService'

function getItemKey(item) {
  return item.id ?? item.href ?? item.label
}

function getGroupKey(item) {
  return `group:${getItemKey(item)}`
}

function isItemActive(item, currentPath) {
  if (item.href === currentPath) {
    return true
  }

  return item.children?.some((child) => isItemActive(child, currentPath)) ?? false
}

function getInitiallyExpandedGroups(items, currentPath) {
  return items.reduce((expandedGroups, item) => {
    if (item.children?.length && isItemActive(item, currentPath)) {
      expandedGroups[getGroupKey(item)] = true
    }

    return expandedGroups
  }, {})
}

function SidebarNavItem({
  item,
  selectedPath,
  collapsed = false,
  onSelect,
  expandedGroups,
  onToggleGroup,
  depth = 0,
}) {
  const Icon = item.icon
  const hasChildren = item.children?.length > 0
  const active = isItemActive(item, selectedPath)
  const expanded = hasChildren && !collapsed ? expandedGroups[getGroupKey(item)] ?? false : false
  const isButton = hasChildren || !item.href
  const submenuId = hasChildren && !collapsed ? `${getGroupKey(item)}-submenu` : undefined
  const collapsedLabelProps = collapsed ? { title: item.label, 'aria-label': item.label } : {}
  const className = [
    'nav-item',
    active ? 'active' : '',
    expanded ? 'nav-item--expanded' : '',
    depth > 0 ? 'nav-item--child' : '',
    item.variant === 'danger' ? 'logout-item' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const content = (
    <>
      {Icon ? (
        <Icon className="nav-icon" size={20} aria-hidden="true" />
      ) : (
        <span className="nav-item__bullet" aria-hidden="true" />
      )}
      <span className="nav-text">{item.label}</span>
      {hasChildren ? (
        <ChevronRight className="nav-item__chevron" size={16} aria-hidden="true" />
      ) : null}
    </>
  )

  const handleClick = (event) => {
    if (hasChildren) {
      event.preventDefault()
      onToggleGroup?.(item)
      return
    }

    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return
    }

    event.preventDefault()
    onSelect?.(item)
  }

  return (
    <>
      {isButton ? (
        <button
          type="button"
          className={className}
          {...collapsedLabelProps}
          aria-controls={submenuId}
          aria-current={active && !hasChildren ? 'page' : undefined}
          aria-expanded={hasChildren ? expanded : undefined}
          onClick={handleClick}
        >
          {content}
        </button>
      ) : (
        <a
          href={item.href}
          className={className}
          {...collapsedLabelProps}
          aria-current={active ? 'page' : undefined}
          onClick={handleClick}
        >
          {content}
        </a>
      )}

      {hasChildren && !collapsed ? (
        <div id={submenuId} className="nav-submenu" hidden={!expanded}>
          {item.children.map((child) => (
            <SidebarNavItem
              key={getItemKey(child)}
              item={child}
              selectedPath={selectedPath}
              collapsed={collapsed}
              onSelect={onSelect}
              expandedGroups={expandedGroups}
              onToggleGroup={onToggleGroup}
              depth={depth + 1}
            />
          ))}
        </div>
      ) : null}
    </>
  )
}

function Sidebar({
  isOpen = false,
  isMobile = false,
  activePath = '/dashboard',
  userName = 'Al fatih',
  userRole = 'Frontend Developer',
  primaryItems = primaryNavigationItems,
  secondaryItems = secondaryNavigationItems,
  onAction,
  onClose,
  onOpen,
}) {
  const [selectedPath, setSelectedPath] = useState(activePath)
  const [expandedGroups, setExpandedGroups] = useState(() =>
    getInitiallyExpandedGroups([...primaryItems, ...secondaryItems], activePath)
  )
  // Desktop: closing collapses the sidebar into an icon rail. Mobile: closing hides it.
  const collapsed = !isOpen && !isMobile

  useEffect(() => {
    setSelectedPath(activePath)
  }, [activePath])

  useEffect(() => {
    const activeGroups = getInitiallyExpandedGroups([...primaryItems, ...secondaryItems], activePath)

    if (Object.keys(activeGroups).length === 0) {
      return
    }

    setExpandedGroups((currentGroups) => ({
      ...currentGroups,
      ...activeGroups,
    }))
  }, [activePath, primaryItems, secondaryItems])

  const handleSelect = async (item) => {
    if (item.href === '/logout') {
      if (isMobile) {
        onClose?.()
      }

      await submitLogout()
      return
    }

    if (item.action) {
      onAction?.(item.action, item)

      if (isMobile) {
        onClose?.()
      }

      return
    }

    if (!item.href) {
      return
    }

    if (item.href && implementedNavigationPaths.includes(item.href)) {
      const nextPath = item.href || defaultNavigationPath

      setSelectedPath(nextPath)

      if (window.location.pathname !== nextPath) {
        window.history.pushState({}, '', nextPath)
        window.dispatchEvent(new PopStateEvent('popstate'))
      }
    }

    if (isMobile) {
      onClose?.()
    }
  }

  const handleToggleGroup = (item) => {
    const groupKey = getGroupKey(item)

    if (collapsed) {
      setExpandedGroups((currentGroups) => ({
        ...currentGroups,
        [groupKey]: true,
      }))
      onOpen?.()
      return
    }

    setExpandedGroups((currentGroups) => ({
      ...currentGroups,
      [groupKey]: !(currentGroups[groupKey] ?? false),
    }))
  }

  if (!isOpen && isMobile) {
    return <aside id="sidebar" hidden />
  }

  return (
    <aside
      id="sidebar"
      className={collapsed ? 'sidebar sidebar--collapsed' : 'sidebar'}
      role={isMobile ? 'dialog' : undefined}
      aria-label="Sidebar"
      aria-modal={isMobile ? true : undefined}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !collapsed) {
          event.stopPropagation()
          onClose?.()
        }
      }}
    >
      <FocusScope autoFocus={isMobile} restoreFocus={isMobile} contain={isMobile}>
        <div className="sidebar-profile">
          <span
            className="profile-avatar__badge"
            title={collapsed ? userName : undefined}
            aria-hidden="true"
          >
            <User01 size={20} aria-hidden="true" />
          </span>
          <div className="profile-info">
            <p className="profile-name">{userName}</p>
            <p className="profile-role">{userRole}</p>
          </div>
          <button type="button" className="sidebar-close" aria-label="Close sidebar" onClick={onClose}>
            <XClose size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="sidebar-navigation">
          <nav className="sidebar-nav" aria-label="Main navigation">
            {primaryItems.map((item) => (
              <SidebarNavItem
                key={getItemKey(item)}
                item={item}
                selectedPath={selectedPath}
                collapsed={collapsed}
                onSelect={handleSelect}
                expandedGroups={expandedGroups}
                onToggleGroup={handleToggleGroup}
              />
            ))}
          </nav>

          <div className="sidebar-bottom">
            {secondaryItems.map((item) => (
              <SidebarNavItem
                key={getItemKey(item)}
                item={item}
                selectedPath={selectedPath}
                collapsed={collapsed}
                onSelect={handleSelect}
                expandedGroups={expandedGroups}
                onToggleGroup={handleToggleGroup}
              />
            ))}
          </div>
        </div>
      </FocusScope>
    </aside>
  )
}

export default Sidebar
