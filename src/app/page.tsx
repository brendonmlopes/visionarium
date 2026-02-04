"use client"

import Sidebar from "!/Sidebar"
import { ArrowUpRight, ShieldCheck, Sparkles, Zap } from "lucide-react"

const models = [
	{
		title: "Body Pose",
		description: "Skeleton tracking tuned for real-time motion and quick posture reads.",
		href: "/engines/bodypose/index.html",
		pills: ["Realtime", "Skeleton", "Lightweight"],
		accent: "from-red-500/70 via-red-400/50 to-transparent",
	},
	{
		title: "YOLO",
		description: "High-accuracy detection with confident bounding boxes and crisp overlays.",
		href: "/yolo",
		pills: ["Detection", "Multi-class", "High recall"],
		accent: "from-red-400/70 via-rose-400/60 to-transparent",
	},
]

export default function Home() {
	return (
		<div className="flex min-h-screen text-white">
			<Sidebar />

			<div className="relative flex-1 overflow-hidden">
				<div className="floating-orb -left-16 -top-10 absolute" />
				<div className="floating-orb small -right-10 top-16 absolute" />
				<div className="flow-ribbon left-4 top-6" />
				<div className="flow-ribbon secondary right-16 bottom-10" />
				<div className="flow-ribbon tertiary -left-8 bottom-24" />

				<main className="relative z-10 mx-auto max-w-6xl px-6 py-10 md:px-12 md:py-14">
					<section className="flex flex-col gap-8">
						<div className="flex flex-wrap items-start justify-between gap-6">
							<div className="space-y-4">
								<div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs uppercase tracking-[0.2em] text-red-200/80">
									<Sparkles className="h-4 w-4 text-red-300" />
									Visionarium Models
								</div>
								<div className="space-y-3">
									<h1 className="text-4xl font-semibold leading-tight md:text-5xl">
										Flow through vision in <span className="text-red-400">red + black</span>
									</h1>
									<p className="max-w-2xl text-lg text-slate-200/80">
										A modern control room for rapid model switching. Pick a stream and watch the overlays glide with depth, contrast, and motion.
									</p>
								</div>
								<div className="flex flex-wrap gap-3 text-sm text-slate-300/80">
									<span className="rounded-full border border-red-500/40 bg-red-500/10 px-3 py-1">Live computer vision</span>
									<span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">Red &amp; black aesthetic</span>
									<span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">Hover animations</span>
								</div>
							</div>

							<div className="glass-surface relative w-full max-w-xs overflow-hidden rounded-3xl p-5">
								<div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-red-500/20 blur-3xl" />
								<div className="absolute -left-8 bottom-0 h-24 w-24 rounded-full bg-white/10 blur-2xl" />
								<div className="relative flex items-center justify-between">
									<div className="space-y-1">
										<p className="text-xs uppercase tracking-[0.3em] text-slate-300/70">Status</p>
										<p className="flex items-center gap-2 text-lg font-semibold">
											<ShieldCheck className="h-5 w-5 text-red-300" /> Ready to stream
										</p>
									</div>
									<Zap className="h-10 w-10 text-red-400" />
								</div>
								<div className="mt-4 h-[1px] w-full bg-gradient-to-r from-transparent via-white/20 to-transparent" />
								<p className="mt-4 text-sm text-slate-300/80">
									Switch engines instantly with smooth transitions and layered depth effects.
								</p>
							</div>
						</div>

						<div className="grid gap-6 md:grid-cols-2">
							{models.map((model) => (
								<a
									key={model.title}
									href={model.href}
									className="group relative overflow-hidden rounded-3xl border border-white/10 bg-white/5 p-6 shadow-[0_20px_80px_rgba(0,0,0,0.35)] lift sheen"
								>
									<div
										className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${model.accent} opacity-60 blur-3xl transition duration-700 group-hover:scale-110`}
									/>
									<span className="shine" />
									<div className="relative flex items-start justify-between gap-3">
										<div className="space-y-2">
											<p className="text-xs uppercase tracking-[0.2em] text-red-200/80">Engine</p>
											<h2 className="text-3xl font-semibold">{model.title}</h2>
											<p className="text-sm text-slate-200/80">{model.description}</p>
										</div>
										<div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/10 text-red-200 transition duration-500 group-hover:border-red-400/60 group-hover:bg-red-500/10 group-hover:text-red-100">
											<ArrowUpRight className="h-5 w-5" />
										</div>
									</div>
									<div className="relative mt-5 flex flex-wrap gap-2">
										{model.pills.map((pill) => (
											<span
												key={pill}
												className="rounded-full border border-white/10 bg-black/20 px-3 py-1 text-xs text-slate-200/80 transition duration-300 group-hover:border-red-400/50 group-hover:bg-red-500/10 group-hover:text-red-100"
											>
												{pill}
											</span>
										))}
									</div>
									<div className="relative mt-6 flex items-center gap-2 text-sm text-red-200 transition-all duration-500 group-hover:gap-3">
										<span className="h-[1px] w-8 bg-gradient-to-r from-transparent via-red-300/70 to-red-300 group-hover:w-12 group-hover:from-red-300/30" />
										<span>Launch</span>
										<ArrowUpRight className="h-4 w-4" />
									</div>
								</a>
							))}
						</div>
					</section>
				</main>
			</div>
		</div>
	)
}
