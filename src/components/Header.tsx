import React from 'react';
import LogoutButton from './LogoutButton';
import { createClient } from '@/utils/supabase/server';
import UserProfileHeader from './UserProfileHeader';
import HeaderNavControls from './navigation/HeaderNavControls';
import HeaderBrandTitle from './HeaderBrandTitle';

interface HeaderProps {
  actualRole?: string;
  isSimulating?: boolean;
}

export default async function Header({ actualRole: layoutRole }: HeaderProps) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  let profile = null;
  if (user) {
    const { data } = await supabase
      .from('usuarios')
      .select('nombre_completo, rol, avatar_url')
      .eq('id', user.id)
      .single();
    profile = data;
  }

  const nombreCompleto = profile?.nombre_completo || 'Usuario LIMS';
  const rol = profile?.rol || 'operador';
  const avatarUrl = profile?.avatar_url || null;

  const currentRole = layoutRole || rol;

  return (
      <header
        className="backdrop-blur-md bg-surface/80 border-b border-outline-variant/30 shadow-sm"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: '4rem',
          zIndex: 40,
          display: 'flex',
          alignItems: 'center',
        }}
      >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          width: '100%',
          height: '100%',
          paddingLeft: '6.75rem',
          paddingRight: '1.5rem',
        }}
      >
        <div className="flex items-center gap-4">
          <HeaderBrandTitle />
          <HeaderNavControls />
        </div>
        <div className="flex items-center gap-unit-md">
          <UserProfileHeader 
            nombreCompleto={nombreCompleto} 
            rol={currentRole} 
            initialAvatarUrl={avatarUrl} 
          />
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
