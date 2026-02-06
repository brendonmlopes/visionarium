export default function LoginPage() {
	return (
		<div className="relative min-h-screen overflow-hidden text-white">
			<div className="floating-orb -left-16 -top-10 absolute" />
			<div className="floating-orb small -right-10 top-16 absolute" />
			<div className="flow-ribbon left-4 top-6" />
			<div className="flow-ribbon secondary right-16 bottom-10" />
			<div className="flow-ribbon tertiary -left-8 bottom-24" />

			<div className="relative z-10 flex min-h-screen items-center justify-center px-6 py-10">
				<div className="w-full max-w-5xl grid gap-8 lg:grid-cols-[1.1fr_1fr]">
					<div className="flex flex-col justify-center gap-6">
						<div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs uppercase tracking-[0.2em] text-red-200/80">
							Visionarium
						</div>
						<h1 className="text-4xl font-semibold leading-tight md:text-5xl">
							Entre para continuar suas analises
						</h1>
						<p className="text-base text-slate-200/80">
							Acesse seus projetos com o mesmo fluxo visual do painel principal.
						</p>
						<div className="flex flex-wrap gap-3 text-sm text-slate-300/80">
							<span className="rounded-full border border-red-500/40 bg-red-500/10 px-3 py-1">Sessao protegida</span>
							<span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">Acesso rapido</span>
						</div>
					</div>

					<div className="glass-surface relative overflow-hidden rounded-3xl p-8">
						<div className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-red-500/20 blur-3xl" />
						<div className="absolute -left-8 bottom-0 h-24 w-24 rounded-full bg-white/10 blur-2xl" />
						<div className="relative flex flex-col gap-2">
							<h2 className="text-2xl font-semibold">Entrar</h2>
							<p className="text-sm text-slate-300">Use seu email para continuar.</p>
						</div>
						<form method="POST" className="relative mt-6 flex flex-col gap-5">
							<label className="flex flex-col gap-2 text-sm text-slate-200">
								Email
								<input
									type="email"
									required
									placeholder="voce@studio.com"
									className="h-12 rounded-xl border border-white/10 bg-black/40 px-4 text-white placeholder:text-slate-500 outline-none transition focus:border-red-400/60 focus:ring-2 focus:ring-red-500/20"
								/>
							</label>
							<label className="flex flex-col gap-2 text-sm text-slate-200">
								Senha
								<input
									type="password"
									required
									placeholder="••••••••"
									className="h-12 rounded-xl border border-white/10 bg-black/40 px-4 text-white placeholder:text-slate-500 outline-none transition focus:border-red-400/60 focus:ring-2 focus:ring-red-500/20"
								/>
							</label>
							<div className="flex items-center justify-between text-xs text-slate-400">
								<label className="flex items-center gap-2">
									<input type="checkbox" className="h-4 w-4 rounded border-white/20 bg-transparent text-red-500" />
									Manter conectado
								</label>
								<button type="button" className="text-red-200 hover:text-red-100">
									Esqueceu a senha?
								</button>
							</div>
							<button
								type="submit"
								className="h-12 rounded-xl bg-red-500 text-sm font-semibold text-white transition hover:bg-red-400"
							>
								Continuar
							</button>
							<p className="text-center text-xs text-slate-400">
								Nao tem conta? <span className="text-red-200">Solicite acesso</span>
							</p>
						</form>
					</div>
				</div>
			</div>
		</div>
	)
}
