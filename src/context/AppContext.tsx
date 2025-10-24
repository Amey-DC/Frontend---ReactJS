'use client'

import type React from 'react'
import { createContext, useContext, useMemo, useState, useEffect } from 'react'
import { Upload, FileText, Users, DollarSign, Database, Code, AlertTriangle, Shield, BarChart3 } from 'lucide-react'

export type PermissionTriplet = { view: boolean; edit: boolean; delete: boolean }
export type PermissionMap = Record<
  | 'entity-master'
  | 'group-coa'
  | 'currency-master'
  | 'local-coa'
  | 'data-upload'
  | 'code-trigger'
  | 'error-logs'
  | 'user-management',
  PermissionTriplet
>

export type User = {
  id: number
  name: string
  email: string
  password?: string
  role: string
  department: string
  status: string
  permissions: PermissionMap
}

export type AuthUser = {
  name: string
  email: string
  password?: string
  role: string
}

export type Entity = {
  id: number
  name: string
  region: string
  code: string
  currency: string
  ltgaSheetCode: string
  owner: string
  email: string
  costCentreApplicable: 'Yes' | 'No'
  costCentre: string[]
  tbSource: string
}

export type GroupCoAItem = {
  id: number
  groupCode: string
  description: string
  accountType: 'AST' | 'LEQ' | 'INC' | 'EXP'
  accountCode: string
  spl: string
  mpl: string
  statement: 'BS' | 'PL'
  category: string
  groupCodeCheck: string
  groupMappingCheck: string
  subHeadIndex: number | string
}

export type LocalCoAItem = {
  id: number
  entityCode: string
  glCode: string
  groupCode: string
}

export type CurrencyRate = {
  id: number
  month: string
  year: string
  type: 'PL' | 'BS_CF'
  currency: string
  rate: string
  ytd: string
}

export type ErrorLog = {
  area: string
  entity: string
  type: string
  file: string
  fieldName?: string
  glNumber?: string
}

export type UploadedData = Record<string, { trialBalance?: boolean; costCentre?: boolean }>

export type AppContextType = {
  // user & permissions
  currentUser: User | null
  login: (user: AuthUser) => void
  logout: () => void
  hasPermission: (screenId: keyof PermissionMap, permission: keyof PermissionTriplet) => boolean
  // state mirrored from original
  users: User[]
  setUsers: React.Dispatch<React.SetStateAction<User[]>>
  addUser: (newUser: User) => void
  updateUser: (updatedUser: User) => void

  entities: Entity[]
  setEntities: React.Dispatch<React.SetStateAction<Entity[]>>
  fileHeaders: string[]
  setFileHeaders: React.Dispatch<React.SetStateAction<string[]>>

  groupCoAData: GroupCoAItem[]
  setGroupCoAData: React.Dispatch<React.SetStateAction<GroupCoAItem[]>>
  groupCoAHeaders: string[]
  setGroupCoAHeaders: React.Dispatch<React.SetStateAction<string[]>>

  localCoAData: LocalCoAItem[]
  setLocalCoAData: React.Dispatch<React.SetStateAction<LocalCoAItem[]>>

  currencyData: CurrencyRate[]
  setCurrencyData: React.Dispatch<React.SetStateAction<CurrencyRate[]>>
  currencyMasterHeaders: string[]
  setCurrencyMasterHeaders: React.Dispatch<React.SetStateAction<string[]>>
  currencyYear: string
  setCurrencyYear: React.Dispatch<React.SetStateAction<string>>
  errorLogs: ErrorLog[]
  setErrorLogs: React.Dispatch<React.SetStateAction<ErrorLog[]>>

  uploadedData: UploadedData
  setUploadedData: React.Dispatch<React.SetStateAction<UploadedData>>

  processingStatus: Record<string, any>
  setProcessingStatus: React.Dispatch<React.SetStateAction<Record<string, any>>>

  editingItems: Record<number | string, any>
  setEditingItems: React.Dispatch<React.SetStateAction<Record<number | string, any>>>

  // screens meta for sidebar
  screens: { id: keyof PermissionMap | 'dashboard'; name: string; icon: any; path: string }[]

  // helpers
  handleLogout: () => void
  getDefaultPermissions: (role: string) => PermissionMap

  // months and years for dropdowns
  months: { value: number; label: string }[]
  years: number[]
}

export const AppContext = createContext<AppContextType | null>(null)

