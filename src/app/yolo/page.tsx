"use client"

import Sidebar from "!/Sidebar"
import Image from "next/image"
import VideoHomography from "!/VideoHomography"
import {useEffect, useMemo, useRef, useState} from "react"

type Point = {x: number; y: number}

type VideoMeta = {width: number; height: number}

type CvSize = {width: number; height: number}

type CvMat = {delete: () => void}

type CvApi = {
	matFromArray: (rows: number, cols: number, type: number, array: number[]) => CvMat
	getPerspectiveTransform: (src: CvMat, dst: CvMat) => CvMat
	warpPerspective: (src: CvMat, dst: CvMat, m: CvMat, size: CvSize) => void
	imread: (canvas: HTMLCanvasElement) => CvMat
	imshow: (canvas: HTMLCanvasElement, mat: CvMat) => void
	Mat: new () => CvMat
	Size: new (width: number, height: number) => CvSize
	CV_32FC2: number
}

const orderPoints = (points: Point[]) => {
	if (points.length !== 4) {
		return points
	}
	const center = points.reduce(
		(acc, point) => ({x: acc.x + point.x / 4, y: acc.y + point.y / 4}),
		{x: 0, y: 0},
	)
	const sorted = [...points].sort((a, b) => {
		const angleA = Math.atan2(a.y - center.y, a.x - center.x)
		const angleB = Math.atan2(b.y - center.y, b.x - center.x)
		return angleA - angleB
	})
	const sums = sorted.map((point) => point.x + point.y)
	const startIndex = sums.indexOf(Math.min(...sums))
	const rotated = [...sorted.slice(startIndex), ...sorted.slice(0, startIndex)]
	const signedArea = rotated.reduce((acc, point, index) => {
		const next = rotated[(index + 1) % rotated.length]
		return acc + point.x * next.y - next.x * point.y
	}, 0)
	if (signedArea < 0) {
		const [first, ...rest] = rotated
		return [first, ...rest.reverse()]
	}
	return rotated
}

const pointsEqual = (a: Point[], b: Point[]) => {
	if (a.length !== b.length) {
		return false
	}
	return a.every((point, index) => point.x === b[index].x && point.y === b[index].y)
}

const polygonArea = (points: Point[]) => {
	if (points.length < 3) {
		return 0
	}
	let sum = 0
	for (let i = 0; i < points.length; i += 1) {
		const next = points[(i + 1) % points.length]
		sum += points[i].x * next.y - next.x * points[i].y
	}
	return Math.abs(sum) / 2
}

