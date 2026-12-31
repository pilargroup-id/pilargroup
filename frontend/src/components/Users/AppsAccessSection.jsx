import { useId, useRef, useState } from 'react'
import { SearchMd, XClose } from '@untitledui/icons'

/** Bagian "Akses Apps" pada form registrasi dan edit user. */
function AppsAccessSection({ projects, selectedApps, onChange, isLoading = false }) {
  const [query, setQuery] = useState('')
  const [listMinHeight, setListMinHeight] = useState(0)
  const inputRef = useRef(null)
  const listRef = useRef(null)
  const titleId = useId()

  const normalizedQuery = query.trim().toLowerCase()
  const visibleProjects = projects.filter((project) =>
    `${project.name} ${project.slug}`.toLowerCase().includes(normalizedQuery),
  )

  const handleQueryChange = (nextQuery) => {
    // Kunci tinggi daftar selama mencari agar dialog tidak naik turun.
    if (!query) {
      setListMinHeight(listRef.current?.offsetHeight ?? 0)
    }

    if (!nextQuery) {
      setListMinHeight(0)
    }

    setQuery(nextQuery)
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Enter') {
      // Enter di pencarian tidak boleh mengirim form.
      event.preventDefault()
    } else if (event.key === 'Escape' && query) {
      // Kosongkan pencarian dulu; Escape berikutnya baru menutup dialog.
      event.preventDefault()
      event.stopPropagation()
      handleQueryChange('')
    }
  }

  return (
    <section className="user-form__section" aria-labelledby={titleId}>
      <div>
        <h3 className="user-form__section-title" id={titleId}>
          Akses Apps
        </h3>
        <p className="user-form__section-note">{selectedApps.length} dipilih</p>
      </div>

      {projects.length === 0 ? (
        <p className="user-form__section-note">
          {isLoading ? 'Memuat data...' : 'Tidak ada apps tersedia'}
        </p>
      ) : (
        <div>
          <div className="user-form__search">
            <SearchMd size={20} aria-hidden="true" />
            <input
              ref={inputRef}
              className="user-form__input"
              type="text"
              value={query}
              onChange={(event) => handleQueryChange(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Cari apps"
              aria-label="Cari apps"
              autoComplete="off"
            />
            {query ? (
              <button
                type="button"
                aria-label="Hapus pencarian apps"
                onClick={() => {
                  handleQueryChange('')
                  inputRef.current?.focus()
                }}
              >
                <XClose size={18} />
              </button>
            ) : null}
          </div>

          <div
            className="user-form__apps"
            ref={listRef}
            style={listMinHeight ? { minHeight: listMinHeight } : undefined}
          >
            {visibleProjects.map((project) => (
              <label className="user-form__app" key={project.projectId}>
                <input
                  type="checkbox"
                  name="apps"
                  value={project.slug}
                  checked={selectedApps.includes(project.slug)}
                  onChange={onChange}
                />
                <span>
                  {project.name}
                  {!project.isActive ? <small> (nonaktif)</small> : null}
                </span>
              </label>
            ))}
            {visibleProjects.length === 0 ? (
              <p className="user-form__apps-empty" role="status">
                Tidak ada apps yang cocok dengan “{query.trim()}”
              </p>
            ) : null}
          </div>
        </div>
      )}
    </section>
  )
}

export default AppsAccessSection
