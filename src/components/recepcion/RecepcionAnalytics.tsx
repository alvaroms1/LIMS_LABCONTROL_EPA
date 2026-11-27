"use client";

import React, { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell
} from 'recharts';

interface Muestra {
  id: string;
  codigo_interno: string;
  estado: string;
  metricas?: Record<string, any>;
  estaciones_monitoreo?: { tipo_matriz: string } | null;
}

interface RecepcionAnalyticsProps {
  muestras: Muestra[];
}

export default function RecepcionAnalytics({ muestras }: RecepcionAnalyticsProps) {
  const stats = useMemo(() => {
    const total = muestras.length;
    const pendientes = muestras.filter(m => m.estado === 'ingresada').length;
    const recibidas = muestras.filter(m => m.estado !== 'ingresada' && m.estado !== 'rechazada').length;
    const rechazadas = muestras.filter(m => m.estado === 'rechazada').length;

    // Con desviaciones térmicas (> 6°C) o veredicto de desviación
    const conDesviacion = muestras.filter(m => {
      const rec = m.metricas?.recepcion;
      if (!rec) return false;
      return rec.veredicto === 'aceptada_con_desviacion' || Number(rec.temperatura) > 6;
    }).length;

    // Calcular temperatura promedio de muestras recibidas
    const temps = muestras
      .map(m => m.metricas?.recepcion?.temperatura)
      .filter((t): t is number => typeof t === 'number' && !isNaN(t));

    const tempPromedio = temps.length > 0 
      ? (temps.reduce((acc, curr) => acc + curr, 0) / temps.length).toFixed(1)
      : null;

    // Distribución por matriz
    const matrizCount: Record<string, number> = {};
    muestras.forEach(m => {
      const mat = m.estaciones_monitoreo?.tipo_matriz || 'Sin Matriz';
      matrizCount[mat] = (matrizCount[mat] || 0) + 1;
    });

    const matrizData = Object.entries(matrizCount).map(([name, cantidad]) => ({
      name,
      cantidad
    }));

    // Distribución térmica de muestras recibidas
    let tempOptima = 0; // <= 4°C
    let tempAceptable = 0; // 4.1°C - 6°C
    let tempDesviada = 0; // > 6°C

    temps.forEach(t => {
      if (t <= 4) tempOptima++;
      else if (t <= 6) tempAceptable++;
      else tempDesviada++;
    });

    const termicaData = [
      { rango: 'Óptima (≤4°C)', cantidad: tempOptima, color: '#059669' },
      { rango: 'Aceptable (4-6°C)', cantidad: tempAceptable, color: '#3B82F6' },
      { rango: 'Desviación (>6°C)', cantidad: tempDesviada, color: '#F59E0B' }
    ];

    return {
      total,
      pendientes,
      recibidas,
      rechazadas,
      conDesviacion,
      tempPromedio,
      matrizData,
      termicaData
    };
  }, [muestras]);

  return (
    <div className="space-y-6">
      {/* Tarjetas KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Pendientes */}
        <div className="bg-surface-container-lowest/80 backdrop-blur-md p-5 rounded-2xl border border-outline-variant/30 shadow-sm relative overflow-hidden transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                Pendientes de Ingreso
              </p>
              <h3 className="text-3xl font-extrabold text-amber-600 mt-1">
                {stats.pendientes}
              </h3>
            </div>
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-600">
              <span className="material-symbols-outlined text-[28px]">pending_actions</span>
            </div>
          </div>
          <div className="mt-3 text-xs text-on-surface-variant flex items-center gap-1">
            <span className="font-semibold text-amber-600">{stats.total > 0 ? Math.round((stats.pendientes / stats.total) * 100) : 0}%</span> del total en espera de recepción
          </div>
        </div>

        {/* Card 2: Recibidas */}
        <div className="bg-surface-container-lowest/80 backdrop-blur-md p-5 rounded-2xl border border-outline-variant/30 shadow-sm relative overflow-hidden transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                Recibidas en Lab
              </p>
              <h3 className="text-3xl font-extrabold text-primary mt-1">
                {stats.recibidas}
              </h3>
            </div>
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
              <span className="material-symbols-outlined text-[28px]">inventory</span>
            </div>
          </div>
          <div className="mt-3 text-xs text-on-surface-variant flex items-center gap-1">
            <span className="font-semibold text-primary">{stats.total > 0 ? Math.round((stats.recibidas / stats.total) * 100) : 0}%</span> ingresadas y listas para análisis
          </div>
        </div>

        {/* Card 3: Temperatura Promedio */}
        <div className="bg-surface-container-lowest/80 backdrop-blur-md p-5 rounded-2xl border border-outline-variant/30 shadow-sm relative overflow-hidden transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                Temp. Promedio Llegada
              </p>
              <h3 className="text-3xl font-extrabold text-blue-600 mt-1">
                {stats.tempPromedio ? `${stats.tempPromedio}°C` : 'N/A'}
              </h3>
            </div>
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-600">
              <span className="material-symbols-outlined text-[28px]">thermostat</span>
            </div>
          </div>
          <div className="mt-3 text-xs text-on-surface-variant flex items-center gap-1">
            {stats.tempPromedio && Number(stats.tempPromedio) <= 6 ? (
              <span className="text-emerald-600 font-semibold flex items-center gap-0.5">
                <span className="material-symbols-outlined text-[14px]">check_circle</span> Rango óptimo refrigerado
              </span>
            ) : stats.tempPromedio ? (
              <span className="text-amber-600 font-semibold flex items-center gap-0.5">
                <span className="material-symbols-outlined text-[14px]">warning</span> Supera límite recomendado (≤6°C)
              </span>
            ) : (
              <span>Sin registros térmicos aún</span>
            )}
          </div>
        </div>

        {/* Card 4: Desviaciones / Observaciones */}
        <div className="bg-surface-container-lowest/80 backdrop-blur-md p-5 rounded-2xl border border-outline-variant/30 shadow-sm relative overflow-hidden transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                Con Desviación / Observación
              </p>
              <h3 className="text-3xl font-extrabold text-purple-600 mt-1">
                {stats.conDesviacion}
              </h3>
            </div>
            <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-600">
              <span className="material-symbols-outlined text-[28px]">rule</span>
            </div>
          </div>
          <div className="mt-3 text-xs text-on-surface-variant flex items-center gap-1">
            <span className="font-semibold text-purple-600">{stats.rechazadas}</span> muestras rechazadas formalmente
          </div>
        </div>
      </div>

      {/* Gráficos Analíticos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Gráfico 1: Control Térmico */}
        <div className="bg-surface-container-lowest/80 backdrop-blur-md p-6 rounded-2xl border border-outline-variant/30 shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-outline-variant/30 mb-4">
            <div>
              <h4 className="font-bold text-on-surface text-base flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">ac_unit</span>
                Control Térmico de Llegada al Laboratorio
              </h4>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Monitoreo de cadena de frío según normativa ISO 17025
              </p>
            </div>
          </div>
          <div style={{ width: '100%', height: 220 }}>
            <ResponsiveContainer>
              <BarChart data={stats.termicaData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-outline-variant)" opacity={0.3} />
                <XAxis dataKey="rango" axisLine={false} tickLine={false} tick={{ fill: 'var(--color-on-surface-variant)', fontSize: 11 }} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: 'var(--color-on-surface-variant)', fontSize: 11 }} />
                <Tooltip
                  cursor={{ fill: 'var(--color-surface-container-high)', opacity: 0.2 }}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid var(--color-outline-variant)',
                    backgroundColor: 'var(--color-surface-container-lowest)',
                    fontSize: '12px'
                  }}
                />
                <Bar dataKey="cantidad" radius={[6, 6, 0, 0]}>
                  {stats.termicaData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Gráfico 2: Muestras por Matriz */}
        <div className="bg-surface-container-lowest/80 backdrop-blur-md p-6 rounded-2xl border border-outline-variant/30 shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-outline-variant/30 mb-4">
            <div>
              <h4 className="font-bold text-on-surface text-base flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">water_drop</span>
                Distribución de Muestras por Matriz
              </h4>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Volumen recibido por tipo de matriz ambiental
              </p>
            </div>
          </div>
          <div style={{ width: '100%', height: 220 }}>
            {stats.matrizData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-on-surface-variant">
                No hay datos de matriz disponibles
              </div>
            ) : (
              <ResponsiveContainer>
                <BarChart data={stats.matrizData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-outline-variant)" opacity={0.3} />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'var(--color-on-surface-variant)', fontSize: 11 }} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: 'var(--color-on-surface-variant)', fontSize: 11 }} />
                  <Tooltip
                    cursor={{ fill: 'var(--color-surface-container-high)', opacity: 0.2 }}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid var(--color-outline-variant)',
                      backgroundColor: 'var(--color-surface-container-lowest)',
                      fontSize: '12px'
                    }}
                  />
                  <Bar dataKey="cantidad" fill="#059669" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