export default function Yolo(){
	const [videoSrc, setVideoSrc] = useState<string | null>(null)
	const [videoFile, setVideoFile] = useState<File | null>(null)
	const [points, setPoints] = useState<Point[]>([])
	const [videoMeta, setVideoMeta] = useState<VideoMeta | null>(null)
	const [isHeatmapProcessing, setIsHeatmapProcessing] = useState(false)
	const [heatmapUrl, setHeatmapUrl] = useState<string | null>(null)
	const [previewUrl, setPreviewUrl] = useState<string | null>(null)
	const [previewError, setPreviewError] = useState<string | null>(null)
	const [isPreviewLoading, setIsPreviewLoading] = useState(false)
	const [palette, setPalette] = useState("red")
	const [outputSize, setOutputSize] = useState(500)
	const [stride, setStride] = useState(1)
	const [progressInfo, setProgressInfo] = useState<{status: string; percent: number; processed: number; total: number; note?: string} | null>(null)
	const [jobId, setJobId] = useState<string | null>(null)
	const [history, setHistory] = useState<Array<{id: string; url: string; palette: string; outputSize: number; stride: number; createdAt: string}>>([])
	const [error, setError] = useState<string | null>(null)
	const videoRef = useRef<HTMLVideoElement | null>(null)
	const openCvPromiseRef = useRef<Promise<void> | null>(null)

	const orderedPoints = useMemo(() => orderPoints(points), [points])
	const pointsReordered = useMemo(() => points.length === 4 && !pointsEqual(points, orderedPoints), [points, orderedPoints])
	const areaWarning = useMemo(() => {
		if (!videoMeta || orderedPoints.length !== 4) {
			return null
		}
		const area = polygonArea(orderedPoints)
		const threshold = videoMeta.width * videoMeta.height * 0.02
		return area < threshold ? "A area selecionada parece pequena. Revise os pontos para evitar distorcoes." : null
	}, [orderedPoints, videoMeta])
	
	const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0]
		if (!file) {
			return
		}
		if (videoSrc) {
			URL.revokeObjectURL(videoSrc)
		}
		if (heatmapUrl) {
			URL.revokeObjectURL(heatmapUrl)
		}
		if (history.length > 0) {
			history.forEach((item) => URL.revokeObjectURL(item.url))
		}
		const fileURL = URL.createObjectURL(file)
		setVideoSrc(fileURL)
		setVideoFile(file)
		setHeatmapUrl(null)
		setPreviewUrl(null)
		setPoints([])
		setError(null)
		setVideoMeta(null)
		setProgressInfo(null)
		setJobId(null)
		setHistory([])
	}

	const loadOpenCv = () => {
		if (openCvPromiseRef.current) {
			return openCvPromiseRef.current
		}
		openCvPromiseRef.current = new Promise((resolve, reject) => {
			const existing = document.querySelector("script[data-opencv]") as HTMLScriptElement | null
			if (existing) {
				const cv = (window as typeof window & {cv?: {onRuntimeInitialized?: () => void; Mat?: unknown}}).cv
				if (cv?.Mat) {
					resolve()
					return
				}
				existing.addEventListener("load", () => {
					const loaded = (window as typeof window & {cv?: {onRuntimeInitialized?: () => void; Mat?: unknown}}).cv
					if (!loaded) {
						reject(new Error("OpenCV nao esta disponivel."))
						return
					}
					if (loaded.Mat) {
						resolve()
						return
					}
					loaded.onRuntimeInitialized = () => resolve()
				})
				existing.addEventListener("error", () => reject(new Error("Falha ao carregar OpenCV.")))
				return
			}
			const script = document.createElement("script")
			script.src = "https://docs.opencv.org/4.x/opencv.js"
			script.async = true
			script.dataset.opencv = "true"
			script.onload = () => {
				const cv = (window as typeof window & {cv?: {onRuntimeInitialized?: () => void; Mat?: unknown}}).cv
				if (!cv) {
					reject(new Error("OpenCV nao esta disponivel."))
					return
				}
				if (cv.Mat) {
					resolve()
					return
				}
				cv.onRuntimeInitialized = () => resolve()
			}
			script.onerror = () => reject(new Error("Falha ao carregar OpenCV."))
			document.body.appendChild(script)
		})
		return openCvPromiseRef.current
	}

	const handlePreview = async () => {
		if (!videoRef.current || !videoMeta) {
			setPreviewError("Selecione um vídeo antes de gerar o preview.")
			return
		}
		if (orderedPoints.length !== 4) {
			setPreviewError("Escolha exatamente 4 pontos no vídeo.")
			return
		}
		setPreviewError(null)
		setIsPreviewLoading(true)
		try {
			await loadOpenCv()
			const cv = (window as typeof window & {cv?: CvApi}).cv
			if (!cv) {
				throw new Error("OpenCV nao esta disponivel.")
			}
			const inputCanvas = document.createElement("canvas")
			inputCanvas.width = videoMeta.width
			inputCanvas.height = videoMeta.height
			const inputContext = inputCanvas.getContext("2d", {willReadFrequently: true})
			if (!inputContext || !videoRef.current) {
				throw new Error("Nao foi possivel preparar o preview.")
			}
			inputContext.drawImage(videoRef.current, 0, 0, videoMeta.width, videoMeta.height)
			const srcPoints = orderedPoints.flatMap((point) => [point.x, point.y])
			const dstPoints = [0, 0, outputSize - 1, 0, outputSize - 1, outputSize - 1, 0, outputSize - 1]
			const srcMat = cv.matFromArray(4, 1, cv.CV_32FC2, srcPoints)
			const dstMat = cv.matFromArray(4, 1, cv.CV_32FC2, dstPoints)
			const homography = cv.getPerspectiveTransform(srcMat, dstMat)
			const frame = cv.imread(inputCanvas)
			const warped = new cv.Mat()
			cv.warpPerspective(frame, warped, homography, new cv.Size(outputSize, outputSize))
			const outputCanvas = document.createElement("canvas")
			outputCanvas.width = outputSize
			outputCanvas.height = outputSize
			cv.imshow(outputCanvas, warped)
			frame.delete()
			warped.delete()
			srcMat.delete()
			dstMat.delete()
			homography.delete()
			const dataUrl = outputCanvas.toDataURL("image/png")
			setPreviewUrl(dataUrl)
		} catch (err) {
			const message = err instanceof Error ? err.message : "Falha ao gerar preview."
			setPreviewError(message)
		} finally {
			setIsPreviewLoading(false)
		}
	}

	const handleHeatmap = async () => {
		if (!videoFile || !videoMeta) {
			setError("Selecione um vídeo antes de processar.")
			return
		}
		if (orderedPoints.length !== 4) {
			setError("Escolha exatamente 4 pontos no vídeo.")
			return
		}
		setError(null)
		setIsHeatmapProcessing(true)
		const nextJobId = crypto.randomUUID ? crypto.randomUUID() : String(Date.now())
		setJobId(nextJobId)
		setProgressInfo({status: "iniciando", percent: 0, processed: 0, total: 0})
		const controller = new AbortController()
		const timeout = setTimeout(() => controller.abort(), 10 * 60 * 1000)
		try {
			const payload = new FormData()
			payload.append("video", videoFile)
			payload.append("points", JSON.stringify(orderedPoints))
			payload.append("width", String(videoMeta.width))
			payload.append("height", String(videoMeta.height))
			payload.append("outputSize", String(outputSize))
			payload.append("palette", palette)
			payload.append("stride", String(stride))
			payload.append("jobId", nextJobId)
			const response = await fetch("/api/yolo/heatmap", {
				method: "POST",
				body: payload,
				signal: controller.signal,
			})
			if (!response.ok) {
				const text = await response.text()
				throw new Error(text || "Falha ao gerar o heatmap.")
			}
			const blob = await response.blob()
			if (blob.size === 0) {
				throw new Error("Nenhum dado retornado do servidor.")
			}
			setProgressInfo({status: "done", percent: 100, processed: progressInfo?.processed ?? 0, total: progressInfo?.total ?? 0})
			if (heatmapUrl) {
				URL.revokeObjectURL(heatmapUrl)
			}
			const nextUrl = URL.createObjectURL(blob)
			setHeatmapUrl(nextUrl)
			setHistory((prev) => {
				const next = [{
					id: nextJobId,
					url: nextUrl,
					palette,
					outputSize,
					stride,
					createdAt: new Date().toLocaleString(),
				}, ...prev]
				if (next.length > 5) {
					const removed = next.slice(5)
					removed.forEach((item) => URL.revokeObjectURL(item.url))
					return next.slice(0, 5)
				}
				return next
			})
		} catch (err) {
			const message = err instanceof Error ? err.message : "Falha ao gerar o heatmap."
			if (err instanceof DOMException && err.name === "AbortError") {
				setError("Processamento demorou demais e foi cancelado.")
				return
			}
			setError(message)
		} finally {
			clearTimeout(timeout)
			setIsHeatmapProcessing(false)
		}
	}

	useEffect(() => {
		if (!isHeatmapProcessing || !jobId) {
			return
		}
		let active = true
		const poll = async () => {
			try {
				const response = await fetch(`/api/yolo/heatmap/progress?id=${jobId}`)
				if (!response.ok) {
					return
				}
				const data = await response.json()
				if (!active) {
					return
				}
				setProgressInfo(data)
			} catch {
				// ignore polling errors
			}
		}
		poll()
		const interval = setInterval(poll, 1000)
		return () => {
			active = false
			clearInterval(interval)
		}
	}, [isHeatmapProcessing, jobId])

	return(
		<div className="flex h-screen">
			<Sidebar />
			<div className="dark-bg flex flex-col w-full bg-black">
				<div className="flex flex-col justify-center items-center mx-auto mt-5">
					<div className="flex flex-col lg:flex-row gap-6 items-start">
						<div className="flex flex-col items-center">
							<VideoHomography
								source={videoSrc}
								points={points}
								onPointsChange={setPoints}
								onVideoMeta={setVideoMeta}
								ref={videoRef}
							/>
							{previewUrl ? (
								<div className="mt-3 w-[800px] max-w-full">
									<div
										className="h-12 rounded border border-slate-600"
										style={{
											backgroundImage: `url(${previewUrl})`,
											backgroundSize: "cover",
											backgroundPosition: "center",
										}}
									/>
									<p className="text-gray-400 text-xs mt-1 text-center">Preview ortografico na linha do tempo</p>
								</div>
							) : null}
							<p className="text-gray-300 text-sm mt-3 max-w-xl text-center">
								Clique 4 pontos no vídeo na ordem: canto superior esquerdo, superior direito, inferior direito, inferior esquerdo.
							</p>
							{pointsReordered ? (
								<p className="text-yellow-300 text-xs mt-2">Os pontos foram reordenados automaticamente para evitar distorcao.</p>
							) : null}
							{areaWarning ? <p className="text-yellow-300 text-xs mt-1">{areaWarning}</p> : null}
							<div className="flex flex-wrap justify-center gap-4 mt-4">
								<label className="text-gray-300 text-sm flex flex-col">
									<span className="mb-1">Tamanho do heatmap</span>
									<select
										className="bg-black border border-gray-600 rounded px-2 py-1"
										value={outputSize}
										onChange={(event) => setOutputSize(Number(event.target.value))}
									>
										<option value={300}>300x300</option>
										<option value={500}>500x500</option>
										<option value={800}>800x800</option>
									</select>
								</label>
								<label className="text-gray-300 text-sm flex flex-col">
									<span className="mb-1">Paleta</span>
									<select
										className="bg-black border border-gray-600 rounded px-2 py-1"
										value={palette}
										onChange={(event) => setPalette(event.target.value)}
									>
										<option value="red">Vermelho</option>
										<option value="inferno">Inferno</option>
										<option value="magma">Magma</option>
										<option value="viridis">Viridis</option>
										<option value="plasma">Plasma</option>
										<option value="turbo">Turbo</option>
									</select>
								</label>
								<label className="text-gray-300 text-sm flex flex-col">
									<span className="mb-1">Amostragem</span>
									<select
										className="bg-black border border-gray-600 rounded px-2 py-1"
										value={stride}
										onChange={(event) => setStride(Number(event.target.value))}
									>
										<option value={1}>Todos os frames</option>
										<option value={2}>1 a cada 2</option>
										<option value={3}>1 a cada 3</option>
										<option value={5}>1 a cada 5</option>
										<option value={8}>1 a cada 8</option>
										<option value={10}>1 a cada 10</option>
									</select>
								</label>
							</div>
							<button className="bg-blue-500 hover:bg-blue-700 text-white font-bold rounded mt-4">
						<label htmlFor="fileInput" className="flex px-5 py-2">
							Upload do Vídeo
							<Image
								alt="upload"
								className="ms-3 invert"
								src="/file.svg"
								width={16}
								height={16}
							/>
						</label>
					</button>
						<input id="fileInput" type="file" onChange={handleFile} style={{display:"none"}}>
						</input>
						<div className="flex flex-col items-center mt-4 gap-2">
							<button
								className="bg-slate-700 hover:bg-slate-600 text-white text-sm font-bold py-2 px-4 rounded disabled:opacity-60"
								onClick={handlePreview}
								disabled={!videoSrc || orderedPoints.length !== 4 || isPreviewLoading}
							>
								{isPreviewLoading ? "Gerando preview..." : "Atualizar preview"}
							</button>
							{previewError ? <p className="text-red-400 text-xs">{previewError}</p> : null}
						</div>
					</div>
						<div className="flex flex-col items-center min-w-[280px]">
							<p className="text-gray-300 text-sm mb-2">Preview homografia</p>
							{previewUrl ? (
								<Image
									className="border-2 border-slate-500 rounded"
									src={previewUrl}
									alt="Preview"
									width={280}
									height={280}
									unoptimized
									style={{width: "100%", height: "auto"}}
								/>
							) : (
								<div className="border-2 border-dashed border-slate-600 rounded w-[280px] h-[280px] flex items-center justify-center text-gray-500 text-xs">
									Sem preview ainda
								</div>
							)}
						</div>
					</div>
				</div>

				<div className="h-5 my-5 bg-red-950"></div>

				<div className="flex flex-col justify-center items-center mx-auto gap-3">
					<button
						className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded disabled:opacity-60"
						onClick={handleHeatmap}
						disabled={!videoFile || orderedPoints.length !== 4 || isHeatmapProcessing}
					>
						{isHeatmapProcessing ? "Processando..." : "Processar!"}
					</button>
					{isHeatmapProcessing ? (
						<div className="flex flex-col items-center text-gray-300 text-xs">
							<p>
								{progressInfo ? `Status: ${progressInfo.status}` : "Status: iniciando"}
							</p>
							<p>
								{progressInfo
									? `Progresso: ${progressInfo.percent}% (${progressInfo.processed}/${progressInfo.total || "?"})`
									: "Progresso: --"}
							</p>
						</div>
					) : null}
					<button
						className="text-blue-200 hover:text-blue-100 text-sm"
						onClick={() => setPoints([])}
						disabled={points.length === 0}
					>
						Limpar pontos
					</button>
					{error ? <p className="text-red-400 text-sm">{error}</p> : null}
				</div>
				{heatmapUrl ? (
					<div className="flex flex-col items-center mx-auto mt-6">
						<Image
							className="border-4 border-emerald-500 rounded-lg"
							src={heatmapUrl}
							alt="Heatmap"
							width={outputSize}
							height={outputSize}
							unoptimized
							style={{width: "100%", height: "auto", maxWidth: `${outputSize}px`}}
						/>
						<a
							className="mt-3 bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-2 px-4 rounded"
							href={heatmapUrl}
							download="heatmap.png"
						>
							Baixar heatmap
						</a>
					</div>
				) : null}
				{history.length > 0 ? (
					<div className="flex flex-col items-center mx-auto mt-6 w-full">
						<p className="text-gray-300 text-sm mb-3">Historico de resultados</p>
						<div className="flex flex-wrap justify-center gap-4">
							{history.map((item) => (
								<div key={item.id} className="bg-black border border-slate-700 rounded p-3 w-[220px]">
									<Image
										className="border border-slate-600 rounded"
										src={item.url}
										alt="Heatmap"
										width={200}
										height={200}
										unoptimized
										style={{width: "100%", height: "auto"}}
									/>
									<p className="text-gray-400 text-xs mt-2">{item.createdAt}</p>
									<p className="text-gray-400 text-xs">Paleta: {item.palette}</p>
									<p className="text-gray-400 text-xs">Saida: {item.outputSize}px</p>
									<p className="text-gray-400 text-xs">Stride: {item.stride}</p>
									<a
										className="mt-2 inline-block bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold py-1 px-2 rounded"
										href={item.url}
										download={`heatmap-${item.id}.png`}
									>
										Baixar
									</a>
								</div>
							))}
						</div>
					</div>
				) : null}
			</div>
		</div>
	)
}
