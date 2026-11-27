'use client'

import React from 'react'

interface ConfirmActionFormProps extends React.FormHTMLAttributes<HTMLFormElement> {
  children: React.ReactNode
}

export default function ConfirmActionForm({ children, onSubmit, ...props }: ConfirmActionFormProps) {
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    if (!window.confirm("¿Está seguro de que desea guardar la información registrada?")) {
      e.preventDefault()
      return
    }
    if (onSubmit) {
      (onSubmit as any)(e)
    }
  }

  return (
    <form onSubmit={handleSubmit} {...props}>
      {children}
    </form>
  )
}
