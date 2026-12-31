import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Eye, EyeOff, XClose } from '@untitledui/icons'
import AppsAccessSection from '@/components/Users/AppsAccessSection'
import MultiSelectField from '@/components/Users/MultiSelectField'
import { getDepartments } from '@/services/master/getDepartements'
import { getProjects } from '@/services/master/getProjects'
import { getJobLevels } from '@/services/master/getJobLevels'
import { normalizePhoneNumber } from '@/utils/normalizePhoneNumber'
import api from '@/services/api'
import {
  normalizeManagedUserApps,
  resolveManagedUserApps,
} from '@/services/manageUsers'
import '@/assets/styles/user-form.css'

const initialFormState = {
  username: '',
  password: '',
  name: '',
  email: '',
  phone: '',
  department_ids: [],
  job_position: '',
  job_level_id: '',
  internal_id: '',
  is_active: 'true',
  company_ids: [],
  apps: [],
}

function getSelectableProjects(projects) {
  if (!Array.isArray(projects)) {
    return []
  }

  const seenSlugs = new Set()

  return projects.filter((project) => {
    const projectSlug = typeof project?.slug === 'string' ? project.slug.trim() : ''

    if (!projectSlug || projectSlug === 'no-slug' || seenSlugs.has(projectSlug)) {
      return false
    }

    seenSlugs.add(projectSlug)
    return true
  })
}

function haveSameApps(currentApps, nextApps) {
  if (currentApps.length !== nextApps.length) {
    return false
  }

  return currentApps.every((app, index) => app === nextApps[index])
}

function getTextValue(value) {
  if (value === undefined || value === null) {
    return ''
  }

  return String(value)
}

function getBooleanSelectValue(value) {
  if (value === true || value === 1) {
    return 'true'
  }

  if (typeof value === 'string') {
    const normalizedValue = value.trim().toLowerCase()

    if (['true', '1', 'active', 'yes'].includes(normalizedValue)) {
      return 'true'
    }
  }

  return 'false'
}

function getDepartmentGroupName(department) {
  return department?.raw?.parent_name || department?.raw?.name || department?.name || 'Umum'
}

function getDepartmentClassName(department) {
  return department?.raw?.class || department?.class || 'Umum'
}

function getSelectedGroupsFromDepartments(departments, departmentIds) {
  if (!Array.isArray(departments) || departments.length === 0) {
    return []
  }

  const selectedDepartmentIds = new Set(
    (Array.isArray(departmentIds) ? departmentIds : []).map((id) => String(id)),
  )

  return Array.from(
    new Set(
      departments
        .filter((department) => selectedDepartmentIds.has(String(department.id)))
        .map((department) => getDepartmentGroupName(department))
        .filter(Boolean),
    ),
  )
}

function getEditFormState(user) {
  const rawUser = user?.raw ?? {}
  const userApps = normalizeManagedUserApps(rawUser.apps ?? user?.apps)

  return {
    username: getTextValue(rawUser.username),
    password: '',
    name: getTextValue(rawUser.name),
    email: getTextValue(rawUser.email),
    phone: normalizePhoneNumber(rawUser.phone),
    department_ids: Array.isArray(rawUser.departments)
      ? rawUser.departments.map((department) => String(department.id)).filter(Boolean)
      : rawUser.department_id || rawUser.departmentId
        ? [String(rawUser.department_id ?? rawUser.departmentId)]
        : [],
    job_position: getTextValue(rawUser.job_position ?? rawUser.jobPosition),
    job_level_id: getTextValue(rawUser.job_level_id ?? rawUser.jobLevelId),
    internal_id: getTextValue(rawUser.internal_id ?? rawUser.internalId),
    is_active: getBooleanSelectValue(rawUser.is_active ?? rawUser.isActive ?? user?.statusKey),
    company_ids: Array.isArray(rawUser.companies)
      ? rawUser.companies.map((c) => String(c.id)).filter(Boolean)
      : [],
    apps: userApps,
  }
}

