'use client'

import { useState } from 'react'
import { updateRole } from './actions'

interface RoleSelectorProps {
  userId: string
  currentRole: string
}

export default function RoleSelector({ userId, currentRole }: RoleSelectorProps) {
  const [role, setRole] = useState(currentRole)
  const [isUpdating, setIsUpdating] = useState(false)

  const handleChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newRole = e.target.value
    
    if (!window.confirm("¿Está seguro de que desea guardar la información registrada?")) {
      e.target.value = role // Revert
      return
    }

    setIsUpdating(true)
    try {
      const res = await updateRole(userId, newRole)
      if (res.success) {
        setRole(newRole)
      } else {
        alert('Error al actualizar el rol: ' + res.error)
        e.target.value = role // Revert
      }
    } catch (err: any) {
      alert('Error de red: ' + err.message)
      e.target.value = role // Revert
    } finally {
      setIsUpdating(false)
    }
  }

  return (
    <div className="relative flex items-center">
      <select
        value={role}
        onChange={handleChange}
        disabled={isUpdating}
        className={`bg-surface border border-outline-variant rounded-md px-3 py-1.5 text-body-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200 cursor-pointer ${
          isUpdating ? 'opacity-50 cursor-wait' : ''
        }`}
      >
        <option value="supervisor">Supervisor</option>
        <option value="analista">Analista</option>
        <option value="coordinador">Coordinador</option>
        <option value="admin">Admin</option>
        <option value="invitado">Invitado</option>
        <option value="director">Director</option>
      </select>
      {isUpdating && (
        <span className="absolute right-8 flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
          <span className="relative inline-flex rounded-full h-3 w-3 bg-primary"></span>
        </span>
      )}
    </div>
  )
}
