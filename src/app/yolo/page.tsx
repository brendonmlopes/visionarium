"use client"

import Sidebar from "!/Sidebar"
import Image from "next/image"
import VideoHomography from "!/VideoHomography"
import {useRef, useState} from "react"

type Point = {x: number; y: number}

type VideoMeta = {width: number; height: number}

export default function Yolo(){
	const [videoSrc, setVideoSrc] = useState<string | null>(null)
	const [points, setPoints] = useState<Point[]>([])
	const [videoMeta, setVideoMeta] = useState<VideoMeta | null>(null)
	const [opencvReady, setOpenCvReady] = useState(false)
	const [isProcessing, setIsProcessing] = useState(false)
	const [outputUrl, setOutputUrl] = useState<string | null>(null)
	const [error, setError] = useState<string | null>(null)
	const videoRef = useRef<HTMLVideoElement | null>(null)
	const openCvPromiseRef = useRef<Promise<void> | null>(null)
	
	const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0]
		if (!file) {
			return
		}
		if (outputUrl) {
			URL.revokeObjectURL(outputUrl)
		}
		const fileURL = URL.createObjectURL(file)
		setVideoSrc(fileURL)
		setOutputUrl(null)
		setPoints([])
		setError(null)
		setVideoMeta(null)
	}

	const loadOpenCv = () => {
		if (opencvReady) {
			return Promise.resolve()
		}
		if (openCvPromiseRef.current) {
			return openCvPromiseRef.current
		}
		openCvPromiseRef.current = new Promise((resolve, reject) => {
			const rejectWithReset = (error: Error) => {
				openCvPromiseRef.current = null
				reject(error)
			}
			const existing = document.querySelector("script[data-opencv]") as HTMLScriptElement | null
			if (existing) {
				const cv = (window as typeof window & {cv?: {onRuntimeInitialized?: () => void; Mat?: unknown}}).cv
				if (cv?.Mat) {
					setOpenCvReady(true)
					resolve()
					return
				}
				existing.addEventListener("load", () => {
					const loadedCv = (window as typeof window & {cv?: {onRuntimeInitialized?: () => void; Mat?: unknown}}).cv
					if (!loadedCv) {
						rejectWithReset(new Error("OpenCV não está disponível."))
						return
					}
					if (loadedCv.Mat) {
						setOpenCvReady(true)
						resolve()
						return
					}
					loadedCv.onRuntimeInitialized = () => {
						setOpenCvReady(true)
						resolve()
					}
				})
				existing.addEventListener("error", () => rejectWithReset(new Error("Falha ao carregar OpenCV.")))
				return
			}
			const script = document.createElement("script")
			script.src = "https://docs.opencv.org/4.x/opencv.js"
			script.async = true
			script.dataset.opencv = "true"
			script.onload = () => {
				const cv = (window as typeof window & {cv?: {onRuntimeInitialized?: () => void; Mat?: unknown}}).cv
				if (!cv) {
					rejectWithReset(new Error("OpenCV não está disponível."))
					return
				}
				if (cv.Mat) {
					setOpenCvReady(true)
					resolve()
					return
				}
				cv.onRuntimeInitialized = () => {
					setOpenCvReady(true)
					resolve()
				}
			}
			script.onerror = () => rejectWithReset(new Error("Falha ao carregar OpenCV."))
			document.body.appendChild(script)
		})
		return openCvPromiseRef.current
	}

	const getSupportedMimeType = () => {
		if (typeof MediaRecorder === "undefined") {
			return ""
		}
		const candidates = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"]
		for (const candidate of candidates) {
			if (MediaRecorder.isTypeSupported(candidate)) {
				return candidate
			}
		}
		return ""
	}

	const handleProcess = async () => {
		if (!videoRef.current || !videoMeta) {
			setError("Selecione um vídeo antes de processar.")
			return
		}
		if (points.length !== 4) {
			setError("Escolha exatamente 4 pontos no vídeo.")
			return
		}
		setError(null)
		setIsProcessing(true)
		let srcMat: any
		let dstMat: any
		let homography: any
		let stream: MediaStream | null = null
		let recorder: MediaRecorder | null = null
		let stopRequested = false
		let outputBlob: Blob | null = null
		try {
			await loadOpenCv()
			const video = videoRef.current
			if (!video) {
				throw new Error("Selecione um vídeo antes de processar.")
			}
			const {width, height} = videoMeta
			const inputCanvas = document.createElement("canvas")
			inputCanvas.width = width
			inputCanvas.height = height
			const inputContext = inputCanvas.getContext("2d", {willReadFrequently: true})
			const outputCanvas = document.createElement("canvas")
			outputCanvas.width = width
			outputCanvas.height = height
			if (!inputContext) {
				throw new Error("Não foi possível preparar os canvases para processamento.")
			}

			const cv = (window as typeof window & {cv?: typeof window}).cv as unknown as {
				matFromArray: (rows: number, cols: number, type: number, array: number[]) => any
				getPerspectiveTransform: (src: any, dst: any) => any
				warpPerspective: (src: any, dst: any, m: any, size: any) => void
				imread: (canvas: HTMLCanvasElement) => any
				imshow: (canvas: HTMLCanvasElement, mat: any) => void
				Mat: new () => any
				Size: new (width: number, height: number) => any
				CV_32FC2: number
			}

			if (!cv) {
				throw new Error("OpenCV não está disponível.")
			}

			const srcPoints = points.flatMap((point) => [point.x, point.y])
			const dstPoints = [0, 0, width, 0, width, height, 0, height]
			srcMat = cv.matFromArray(4, 1, cv.CV_32FC2, srcPoints)
			dstMat = cv.matFromArray(4, 1, cv.CV_32FC2, dstPoints)
			homography = cv.getPerspectiveTransform(srcMat, dstMat)

			stream = outputCanvas.captureStream(30)
			const mimeType = getSupportedMimeType()
			if (!mimeType && typeof MediaRecorder === "undefined") {
				throw new Error("MediaRecorder não é suportado neste navegador.")
			}
			recorder = new MediaRecorder(stream, mimeType ? {mimeType} : undefined)
			const chunks: Blob[] = []
			const stopped = new Promise<Blob>((resolve, reject) => {
				recorder!.ondataavailable = (event) => {
					if (event.data.size > 0) {
						chunks.push(event.data)
					}
				}
				recorder!.onerror = () => {
					reject(new Error("Falha ao gravar o vídeo."))
				}
				recorder!.onstop = () => {
					resolve(new Blob(chunks, {type: mimeType || "video/webm"}))
				}
			})

			const stopRecording = () => {
				if (!recorder || recorder.state === "inactive") {
					return
				}
				recorder.stop()
			}

			const processFrame = () => {
				if (stopRequested || video.ended) {
					stopRecording()
					return
				}
				try {
					inputContext.drawImage(video, 0, 0, width, height)
					const frame = cv.imread(inputCanvas)
					const warped = new cv.Mat()
					cv.warpPerspective(frame, warped, homography, new cv.Size(width, height))
					cv.imshow(outputCanvas, warped)
					frame.delete()
					warped.delete()
				} catch (err) {
					stopRequested = true
					stopRecording()
					return
				}
				if ("requestVideoFrameCallback" in video) {
					;(video as HTMLVideoElement & {requestVideoFrameCallback: (cb: () => void) => void}).requestVideoFrameCallback(
						processFrame,
					)
				} else {
					requestAnimationFrame(processFrame)
				}
			}

			video.currentTime = 0
			await video.play()
			recorder.start()
			video.onended = () => {
				stopRecording()
			}
			processFrame()
			outputBlob = await stopped
			if (outputBlob.size === 0) {
				throw new Error("Nada foi gravado. Tente novamente em outro navegador.")
			}
			if (outputUrl) {
				URL.revokeObjectURL(outputUrl)
			}
			const url = URL.createObjectURL(outputBlob)
			setOutputUrl(url)
		} catch (err) {
			const message = err instanceof Error ? err.message : "Falha ao processar o vídeo."
			setError(message)
		} finally {
			srcMat?.delete?.()
			dstMat?.delete?.()
			homography?.delete?.()
			stream?.getTracks().forEach((track) => track.stop())
			if (videoRef.current) {
				videoRef.current.pause()
				videoRef.current.onended = null
			}
			setIsProcessing(false)
		}
	}

	return(
		<div className="flex h-screen">
			<Sidebar />
			<div className="dark-bg flex flex-col w-full bg-black">
				<div className="flex flex-col justify-center items-center mx-auto mt-5">
					<VideoHomography
						source={videoSrc}
						points={points}
						onPointsChange={setPoints}
						onVideoMeta={setVideoMeta}
						ref={videoRef}
					/>
					<p className="text-gray-300 text-sm mt-3 max-w-xl text-center">
						Clique 4 pontos no vídeo na ordem: canto superior esquerdo, superior direito, inferior direito, inferior esquerdo.
					</p>
					<button className="bg-blue-500 hover:bg-blue-700 text-white font-bold rounded">
						<label htmlFor="fileInput" className="flex px-5 py-2">
							Upload do Vídeo
							<Image
								alt="upload"
								className="ms-3 invert"
								src="/file.svg"
								width={20}
								height={20}
								style={{width: "auto", height: "auto"}}
							/>
						</label>
					</button>
						<input id="fileInput" type="file" onChange={handleFile} style={{display:"none"}}>
						</input>
				</div>

				<div className="h-5 my-5 bg-red-950"></div>

				<div className="flex flex-col justify-center items-center mx-auto gap-3">
					<button
						className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded disabled:opacity-60"
						onClick={handleProcess}
						disabled={!videoSrc || points.length !== 4 || isProcessing}
					>
						{isProcessing ? "Processando..." : "Processar!"}
					</button>
					<button
						className="text-blue-200 hover:text-blue-100 text-sm"
						onClick={() => setPoints([])}
						disabled={points.length === 0}
					>
						Limpar pontos
					</button>
					{error ? <p className="text-red-400 text-sm">{error}</p> : null}
				</div>
				{outputUrl ? (
					<div className="flex flex-col items-center mx-auto mt-6">
						<video className="border-4 border-emerald-500 rounded-lg" src={outputUrl} controls />
						<a
							className="mt-3 bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-2 px-4 rounded"
							href={outputUrl}
							download="homography.webm"
						>
							Baixar vídeo
						</a>
					</div>
				) : null}
			</div>
		</div>
	)
}
