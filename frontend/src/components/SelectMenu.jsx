import { useEffect, useId, useRef, useState } from 'react'

import '../styles/SelectMenu.css'

const MAX_LIST_HEIGHT = 264
const LIST_GAP = 6

// Reemplazo del <select> nativo para listas largas: el menú del navegador
// se estira hasta salirse de la página, este se abre hacia abajo con altura
// máxima y barra de desplazamiento.
function SelectMenu({ value, onChange, options, placeholder, required, labelId, className = '' }) {
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [placement, setPlacement] = useState({ up: false, maxHeight: MAX_LIST_HEIGHT })
  const rootRef = useRef(null)
  const listRef = useRef(null)
  const typeaheadRef = useRef({ text: '', timer: null })
  const listId = useId()

  const selectedIndex = options.findIndex((option) => String(option.value) === String(value))
  const selected = options[selectedIndex]

  useEffect(() => {
    if (!open) return undefined

    function handlePointerDown(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }

    function handleViewportChange(event) {
      if (listRef.current?.contains(event.target)) return
      measurePlacement()
    }

    document.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('resize', handleViewportChange)
    window.addEventListener('scroll', handleViewportChange, true)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('resize', handleViewportChange)
      window.removeEventListener('scroll', handleViewportChange, true)
    }
  }, [open])

  // Mantiene visible la opción activa desplazando solo la lista, no la página.
  useEffect(() => {
    const list = listRef.current
    const item = list?.children[activeIndex]
    if (!open || !item) return

    if (item.offsetTop < list.scrollTop) {
      list.scrollTop = item.offsetTop - 6
    } else if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight + 6
    }
  }, [open, activeIndex])

  // Ajusta el menú al espacio visible: se abre hacia arriba si abajo no cabe
  // y nunca pasa del borde de la ventana.
  function measurePlacement() {
    const rect = rootRef.current.getBoundingClientRect()
    const margin = 12
    const spaceBelow = window.innerHeight - rect.bottom - margin
    const spaceAbove = rect.top - margin
    const up = spaceBelow < 200 && spaceAbove > spaceBelow
    const available = up ? spaceAbove : spaceBelow
    setPlacement({ up, maxHeight: Math.max(120, Math.min(MAX_LIST_HEIGHT, available - LIST_GAP)) })
  }

  function openMenu() {
    measurePlacement()
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0)
    setOpen(true)
  }

  function choose(index) {
    const option = options[index]
    if (option) onChange(String(option.value))
    setOpen(false)
  }

  function jumpToTypedText(char) {
    const state = typeaheadRef.current
    clearTimeout(state.timer)
    state.text += char.toLocaleLowerCase('es-CR')
    state.timer = setTimeout(() => { state.text = '' }, 600)

    const normalize = (text) => text.toLocaleLowerCase('es-CR').normalize('NFD').replace(/[̀-ͯ]/g, '')
    const match = options.findIndex((option) => normalize(option.label).startsWith(normalize(state.text)))
    if (match < 0) return

    if (open) setActiveIndex(match)
    else onChange(String(options[match].value))
  }

  function handleKeyDown(event) {
    const last = options.length - 1

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        openMenu()
        return
      }
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActiveIndex((index) => Math.min(last, Math.max(0, index + step)))
    } else if (event.key === 'Home' && open) {
      event.preventDefault()
      setActiveIndex(0)
    } else if (event.key === 'End' && open) {
      event.preventDefault()
      setActiveIndex(last)
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (open) choose(activeIndex)
      else openMenu()
    } else if (event.key === 'Escape' && open) {
      event.preventDefault()
      setOpen(false)
    } else if (event.key === 'Tab') {
      setOpen(false)
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      jumpToTypedText(event.key)
    }
  }

  return (
    <div className={`select-menu ${className}`} ref={rootRef}>
      <button
        type="button"
        className={`select-menu-trigger${selected ? '' : ' is-placeholder'}`}
        role="combobox"
        aria-haspopup="listbox"
        aria-labelledby={labelId}
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleKeyDown}
      >
        <span className="select-menu-value">{selected ? selected.label : placeholder}</span>
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M4 6l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {/* Mantiene la validación "required" del formulario. */}
      {required && (
        <input className="select-menu-validation" tabIndex={-1} aria-hidden="true" value={selected ? String(selected.value) : ''} onChange={() => {}} required />
      )}

      {open && (
        <ul
          className={`select-menu-list${placement.up ? ' is-up' : ''}`}
          style={{ maxHeight: placement.maxHeight }}
          role="listbox"
          id={listId}
          ref={listRef}
        >
          {options.map((option, index) => (
            <li
              key={option.value}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === selectedIndex}
              className={`select-menu-option${index === activeIndex ? ' is-active' : ''}${index === selectedIndex ? ' is-selected' : ''}`}
              onPointerEnter={() => setActiveIndex(index)}
              onClick={() => choose(index)}
            >
              {option.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default SelectMenu
