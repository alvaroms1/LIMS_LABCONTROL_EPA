'use client'

import React, { createContext, useContext, ReactNode } from 'react'

interface UserRoleContextProps {
  actualRole: string
  effectiveRole: string
  isSimulating: boolean
}

const UserRoleContext = createContext<UserRoleContextProps>({
  actualRole: 'operador',
  effectiveRole: 'operador',
  isSimulating: false,
})

export const UserRoleProvider = ({
  children,
  actualRole,
  effectiveRole,
  isSimulating
}: {
  children: ReactNode
  actualRole: string
  effectiveRole: string
  isSimulating: boolean
}) => {
  return (
    <UserRoleContext.Provider value={{ actualRole, effectiveRole, isSimulating }}>
      {children}
    </UserRoleContext.Provider>
  )
}

export const useRoleContext = () => useContext(UserRoleContext)