function EditUserPopup({
  user,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmit,
  showAppsAccess = true,
}) {
  const [formValues, setFormValues] = useState(() => getEditFormState(user))
  const [departments, setDepartments] = useState([])
  const [projects, setProjects] = useState([])
  const [jobLevels, setJobLevels] = useState([])
  const [companies, setCompanies] = useState([])
  const [selectedGroups, setSelectedGroups] = useState([])
  const [showPassword, setShowPassword] = useState(false)
  const [isLoadingOptions, setIsLoadingOptions] = useState(true)

  const departmentGroups = useMemo(
    () =>
      departments.reduce((acc, department) => {
        const groupName = getDepartmentGroupName(department)

        if (!acc[groupName]) {
          acc[groupName] = []
        }

        acc[groupName].push(department)
        return acc
      }, {}),
    [departments],
  )

  const groupNames = useMemo(() => Object.keys(departmentGroups).sort(), [departmentGroups])

  const availableClasses = useMemo(
    () =>
      selectedGroups.reduce((acc, groupName) => {
        if (departmentGroups[groupName]) {
          acc.push(...departmentGroups[groupName])
        }

        return acc
      }, []),
    [departmentGroups, selectedGroups],
  )

  useEffect(() => {
    if (!user) {
      setFormValues(initialFormState)
      setDepartments([])
      setProjects([])
      setCompanies([])
      setSelectedGroups([])
      setShowPassword(false)
      return undefined
    }

    setFormValues(getEditFormState(user))
    setSelectedGroups([])
    setShowPassword(false)
  }, [user])

  useEffect(() => {
    if (!user) {
      return undefined
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose?.()
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isSubmitting, onClose, user])

  useEffect(() => {
    if (!user) {
      return undefined
    }

    let isActive = true
    setIsLoadingOptions(true)

    const fetchData = async () => {
      try {
        const [depts, projs, jls, comps] = await Promise.all([
          getDepartments(),
          showAppsAccess ? getProjects() : Promise.resolve([]),
          getJobLevels(),
          api
            .request('/master/companies')
            .then((data) => (Array.isArray(data) ? data : data?.data || []))
            .catch(() => []),
        ])

        if (!isActive) {
          return
        }

        setDepartments(depts)
        setProjects(showAppsAccess ? projs : [])
        setJobLevels(jls)
        setCompanies(comps)
        if (showAppsAccess) {
          setFormValues((currentValues) => {
            const resolvedApps = resolveManagedUserApps(currentValues.apps, projs)

            if (haveSameApps(currentValues.apps, resolvedApps)) {
              return currentValues
            }

            return {
              ...currentValues,
              apps: resolvedApps,
            }
          })
        }
      } catch (error) {
        console.error('Failed to fetch user edit master data:', error)
      } finally {
        if (isActive) {
          setIsLoadingOptions(false)
        }
      }
    }

    void fetchData()

    return () => {
      isActive = false
    }
  }, [user, showAppsAccess])

  useEffect(() => {
    const nextSelectedGroups = getSelectedGroupsFromDepartments(departments, formValues.department_ids)

    // Divisi yang baru dipilih tetap dipertahankan walau class-nya belum dipilih.
    setSelectedGroups((currentGroups) => {
      const missingGroups = nextSelectedGroups.filter((group) => !currentGroups.includes(group))
      return missingGroups.length === 0 ? currentGroups : [...currentGroups, ...missingGroups]
    })
  }, [departments, formValues.department_ids])

  if (!user) {
    return null
  }

  const rawUser = user.raw ?? {}
  const displayName =
    rawUser.name || (user.name && user.name !== '-' ? user.name : '') || rawUser.username || 'User'
  const visibleProjects = showAppsAccess ? getSelectableProjects(projects) : []

  const handleChange = (event) => {
    const { name, value } = event.target
    const nextValue = name === 'phone' ? normalizePhoneNumber(value) : value

    setFormValues((currentValues) => ({
      ...currentValues,
      [name]: nextValue,
    }))
  }

  const handleDepartmentsToggle = (value, isSelected) => {
    setFormValues((currentValues) => {
      if (!isSelected) {
        if (currentValues.department_ids.includes(value)) {
          return currentValues
        }

        return {
          ...currentValues,
          department_ids: [...currentValues.department_ids, value],
        }
      }

      return {
        ...currentValues,
        department_ids: currentValues.department_ids.filter((id) => id !== value),
      }
    })
  }

  const handleCompaniesToggle = (value, isSelected) => {
    setFormValues((currentValues) => {
      if (!isSelected) {
        if (currentValues.company_ids.includes(value)) {
          return currentValues
        }

        return {
          ...currentValues,
          company_ids: [...currentValues.company_ids, value],
        }
      }

      return {
        ...currentValues,
        company_ids: currentValues.company_ids.filter((id) => id !== value),
      }
    })
  }

  const handleAppsChange = (event) => {
    const { value, checked } = event.target

    setFormValues((currentValues) => {
      if (checked) {
        if (currentValues.apps.includes(value)) {
          return currentValues
        }

        return {
          ...currentValues,
          apps: normalizeManagedUserApps([...currentValues.apps, value]),
        }
      }

      return {
        ...currentValues,
        apps: currentValues.apps.filter((app) => app !== value),
      }
    })
  }

  const handleGroupToggle = (groupName, isSelected) => {
    if (!isSelected) {
      setSelectedGroups((currentGroups) =>
        currentGroups.includes(groupName) ? currentGroups : [...currentGroups, groupName],
      )
      return
    }

    setSelectedGroups((currentGroups) => currentGroups.filter((group) => group !== groupName))

    const classesToRemove = departmentGroups[groupName]?.map((department) => String(department.id)) || []

    setFormValues((currentValues) => ({
      ...currentValues,
      department_ids: currentValues.department_ids.filter((id) => !classesToRemove.includes(id)),
    }))
  }

  const rawDepartments = Array.isArray(rawUser.departments) ? rawUser.departments : []
  const rawCompanies = Array.isArray(rawUser.companies) ? rawUser.companies : []
  const emptyText = isLoadingOptions ? 'Memuat data...' : 'Tidak ada pilihan yang cocok'

  const companyOptions = companies.map((company) => ({
    value: String(company.id || company.code),
    label: company.name,
  }))
  const selectedCompanies = formValues.company_ids.map((id) => ({
    value: id,
    label:
      companyOptions.find((option) => option.value === id)?.label ??
      rawCompanies.find((company) => String(company.id) === id)?.name ??
      `Company ${id}`,
  }))

  const groupOptions = groupNames.map((name) => ({ value: name, label: name }))
  const selectedGroupItems = selectedGroups.map((name) => ({ value: name, label: name }))

  const classOptions = availableClasses.map((department) => ({
    value: String(department.id),
    label: getDepartmentClassName(department),
    hint: selectedGroups.length > 1 ? getDepartmentGroupName(department) : undefined,
  }))
  const selectedClasses = formValues.department_ids.map((id) => ({
    value: id,
    label: getDepartmentClassName(
      departments.find((department) => String(department.id) === id) ??
        rawDepartments.find((department) => String(department.id) === id),
    ),
  }))

  const handleClose = () => {
    if (isSubmitting) {
      return
    }

    setSelectedGroups([])
    setShowPassword(false)
    onClose?.()
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    const selectedApps = showAppsAccess ? normalizeManagedUserApps(formValues.apps) : []

    onSubmit?.({
      ...formValues,
      ...(showAppsAccess ? { apps: selectedApps } : {}),
    })
  }

  return createPortal(
    <div className="dashboard-popup-overlay" role="presentation">
      <div
        className="dashboard-popup user-form"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-user-popup-title"
      >
        <header className="user-form__header">
          <h2 className="user-form__title" id="edit-user-popup-title">
            Edit {displayName}
          </h2>
          <button
            type="button"
            className="user-form__close"
            aria-label="Tutup popup edit user"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            <XClose size={22} />
          </button>
        </header>

        <form className="user-form__form" onSubmit={handleSubmit}>
          <div className="user-form__body">
            <section className="user-form__section" aria-labelledby="edit-user-account-title">
              <h3 className="user-form__section-title" id="edit-user-account-title">
                Akun
              </h3>
              <div className="user-form__grid">
                <label className="user-form__field">
                  <span className="user-form__label">Nama Lengkap</span>
                  <input
                    className="user-form__input"
                    type="text"
                    name="name"
                    value={formValues.name}
                    onChange={handleChange}
                    autoComplete="off"
                    required
                  />
                </label>
                <label className="user-form__field">
                  <span className="user-form__label">Username</span>
                  <input
                    className="user-form__input"
                    type="text"
                    name="username"
                    value={formValues.username}
                    onChange={handleChange}
                    autoComplete="off"
                    minLength={3}
                    required
                  />
                </label>
                <label className="user-form__field">
                  <span className="user-form__label">Email</span>
                  <input
                    className="user-form__input"
                    type="email"
                    name="email"
                    value={formValues.email}
                    onChange={handleChange}
                    placeholder="nama@perusahaan.com"
                    autoComplete="off"
                  />
                </label>
                <label className="user-form__field">
                  <span className="user-form__label">Phone</span>
                  <input
                    className="user-form__input"
                    type="tel"
                    name="phone"
                    value={formValues.phone}
                    onChange={handleChange}
                    placeholder="081234567890"
                    autoComplete="off"
                    inputMode="numeric"
                    pattern="[0-9]*"
                  />
                </label>
                <div className="user-form__field">
                  <label className="user-form__label" htmlFor="edit-user-password">
                    Password baru
                  </label>
                  <div className="user-form__password">
                    <input
                      id="edit-user-password"
                      className="user-form__input"
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      value={formValues.password}
                      onChange={handleChange}
                      placeholder="Kosongkan jika tidak diubah"
                      autoComplete="new-password"
                      minLength={6}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((current) => !current)}
                      aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    >
                      {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                    </button>
                  </div>
                </div>
                <label className="user-form__field">
                  <span className="user-form__label">Internal ID</span>
                  <input
                    className="user-form__input"
                    type="number"
                    name="internal_id"
                    value={formValues.internal_id}
                    onChange={handleChange}
                  />
                </label>
              </div>
            </section>

            <section className="user-form__section" aria-labelledby="edit-user-organization-title">
              <h3 className="user-form__section-title" id="edit-user-organization-title">
                Organisasi & Jabatan
              </h3>
              <div className="user-form__grid">
                <div className="user-form__field--full">
                  <MultiSelectField
                    label="Company"
                    options={companyOptions}
                    selected={selectedCompanies}
                    onToggle={handleCompaniesToggle}
                    placeholder="Pilih company"
                    emptyText={emptyText}
                  />
                </div>
                <MultiSelectField
                  label="Divisi"
                  options={groupOptions}
                  selected={selectedGroupItems}
                  onToggle={handleGroupToggle}
                  placeholder={
                    formValues.company_ids.length === 0
                      ? 'Pilih company terlebih dahulu'
                      : 'Pilih divisi'
                  }
                  emptyText={emptyText}
                  disabled={formValues.company_ids.length === 0}
                />
                <MultiSelectField
                  label="Class"
                  options={classOptions}
                  selected={selectedClasses}
                  onToggle={handleDepartmentsToggle}
                  placeholder={
                    selectedGroups.length === 0 ? 'Pilih divisi terlebih dahulu' : 'Pilih class'
                  }
                  emptyText={emptyText}
                  disabled={selectedGroups.length === 0}
                />
                <label className="user-form__field">
                  <span className="user-form__label">Job Position</span>
                  <input
                    className="user-form__input"
                    type="text"
                    name="job_position"
                    value={formValues.job_position}
                    onChange={handleChange}
                    autoComplete="off"
                  />
                </label>
                <label className="user-form__field">
                  <span className="user-form__label">Job Level</span>
                  <select
                    className="user-form__input"
                    name="job_level_id"
                    value={formValues.job_level_id}
                    onChange={handleChange}
                  >
                    <option value="">Pilih job level</option>
                    {jobLevels.map((jobLevel) => (
                      <option key={jobLevel.id} value={jobLevel.id}>
                        {jobLevel.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </section>

            {showAppsAccess ? (
              <AppsAccessSection
                projects={visibleProjects}
                selectedApps={formValues.apps}
                onChange={handleAppsChange}
                isLoading={isLoadingOptions}
              />
            ) : null}
          </div>

          <footer className="user-form__footer">
            {errorMessage ? (
              <p className="user-form__error" role="alert">
                {errorMessage}
              </p>
            ) : null}
            <button
              type="button"
              className="user-form__button"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              Batal
            </button>
            <button
              type="submit"
              className="user-form__button user-form__button--primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </footer>
        </form>
      </div>
    </div>,
    document.body,
  )
}

export default EditUserPopup
