import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, XClose } from '@untitledui/icons'

/**
 * Input pilihan ganda dengan pencarian.
 * options: [{ value, label, hint? }]
 * selected: [{ value, label }]
 */
function MultiSelectField({
  label,
  options,
  selected,
  onToggle,
  placeholder,
  emptyText,
  disabled = false,
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const rootRef = useRef(null)
  const inputRef = useRef(null)
  const listRef = useRef(null)
  const menuRef = useRef(null)
  const id = useId()
  const inputId = `${id}-input`
  const listId = `${id}-list`

  const selectedValues = new Set(selected.map((item) => item.value))
  const normalizedQuery = query.trim().toLowerCase()
  const visibleOptions = options.filter((option) =>
    `${option.label} ${option.hint ?? ''}`.toLowerCase().includes(normalizedQuery),
  )
  const isListVisible = isOpen && !disabled
  const activeOption = visibleOptions[activeIndex]

  const close = () => {
    setIsOpen(false)
    setQuery('')
    setActiveIndex(0)
  }

  const toggle = (option) => onToggle(option.value, selectedValues.has(option.value))

  useEffect(() => {
    if (!isListVisible) {
      return undefined
    }

    const handlePointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) {
        close()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)

    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [isListVisible])

  useEffect(() => {
    if (isListVisible) {
      menuRef.current?.scrollIntoView({ block: 'nearest' })
    }
  }, [isListVisible])

  useEffect(() => {
    if (isListVisible) {
      listRef.current?.children[activeIndex]?.scrollIntoView({ block: 'nearest' })
    }
  }, [activeIndex, isListVisible])

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()

      if (!isOpen) {
        setIsOpen(true)
        return
      }

      const step = event.key === 'ArrowDown' ? 1 : -1
      setActiveIndex((current) =>
        Math.max(0, Math.min(visibleOptions.length - 1, current + step)),
      )
    } else if (event.key === 'Enter') {
      // Enter memilih opsi, bukan mengirim form.
      event.preventDefault()

      if (isOpen && activeOption) {
        toggle(activeOption)
      }
    } else if (event.key === 'Escape' && isOpen) {
      // Tutup daftar dulu; Escape berikutnya baru menutup dialog.
      event.stopPropagation()
      close()
    } else if (event.key === 'Backspace' && !query && selected.length > 0) {
      onToggle(selected[selected.length - 1].value, true)
    } else if (event.key === 'Tab') {
      close()
    }
  }

  return (
    <div className="user-form__field">
      <label className="user-form__label" htmlFor={inputId}>
        {label}
      </label>

      <div className="user-form__multi" ref={rootRef}>
        <div
          className={`user-form__multi-control ${disabled ? 'is-disabled' : ''}`}
          onClick={(event) => {
            if (!disabled && !event.target.closest('button')) {
              inputRef.current?.focus()
              setIsOpen(true)
            }
          }}
        >
          {selected.map((item) => (
            <span className="user-form__tag" key={item.value}>
              {item.label}
              <button
                type="button"
                aria-label={`Hapus ${item.label}`}
                onClick={() => onToggle(item.value, true)}
              >
                <XClose size={14} />
              </button>
            </span>
          ))}

          <input
            ref={inputRef}
            id={inputId}
            type="text"
            role="combobox"
            autoComplete="off"
            aria-expanded={isListVisible}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={
              isListVisible && activeOption ? `${listId}-${activeIndex}` : undefined
            }
            placeholder={selected.length === 0 ? placeholder : ''}
            value={query}
            disabled={disabled}
            onFocus={() => setIsOpen(true)}
            onChange={(event) => {
              setQuery(event.target.value)
              setActiveIndex(0)
              setIsOpen(true)
            }}
            onKeyDown={handleKeyDown}
          />

          <ChevronDown className="user-form__multi-chevron" size={18} aria-hidden="true" />
        </div>

        {isListVisible ? (
          <div className="user-form__menu" ref={menuRef}>
            {visibleOptions.length === 0 ? (
              <p className="user-form__empty">{emptyText}</p>
            ) : (
              <ul id={listId} ref={listRef} role="listbox" aria-multiselectable="true" aria-label={label}>
                {visibleOptions.map((option, index) => {
                  const isSelected = selectedValues.has(option.value)

                  return (
                    <li
                      key={option.value}
                      id={`${listId}-${index}`}
                      role="option"
                      aria-selected={isSelected}
                      className={index === activeIndex ? 'is-active' : undefined}
                      onMouseEnter={() => setActiveIndex(index)}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => toggle(option)}
                    >
                      <span>
                        {option.label}
                        {option.hint ? <small>{option.hint}</small> : null}
                      </span>
                      {isSelected ? <Check size={18} aria-hidden="true" /> : null}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export default MultiSelectField
