import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Eye, EyeOff, XClose } from '@untitledui/icons'
import AppsAccessSection from '@/components/Users/AppsAccessSection'
import MultiSelectField from '@/components/Users/MultiSelectField'
import { getDepartments } from '@/services/master/getDepartements'
import { getProjects } from '@/services/master/getProjects'
import { getJobLevels } from '@/services/master/getJobLevels'
import { normalizeManagedUserApps, registerUser } from '@/services/manageUsers'
import { normalizePhoneNumber } from '@/utils/normalizePhoneNumber'
import api from '@/services/api'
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
  company_ids: [],
  employment_type: '',
  apps: [],
}

const employmentTypeOptions = [
  { value: 'UP', label: 'Under Pilar' },
  { value: 'OS', label: 'Outsourced' },
  { value: 'HL', label: 'Harian Lepas' },
]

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

function getCompanyList(data) {
  const source = Array.isArray(data)
    ? data
    : Array.isArray(data?.data)
      ? data.data
      : Array.isArray(data?.companies)
        ? data.companies
        : Array.isArray(data?.items)
          ? data.items
          : Array.isArray(data?.results)
            ? data.results
            : []

  return source
    .map((company) => {
      const id = company?.id ?? company?.company_id ?? company?.companyId ?? company?.code
      const name = company?.name ?? company?.company_name ?? company?.companyName ?? company?.code

      if (id === undefined || id === null || !name) {
        return null
      }

      return {
        ...company,
        id,
        name: String(name),
      }
    })
    .filter(Boolean)
}

function getCompaniesFromDepartments(departments) {
  if (!Array.isArray(departments)) {
    return []
  }

  const companiesById = new Map()

  departments.forEach((department) => {
    const id = department?.companyId || department?.raw?.company_id
    const name = department?.companyName || department?.raw?.company_name

    if (!id || !name || name === '-') {
      return
    }

    companiesById.set(String(id), {
      id: String(id),
      name: String(name),
      code: department?.raw?.company_code,
    })
  })

  return Array.from(companiesById.values()).sort((firstCompany, secondCompany) =>
    firstCompany.name.localeCompare(secondCompany.name),
  )
}

