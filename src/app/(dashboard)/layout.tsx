import Header from "@/components/Header";
import Sidebar from "@/components/Sidebar";
import DashboardShellBackground from "@/components/DashboardShellBackground";
import { createClient } from '@/utils/supabase/server';
import { UserRoleProvider } from '@/contexts/UserRoleContext';

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  let actualRole = 'operador';
  if (user) {
    const { data: profile } = await supabase
      .from('usuarios')
      .select('rol')
      .eq('id', user.id)
      .single();
    if (profile) actualRole = profile.rol.toLowerCase();
  }

  const effectiveRole = actualRole;

  return (
    <UserRoleProvider actualRole={actualRole} effectiveRole={effectiveRole} isSimulating={false}>
      <DashboardShellBackground>
        {/* HEADER — always fixed at top */}
        <div className="print:hidden">
          <Header actualRole={actualRole} isSimulating={false} />
        </div>
        
        {/* SIDEBAR — always fixed at left */}
        <div className="print:hidden">
          <Sidebar />
        </div>
        
        {/* MAIN CONTENT — offset from sidebar+header */}
        <main
          style={{
            paddingTop: '4rem',
            paddingLeft: '5.75rem',
            minHeight: '100vh',
            boxSizing: 'border-box'
          }}
          className="print:pl-0 print:pt-0"
        >
          <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }} className="print:p-0">
            {children}
          </div>
        </main>
      </DashboardShellBackground>
    </UserRoleProvider>
  );
}
