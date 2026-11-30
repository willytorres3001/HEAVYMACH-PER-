"use client"
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts"
export default function Chart({ series }: { series: { label: string; value: number }[] }) {
  return <div style={{ height: 270, minWidth: 0 }} aria-hidden="true">
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <BarChart data={series} margin={{ left: -18, right: 12, top: 8, bottom: 28 }}>
        <CartesianGrid vertical={false} stroke="#dde1e6" /><XAxis dataKey="label" tick={false} /><YAxis allowDecimals={false} fontSize={11} />
        <Tooltip /><Bar dataKey="value" name="Solicitudes" fill="#F5B301" radius={[3, 3, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  </div>
}
