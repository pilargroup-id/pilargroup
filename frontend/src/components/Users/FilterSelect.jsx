import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown } from '@untitledui/icons'
import '@/assets/styles/user-form.css'

/** Dropdown filter satu pilihan. Nilai kosong berarti "semua". */
function FilterSelect({ label, options, value, onChange, searchable = false }) {
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const rootRef = useRef(null)
  const inputRef = useRef(null)
  const listRef = useRef(null)
  const id = useId()
  const inputId = `${id}-input`
  const listId = `${id}-list`

  const allLabel = `All ${label}`
  const normalizedQuery = query.trim().toLowerCase()
  const allOptions = [
    { value: '', label: allLabel },
    ...options.map((option) => ({ value: option, label: option })),
  ]
  const visibleOptions = normalizedQuery
    ? allOptions.filter(
        (option) => option.value && option.label.toLowerCase().includes(normalizedQuery),
      )
    : allOptions

  const open = () => {
    setQuery('')
    setActiveIndex(Math.max(0, allOptions.findIndex((option) => option.value === value)))
    setIsOpen(true)
  }

  const close = () => {
    setIsOpen(false)
    setQuery('')
  }

  const select = (option) => {
    onChange(option.value)
    close()
  }

  useEffect(() => {
    if (!isOpen) {
      return undefined
    }

    const handlePointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) {
        close()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)

    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [isOpen])

  useEffect(() => {
    if (isOpen) {
      listRef.current?.children[activeIndex]?.scrollIntoView({ block: 'nearest' })
    }
  }, [activeIndex, isOpen])

  const handleKeyDown = (event) => {
    if (event.key === 'Tab') {
      close()
      return
    }

    if (event.key === 'Escape') {
      close()
      return
    }

    if (!isOpen) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault()
        open()
      }
      return
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActiveIndex((current) =>
        Math.max(0, Math.min(visibleOptions.length - 1, current + step)),
      )
    } else if (event.key === 'Enter' || (event.key === ' ' && !searchable)) {
      event.preventDefault()

      if (visibleOptions[activeIndex]) {
        select(visibleOptions[activeIndex])
      }
    }
  }

  return (
    <div className="users-table-filter__field">
      <label className="users-table-filter__label" htmlFor={inputId}>
        {label}
      </label>

      <div className="users-table-filter__select" ref={rootRef}>
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          className="users-table-filter__input"
          autoComplete="off"
          readOnly={!searchable}
          aria-expanded={isOpen}
          aria-controls={listId}
          aria-autocomplete={searchable ? 'list' : 'none'}
          aria-activedescendant={
            isOpen && visibleOptions[activeIndex] ? `${listId}-${activeIndex}` : undefined
          }
          placeholder={isOpen && searchable ? `Search ${label.toLowerCase()}...` : allLabel}
          title={value || undefined}
          value={isOpen && searchable ? query : value}
          onClick={() => {
            if (!isOpen) {
              open()
            } else if (!searchable) {
              close()
            }
          }}
          onChange={(event) => {
            // Mengetik saat tertutup: mulai pencarian baru, abaikan teks pilihan lama.
            const nextValue = event.target.value
            setQuery(isOpen ? nextValue : nextValue.replace(value, ''))
            setActiveIndex(0)
            setIsOpen(true)
          }}
          onKeyDown={handleKeyDown}
        />
        <button
          type="button"
          className="users-table-filter__toggle"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => {
            if (isOpen) {
              close()
            } else {
              inputRef.current?.focus()
              open()
            }
          }}
        >
          <ChevronDown size={18} />
        </button>

        {isOpen ? (
          <div className="user-form__menu users-table-filter__menu">
            {visibleOptions.length === 0 ? (
              <p className="user-form__empty">No results found</p>
            ) : (
              <ul id={listId} ref={listRef} role="listbox" aria-label={label}>
                {visibleOptions.map((option, index) => (
                  <li
                    key={option.value}
                    id={`${listId}-${index}`}
                    role="option"
                    aria-selected={option.value === value}
                    className={index === activeIndex ? 'is-active' : undefined}
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => select(option)}
                  >
                    <span>{option.label}</span>
                    {option.value === value ? <Check size={18} aria-hidden="true" /> : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export default FilterSelect
