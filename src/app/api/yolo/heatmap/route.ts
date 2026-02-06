import {promises as fs} from "fs"
import path from "path"
import {spawn} from "child_process"
import crypto from "crypto"

export const runtime = "nodejs"

const runPython = (args: string[], cwd: string, timeoutMs: number) => {
	return new Promise<{stdout: string; stderr: string}>((resolve, reject) => {
		const child = spawn("python3", args, {cwd})
		let stdout = ""
		let stderr = ""
		const timeout = setTimeout(() => {
			child.kill("SIGKILL")
			reject(new Error("Processamento excedeu o tempo limite no servidor."))
		}, timeoutMs)
		child.stdout.on("data", (chunk) => {
			stdout += chunk.toString()
		})
		child.stderr.on("data", (chunk) => {
			stderr += chunk.toString()
		})
		child.on("error", (error) => {
			clearTimeout(timeout)
			reject(error)
		})
		child.on("close", (code) => {
			clearTimeout(timeout)
			if (code === 0) {
				resolve({stdout, stderr})
				return
			}
			reject(new Error(stderr || stdout || `Python process exited with code ${code}`))
		})
	})
}

export async function POST(request: Request) {
	let progressPath: string | null = null
	try {
		const startedAt = Date.now()
		const formData = await request.formData()
		const file = formData.get("video")
		const points = formData.get("points")
		const width = formData.get("width")
		const height = formData.get("height")
		const outputSize = formData.get("outputSize")
		const palette = formData.get("palette")
		const stride = formData.get("stride")
		const jobId = formData.get("jobId")

		if (!(file instanceof File)) {
			return new Response("Arquivo de vídeo inválido.", {status: 400})
		}
		if (typeof points !== "string") {
			return new Response("Pontos inválidos.", {status: 400})
		}
		if (typeof width !== "string" || typeof height !== "string") {
			return new Response("Dimensões inválidas.", {status: 400})
		}
		if (outputSize && typeof outputSize !== "string") {
			return new Response("Tamanho de saída inválido.", {status: 400})
		}
		if (palette && typeof palette !== "string") {
			return new Response("Paleta inválida.", {status: 400})
		}
		if (stride && typeof stride !== "string") {
			return new Response("Amostragem inválida.", {status: 400})
		}
		if (jobId && typeof jobId !== "string") {
			return new Response("Job inválido.", {status: 400})
		}

		const buffer = Buffer.from(await file.arrayBuffer())
		const tempDir = path.join(process.cwd(), ".tmp")
		await fs.mkdir(tempDir, {recursive: true})
		const job = jobId || crypto.randomUUID()
		progressPath = path.join(tempDir, `progress-${job}.json`)
		const cacheKey = crypto
			.createHash("sha256")
			.update(buffer)
			.update(points)
			.update(width)
			.update(height)
			.update(outputSize ?? "")
			.update(palette ?? "")
			.update(stride ?? "")
			.digest("hex")
		const cachedPath = path.join(tempDir, `heatmap-${cacheKey}.png`)
		const cachedExists = await fs
			.access(cachedPath)
			.then(() => true)
			.catch(() => false)
		if (cachedExists) {
			await fs.writeFile(
				progressPath,
				JSON.stringify({status: "cached", percent: 100, processed: 0, total: 0}),
			)
			const cachedOutput = await fs.readFile(cachedPath)
			return new Response(new Uint8Array(cachedOutput), {
				status: 200,
				headers: {
					"Content-Type": "image/png",
					"Content-Length": String(cachedOutput.length),
					"X-Job-Id": job,
					"X-Cache": "HIT",
				},
			})
		}

		const inputPath = path.join(tempDir, `input-${job}.mp4`)
		const outputPath = path.join(tempDir, `heatmap-${job}.png`)
		await fs.writeFile(inputPath, buffer)
		console.log("[heatmap] Upload recebido", {
			size: buffer.length,
			inputPath,
			width,
			height,
			outputSize,
			palette,
			stride,
			job,
		})

		const scriptPath = path.join(process.cwd(), "scripts", "yolo_heatmap.py")
		const modelPath = path.join(process.cwd(), "public", "engines", "yolo", "yolov8n.pt")
		const args = [
			scriptPath,
			"--input",
			inputPath,
			"--output",
			outputPath,
			"--points",
			points,
			"--width",
			width,
			"--height",
			height,
			"--model",
			modelPath,
			"--progress",
			progressPath,
		]
		if (outputSize) {
			args.push("--output-size", outputSize)
		}
		if (palette) {
			args.push("--palette", palette)
		}
		if (stride) {
			args.push("--stride", stride)
		}
		const {stdout, stderr} = await runPython(
			[
				...args,
			],
			process.cwd(),
			10 * 60 * 1000,
		)
		if (stdout.trim()) {
			console.log("[heatmap] Python stdout", stdout.trim())
		}
		if (stderr.trim()) {
			console.warn("[heatmap] Python stderr", stderr.trim())
		}

		const output = await fs.readFile(outputPath)
		await fs.writeFile(cachedPath, output).catch(() => undefined)
		await fs.unlink(inputPath).catch(() => undefined)
		await fs.unlink(outputPath).catch(() => undefined)

		console.log("[heatmap] Concluido", {durationMs: Date.now() - startedAt})
		return new Response(new Uint8Array(output), {
			status: 200,
			headers: {
				"Content-Type": "image/png",
				"Content-Length": String(output.length),
				"X-Job-Id": job,
				"X-Cache": "MISS",
			},
		})
	} catch (error) {
		const message = error instanceof Error ? error.message : "Erro ao gerar heatmap."
		if (progressPath) {
			await fs
				.writeFile(progressPath, JSON.stringify({status: "failed", percent: 0, processed: 0, total: 0, note: message}))
				.catch(() => undefined)
		}
		console.error("[heatmap] Falha", message)
		return new Response(message, {status: 500})
	}
}
