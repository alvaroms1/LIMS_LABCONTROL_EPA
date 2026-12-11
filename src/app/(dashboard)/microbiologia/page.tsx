import React from 'react'
import { ColonyCounterApp } from '@/modules/colony-counter/components/ColonyCounterApp'
import { getMicrobiologyBootstrapData } from './actions'

export const dynamic = 'force-dynamic'

export default async function MicrobiologiaPage() {
  const initialCatalogs = await getMicrobiologyBootstrapData()

  return <ColonyCounterApp initialCatalogs={initialCatalogs} />
}