export const AppProvider = ({ children }: { children: React.ReactNode }) => {
  const [users, setUsers] = useState<User[]>(() => {
    const savedUsers = localStorage.getItem('appUsers');
    if (savedUsers) {
      return JSON.parse(savedUsers);
    }
    return [
      {
        id: 1,
        name: 'Admin User',
        email: 'admin@example.com',
        password: 'adminpassword', // Added password
        role: 'Admin',
        department: 'Finance',
        status: 'Active',
        permissions: {
          'entity-master': { view: true, edit: true, delete: true },
          'group-coa': { view: true, edit: true, delete: true },
          'currency-master': { view: true, edit: true, delete: true },
          'local-coa': { view: true, edit: true, delete: true },
          'data-upload': { view: true, edit: true, delete: false },
          'code-trigger': { view: true, edit: true, delete: false },
          'error-logs': { view: true, edit: false, delete: false },
          'user-management': { view: true, edit: true, delete: true },
        },
      },
      {
        id: 2,
        name: 'Group User',
        email: 'group@example.com',
        password: 'grouppassword', // Added password
        role: 'Finance Manager',
        department: 'Finance',
        status: 'Active',
        permissions: {
          'entity-master': { view: true, edit: true, delete: false },
          'group-coa': { view: true, edit: true, delete: false },
          'currency-master': { view: true, edit: true, delete: false },
          'local-coa': { view: true, edit: true, delete: false },
          'data-upload': { view: true, edit: true, delete: false },
          'code-trigger': { view: true, edit: true, delete: false },
          'error-logs': { view: true, edit: false, delete: false },
          'user-management': { view: false, edit: false, delete: false },
        },
      },
      {
        id: 3,
        name: 'Local User',
        email: 'local@example.com',
        password: 'localpassword', // Added password
        role: 'Finance User',
        department: 'Finance',
        status: 'Active',
        permissions: {
          'entity-master': { view: true, edit: false, delete: false },
          'group-coa': { view: true, edit: false, delete: false },
          'currency-master': { view: true, edit: false, delete: false },
          'local-coa': { view: true, edit: false, delete: false },
          'data-upload': { view: true, edit: true, delete: false },
          'code-trigger': { view: true, edit: false, delete: false },
          'error-logs': { view: true, edit: false, delete: false },
          'user-management': { view: false, edit: false, delete: false },
        },
      },
    ];
  });

  useEffect(() => {
    try {
      localStorage.setItem('appUsers', JSON.stringify(users));
    } catch (error) {
      console.error("Could not save users to localStorage", error);
    }
  }, [users]);

  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const storedUser = localStorage.getItem('currentUser')
    return storedUser ? JSON.parse(storedUser) : null
  })
  

  
  useEffect(() => {
    try {
      if (currentUser) {
        localStorage.setItem('currentUser', JSON.stringify(currentUser))
      } else {
        localStorage.removeItem('currentUser')
      }
    } catch (error) {
      console.error("Could not save currentUser to localStorage", error);
    }
  }, [currentUser])

  const login = (authAttempt: AuthUser): string | undefined => { // Returns error string or undefined
    const userFound = users.find((u) => u.email === authAttempt.email);

    if (!userFound) {
      return 'Invalid email or password.';
    }

    if (userFound.password !== authAttempt.password) {
      return 'Invalid email or password.';
    }

    if (userFound.status !== 'Active') {
      return 'Your account is inactive. Please contact support.';
    }

    setCurrentUser(userFound);
    return undefined; // No error
  };

  const logout = () => {
    setCurrentUser(null)
  }

  const [entities, setEntities] = useState<Entity[]>(() => {
    const savedEntities = localStorage.getItem('appEntities')
    return savedEntities ? JSON.parse(savedEntities) : []
  })

  useEffect(() => {
    try {
      localStorage.setItem('appEntities', JSON.stringify(entities));
    } catch (error) {
      console.error("Could not save entities to localStorage", error);
    }
  }, [entities])

  const [fileHeaders, setFileHeaders] = useState<string[]>(() => {
    const savedHeaders = localStorage.getItem('appFileHeaders')
    return savedHeaders ? JSON.parse(savedHeaders) : []
  })
  
  useEffect(() => {
    try {
      localStorage.setItem('appFileHeaders', JSON.stringify(fileHeaders));
    } catch (error) {
      console.error("Could not save fileHeaders to localStorage", error);
    }
  }, [fileHeaders])

  const [groupCoAData, setGroupCoAData] = useState<GroupCoAItem[]>(() => {
    const savedGroupCoA = localStorage.getItem('appGroupCoaData')
    return savedGroupCoA ? JSON.parse(savedGroupCoA) : []
  })
  
  useEffect(() => {
    try {
      localStorage.setItem('appGroupCoaData', JSON.stringify(groupCoAData));
    } catch (error) {
      console.error("Could not save groupCoAData to localStorage", error);
    }
  }, [groupCoAData])

  const [groupCoAHeaders, setGroupCoAHeaders] = useState<string[]>(() => {
    const savedHeaders = localStorage.getItem('appGroupCoAHeaders')
    return savedHeaders ? JSON.parse(savedHeaders) : []
  })
  
  useEffect(() => {
    try {
      localStorage.setItem('appGroupCoAHeaders', JSON.stringify(groupCoAHeaders));
    } catch (error) {
      console.error("Could not save groupCoAHeaders to localStorage", error);
    }
  }, [groupCoAHeaders])

  const [localCoAData, setLocalCoAData] = useState<LocalCoAItem[]>(() => {
    const savedLocalCoa = localStorage.getItem('appLocalCoaData')
    return savedLocalCoa ? JSON.parse(savedLocalCoa) : []
  })
  
  useEffect(() => {
    try {
      localStorage.setItem('appLocalCoaData', JSON.stringify(localCoAData));
    } catch (error) {
      console.error("Could not save localCoAData to localStorage", error);
    }
  }, [localCoAData])

  const [currencyYear, setCurrencyYear] = useState<string>(new Date().getFullYear().toString());

  // Store all currency data keyed by year
  const [allCurrencyData, setAllCurrencyData] = useState<Record<string, CurrencyRate[]>>({});

  // Memoized derived state for the currently selected year's data
  const currencyData = useMemo(() => allCurrencyData[currencyYear] || [], [allCurrencyData, currencyYear]);

  // Effect to load data for the selected year if it's not already in state
  useEffect(() => {
    if (!allCurrencyData[currencyYear]) {
      const savedData = localStorage.getItem(`appCurrencyData_${currencyYear}`);
      if (savedData) {
        setAllCurrencyData(prev => ({ ...prev, [currencyYear]: JSON.parse(savedData) }));
      }
    }
  }, [currencyYear]);

  useEffect(() => {
    // Only save to localStorage if the data for the year is an array (i.e., it has been loaded or set)
    try {
      if (Array.isArray(allCurrencyData[currencyYear])) {
        localStorage.setItem(`appCurrencyData_${currencyYear}`, JSON.stringify(allCurrencyData[currencyYear]));
      }
    } catch (error) {
      alert(`Could not save currency data for ${currencyYear}. Local storage may be full.`);
      console.error("Could not save currency data to localStorage", error);
    }
  }, [allCurrencyData, currencyYear]);

  const [currencyMasterHeaders, setCurrencyMasterHeaders] = useState<string[]>(() => {
    const savedHeaders = localStorage.getItem('appCurrencyMasterHeaders')
    return savedHeaders ? JSON.parse(savedHeaders) : []
  })
  
  useEffect(() => {
    try {
      localStorage.setItem('appCurrencyMasterHeaders', JSON.stringify(currencyMasterHeaders));
    } catch (error) {
      console.error("Could not save currencyMasterHeaders to localStorage", error);
    }
  }, [currencyMasterHeaders])

  const [errorLogs, setErrorLogs] = useState<ErrorLog[]>(() => {
    const savedLogs = localStorage.getItem('appErrorLogs')
    return savedLogs ? JSON.parse(savedLogs) : []
  })
  
  useEffect(() => {
    try {
      localStorage.setItem('appErrorLogs', JSON.stringify(errorLogs));
    } catch (error) {
      console.error("Could not save errorLogs to localStorage", error);
    }
  }, [errorLogs])

  const [uploadedData, setUploadedData] = useState<UploadedData>(() => {
    const savedData = localStorage.getItem('appUploadedData')
    return savedData ? JSON.parse(savedData) : {}
  })
  
  useEffect(() => {
    try {
      localStorage.setItem('appUploadedData', JSON.stringify(uploadedData));
    } catch (error) {
      console.error("Could not save uploadedData to localStorage", error);
    }
  }, [uploadedData])

  const [processingStatus, setProcessingStatus] = useState<Record<string, any>>(() => {
    const savedStatus = localStorage.getItem('appProcessingStatus')
    return savedStatus ? JSON.parse(savedStatus) : {}
  })
  
  useEffect(() => {
    try {
      localStorage.setItem('appProcessingStatus', JSON.stringify(processingStatus));
    } catch (error) {
      console.error("Could not save processingStatus to localStorage", error);
    }
  }, [processingStatus])

  const [editingItems, setEditingItems] = useState<Record<number | string, any>>({})

  const screens = useMemo(
    () => [
      { id: 'dashboard' as const, name: 'Dashboard', icon: BarChart3, path: '/' },
      { id: 'entity-master' as const, name: 'Entity Master', icon: Users, path: '/entity-master' },
      { id: 'group-coa' as const, name: 'Group Chart of Accounts', icon: Database, path: '/group-coa' },
      { id: 'currency-master' as const, name: 'Currency Master', icon: DollarSign, path: '/currency-master' },
      { id: 'local-coa' as const, name: 'Local CoA to Group Master', icon: FileText, path: '/local-coa' },
      { id: 'data-upload' as const, name: 'Data Upload', icon: Upload, path: '/data-upload' },
      { id: 'code-trigger' as const, name: 'Code Trigger', icon: Code, path: '/code-trigger' },
      { id: 'error-logs' as const, name: 'Error Logs', icon: AlertTriangle, path: '/error-logs' },
      { id: 'user-management' as const, name: 'User Management', icon: Shield, path: '/user-management' },
    ],
    [],
  )

  const hasPermission = (screenId: keyof PermissionMap, permission: keyof PermissionTriplet) => {
    if (!currentUser) return false
    if (currentUser.role === 'Admin') return true
    // @ts-ignore
    return currentUser.permissions?.[screenId]?.[permission] || false
  }

  const handleLogout = () => {
    logout()
  }

  const getDefaultPermissions = (role: string): PermissionMap => {
    const basePermissions: PermissionMap = {
      'entity-master': { view: false, edit: false, delete: false },
      'group-coa': { view: false, edit: false, delete: false },
      'currency-master': { view: false, edit: false, delete: false },
      'local-coa': { view: false, edit: false, delete: false },
      'data-upload': { view: false, edit: false, delete: false },
      'code-trigger': { view: false, edit: false, delete: false },
      'error-logs': { view: false, edit: false, delete: false },
      'user-management': { view: false, edit: false, delete: false },
    };

    switch (role) {
      case 'Admin':
        return {
          'entity-master': { view: true, edit: true, delete: true },
          'group-coa': { view: true, edit: true, delete: true },
          'currency-master': { view: true, edit: true, delete: true },
          'local-coa': { view: true, edit: true, delete: true },
          'data-upload': { view: true, edit: true, delete: false },
          'code-trigger': { view: true, edit: true, delete: false },
          'error-logs': { view: true, edit: false, delete: false },
          'user-management': { view: true, edit: true, delete: true },
        };
      case 'Finance Manager':
        return {
          ...basePermissions,
          'entity-master': { view: true, edit: true, delete: false },
          'group-coa': { view: true, edit: true, delete: false },
          'currency-master': { view: true, edit: true, delete: false },
          'local-coa': { view: true, edit: true, delete: false },
          'data-upload': { view: true, edit: true, delete: false },
          'code-trigger': { view: true, edit: true, delete: false },
          'error-logs': { view: true, edit: false, delete: false },
        };
      case 'Finance User':
        return {
          ...basePermissions,
          'entity-master': { view: true, edit: false, delete: false },
          'group-coa': { view: true, edit: false, delete: false },
          'currency-master': { view: true, edit: false, delete: false },
          'local-coa': { view: true, edit: false, delete: false },
          'data-upload': { view: true, edit: true, delete: false },
          'code-trigger': { view: true, edit: false, delete: false },
          'error-logs': { view: true, edit: false, delete: false },
        };
      default:
        return basePermissions;
    }
  };

  const addUser = (newUser: User) => {
    setUsers((prevUsers) => [...prevUsers, newUser]);
  };

  const updateUser = (updatedUser: User) => {
    setUsers((prevUsers) =>
      prevUsers.map((user) => (user.id === updatedUser.id ? updatedUser : user))
    );
  };

  const value: AppContextType = {
    currentUser,
    login,
    logout,
    hasPermission,
    users,
    setUsers,
    addUser,
    updateUser,
    getDefaultPermissions,
    entities,
    setEntities,
    fileHeaders,
    setFileHeaders,
    groupCoAData,
    setGroupCoAData,
    groupCoAHeaders,
    setGroupCoAHeaders,
    localCoAData,
    setLocalCoAData,
    currencyData,
    setCurrencyData: (data) => {
      setAllCurrencyData(prev => ({
        ...prev,
        [currencyYear]: Array.isArray(data) ? data : data(prev[currencyYear] || [])
      }));
    },
    currencyMasterHeaders,
    setCurrencyMasterHeaders,
    currencyYear,
    setCurrencyYear,
    errorLogs,
    setErrorLogs,
    uploadedData,
    setUploadedData,
    processingStatus,
    setProcessingStatus,
    editingItems,
    setEditingItems,
    screens,
    handleLogout,
    months: [
      { value: 0, label: 'January' },
      { value: 1, label: 'February' },
      { value: 2, label: 'March' },
      { value: 3, label: 'April' },
      { value: 4, label: 'May' },
      { value: 5, label: 'June' },
      { value: 6, label: 'July' },
      { value: 7, label: 'August' },
      { value: 8, label: 'September' },
      { value: 9, label: 'October' },
      { value: 10, label: 'November' },
      { value: 11, label: 'December' },
    ],
    years: [2023,2024, 2025, 2026],
  }


  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export const useApp = () => {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}