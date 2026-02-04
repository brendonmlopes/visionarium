"use client"

import { type ComponentType, useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { House, LogIn, MoveLeft, PanelLeft, PanelRightClose } from "lucide-react"

type NavItem = {
	label: string
	icon: ComponentType<{ className?: string }>
	action: () => void
}

export default function Sidebar() {
	const router = useRouter()
	const [collapsed, setCollapsed] = useState(true)
	const railWidth = collapsed ? "w-[86px]" : "w-[280px]"

	useEffect(() => {
		const handleResize = () => {
			if (window.innerWidth < 1024) {
				setCollapsed(true)
			} else {
				setCollapsed(false)
			}
		}

		window.addEventListener("resize", handleResize)
		handleResize()

		return () => window.removeEventListener("resize", handleResize)
	}, [])

	const navItems: NavItem[] = useMemo(
		() => [
			{
				label: "Início",
				icon: House,
				action: () => router.push("/"),
			},
			{
				label: "Entrar",
				icon: LogIn,
				action: () => router.push("/auth"),
			},
			{
				label: "Voltar",
				icon: MoveLeft,
				action: () => router.back(),
			},
		],
		[router]
	)

	return (
		<div className={`relative flex h-screen flex-col border-r border-white/10 bg-[#070508]/90 text-white glass-surface ${railWidth}`}>
			<div className="flow-ribbon absolute -left-10 top-10" />
			<div className="flow-ribbon secondary absolute right-0 bottom-32" />
			<div className="absolute inset-0 bg-gradient-to-b from-white/5 via-transparent to-black/40" />

			<div className="relative flex h-full flex-col gap-6 px-4 py-7">
				<div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
					<div className={`transition-all duration-500 ${collapsed ? "translate-x-[-12px] opacity-0" : "opacity-100"}`}>
						<p className="text-xs uppercase tracking-[0.24em] text-red-200/80">Visionarium</p>
						<p className="text-xl font-semibold">CV Flowroom</p>
					</div>
					<button
						type="button"
						onClick={() => setCollapsed((prev) => !prev)}
						className="group relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-white/5 text-slate-100 transition duration-300 hover:border-red-400/60 hover:bg-red-500/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#070508]"
					>
						<span className="shine" />
						{collapsed ? <PanelLeft className="h-5 w-5" /> : <PanelRightClose className="h-5 w-5" />}
					</button>
				</div>

				<div className="h-[1px] w-full bg-gradient-to-r from-transparent via-white/15 to-transparent" />

				<nav className="flex flex-1 flex-col gap-3">
					{navItems.map((item) => (
						<button
							key={item.label}
							type="button"
							onClick={item.action}
							className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/5 px-3 py-3 text-left text-sm text-slate-100 transition duration-500 hover:border-red-400/60 hover:bg-red-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#070508]"
						>
							<span className="shine" />
							<div className="flex items-center gap-3">
								<div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-black/30 text-red-100 transition duration-500 group-hover:border-red-400/60 group-hover:bg-red-500/10">
									<item.icon className="h-5 w-5" />
								</div>
								<span className={`text-base font-medium transition-all duration-500 ${collapsed ? "opacity-0" : "opacity-100"}`}>
									{item.label}
								</span>
							</div>
						</button>
					))}
				</nav>

				<div className={`glass-surface relative rounded-2xl p-4 transition-all duration-500 ${collapsed ? "opacity-0" : "opacity-100"}`}>
					<div className="absolute -left-6 -top-8 h-20 w-20 rounded-full bg-red-500/15 blur-2xl" />
					<p className="text-sm text-slate-200">Misture modelos, teste fluxos e permaneça no ritmo com contrastes fortes e animações fluidas.</p>
				</div>
			</div>
		</div>
	)
}