function RegisterUserPopup({ isOpen, onClose, onSubmit, showAppsAccess = true }) {
  const [formValues, setFormValues] = useState(initialFormState)
  const [departments, setDepartments] = useState([])
  const [projects, setProjects] = useState([])
  const [jobLevels, setJobLevels] = useState([])
  const [companies, setCompanies] = useState([])
  const [companiesLoading, setCompaniesLoading] = useState(false)
  const [companiesError, setCompaniesError] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selectedGroups, setSelectedGroups] = useState([])
  const [showPassword, setShowPassword] = useState(false)
  const visibleProjects = getSelectableProjects(projects)

  const departmentGroups = departments.reduce((acc, dept) => {
    const groupName = dept.raw?.parent_name || dept.raw?.name || dept.name;
    if (!acc[groupName]) {
      acc[groupName] = [];
    }
    acc[groupName].push(dept);
    return acc;
  }, {});

  const groupNames = Object.keys(departmentGroups).sort();

  const availableClasses = selectedGroups.reduce((acc, groupName) => {
    if (departmentGroups[groupName]) {
      acc.push(...departmentGroups[groupName]);
    }
    return acc;
  }, []);

  const handleGroupToggle = (groupName, isSelected) => {
    if (!isSelected) {
      setSelectedGroups(prev => [...prev, groupName]);
    } else {
      setSelectedGroups(prev => prev.filter(g => g !== groupName));
      const classesToRemove = departmentGroups[groupName]?.map(d => String(d.id)) || [];
      setFormValues(prev => ({
        ...prev,
        department_ids: prev.department_ids.filter(id => !classesToRemove.includes(id))
      }));
    }
  };

  useEffect(() => {
    if (!isOpen) {
      setCompaniesLoading(false)
      setCompaniesError('')
      setSelectedGroups([])
      setShowPassword(false)
      return undefined
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !loading) {
        setFormValues(initialFormState)
        setError('')
        setCompaniesLoading(false)
        setCompaniesError('')
        setSelectedGroups([])
        setShowPassword(false)
        onClose?.()
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    let isActive = true

    // Fetch departments, projects, job levels, and companies
    const fetchData = async () => {
      setCompaniesLoading(true)
      setCompaniesError('')

      try {
        const [depts, projs, jls, companiesResult] = await Promise.all([
          getDepartments(),
          showAppsAccess ? getProjects() : Promise.resolve([]),
          getJobLevels(),
          api
            .request('/master/companies')
            .then((data) => ({ data }))
            .catch((error) => ({ error })),
        ])

        if (!isActive) {
          return
        }

        setDepartments(depts)
        setProjects(showAppsAccess ? projs : [])
        setJobLevels(jls)
        const companyList = companiesResult.error
          ? getCompaniesFromDepartments(depts)
          : getCompanyList(companiesResult.data)

        setCompanies(companyList)
        setCompaniesError(
          companiesResult.error && companyList.length === 0 ? 'Gagal memuat company' : '',
        )
      } catch (err) {
        console.error('Failed to fetch master data:', err)
        if (isActive) {
          setCompanies([])
          setCompaniesError('Gagal memuat company')
        }
      } finally {
        if (isActive) {
          setCompaniesLoading(false)
        }
      }
    }

    fetchData()

    return () => {
      isActive = false
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose, loading, showAppsAccess])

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

  const handleClose = () => {
    if (loading) {
      return
    }

    setFormValues(initialFormState)
    setError('')
    setCompaniesLoading(false)
    setCompaniesError('')
    setSelectedGroups([])
    setShowPassword(false)
    onClose?.()
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    let submittedSuccessfully = false
    const selectedApps = showAppsAccess ? normalizeManagedUserApps(formValues.apps) : []
    const internalIdValue = formValues.internal_id.trim()
    const phoneValue = normalizePhoneNumber(formValues.phone)

    // Validasi department_ids
    if (!formValues.department_ids || formValues.department_ids.length === 0) {
      setError('Class wajib dipilih minimal satu.')
      setLoading(false)
      return
    }

    try {
      const userData = {
        username: formValues.username.trim(),
        password: formValues.password,
        name: formValues.name.trim(),
        email: formValues.email.trim() || null,
        phone: phoneValue || null,
        departments: formValues.department_ids.map((id, index) => ({ id: parseInt(id), is_primary: index === 0 })),
        job_position: formValues.job_position.trim() || null,
        job_level_id: formValues.job_level_id ? parseInt(formValues.job_level_id) : null,
        companies: formValues.company_ids.map(id => ({ id })),
        employment_type_code: formValues.employment_type || null,
        internal_id: internalIdValue ? Number.parseInt(internalIdValue, 10) : null,
      }

      if (showAppsAccess) {
        userData.apps = selectedApps
      }

      const response = await registerUser(userData)

      if (typeof onSubmit === 'function') {
        await onSubmit(response)
      }

      setFormValues(initialFormState)
      setCompaniesError('')
      setSelectedGroups([])
      setShowPassword(false)
      submittedSuccessfully = true
    } catch (err) {
      setError(err.message || 'Failed to register user')
    } finally {
      setLoading(false)
    }

    if (submittedSuccessfully) {
      onClose?.()
    }
  }

  if (!isOpen) {
    return null
  }

  const emptyText = companiesLoading ? 'Memuat data...' : 'Tidak ada pilihan yang cocok'
  const getClassName = (department) => department?.raw?.class || department?.class || 'Umum'

  const companyOptions = companies.map((company) => ({
    value: String(company.id),
    label: company.name,
  }))
  const selectedCompanies = companyOptions.filter((option) =>
    formValues.company_ids.includes(option.value),
  )

  const groupOptions = groupNames.map((name) => ({ value: name, label: name }))
  const selectedGroupItems = selectedGroups.map((name) => ({ value: name, label: name }))

  const classOptions = availableClasses.map((department) => ({
    value: String(department.id),
    label: getClassName(department),
    hint:
      selectedGroups.length > 1
        ? department.raw?.parent_name || department.raw?.name || department.name
        : undefined,
  }))
  const selectedClasses = formValues.department_ids.map((id) => ({
    value: id,
    label: getClassName(departments.find((department) => String(department.id) === id)),
  }))

  return createPortal(
    <div className="dashboard-popup-overlay" role="presentation">
      <div
        className="dashboard-popup user-form"
        role="dialog"
        aria-modal="true"
        aria-labelledby="register-user-popup-title"
      >
        <header className="user-form__header">
          <h2 className="user-form__title" id="register-user-popup-title">
            Registrasi User
          </h2>
          <button
            type="button"
            className="user-form__close"
            aria-label="Tutup popup registrasi user"
            onClick={handleClose}
            disabled={loading}
          >
            <XClose size={22} />
          </button>
        </header>

        <form className="user-form__form" onSubmit={handleSubmit}>
          <div className="user-form__body">
            <section className="user-form__section" aria-labelledby="register-user-account-title">
              <h3 className="user-form__section-title" id="register-user-account-title">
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
                  <label className="user-form__label" htmlFor="register-user-password">
                    Password
                  </label>
                  <div className="user-form__password">
                    <input
                      id="register-user-password"
                      className="user-form__input"
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      value={formValues.password}
                      onChange={handleChange}
                      placeholder="Masukkan password"
                      autoComplete="new-password"
                      required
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

            <section className="user-form__section" aria-labelledby="register-user-organization-title">
              <h3 className="user-form__section-title" id="register-user-organization-title">
                Organisasi & Jabatan
              </h3>
              <div className="user-form__grid">
                <MultiSelectField
                  label="Company"
                  options={companyOptions}
                  selected={selectedCompanies}
                  onToggle={handleCompaniesToggle}
                  placeholder="Pilih company"
                  emptyText={companiesError || emptyText}
                />
                <label className="user-form__field">
                  <span className="user-form__label">Employment Type</span>
                  <select
                    className="user-form__input"
                    name="employment_type"
                    value={formValues.employment_type}
                    onChange={handleChange}
                  >
                    <option value="">Pilih employment type</option>
                    {employmentTypeOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <MultiSelectField
                  label="Divisi"
                  options={groupOptions}
                  selected={selectedGroupItems}
                  onToggle={handleGroupToggle}
                  placeholder="Pilih divisi"
                  emptyText={emptyText}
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
                isLoading={companiesLoading}
              />
            ) : null}
          </div>

          <footer className="user-form__footer">
            {error ? (
              <p className="user-form__error" role="alert">
                {error}
              </p>
            ) : null}
            <button
              type="button"
              className="user-form__button"
              onClick={handleClose}
              disabled={loading}
            >
              Batal
            </button>
            <button
              type="submit"
              className="user-form__button user-form__button--primary"
              disabled={loading}
            >
              {loading ? 'Menyimpan...' : 'Simpan User'}
            </button>
          </footer>
        </form>
      </div>
    </div>,
    document.body,
  )
}

export default RegisterUserPopup
