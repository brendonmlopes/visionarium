import {promises as fs} from "fs"
import path from "path"

export const runtime = "nodejs"

export async function GET(request: Request) {
	const {searchParams} = new URL(request.url)
	const id = searchParams.get("id")
	if (!id) {
		return new Response(JSON.stringify({status: "missing"}), {
			status: 400,
			headers: {"Content-Type": "application/json"},
		})
	}
	const progressPath = path.join(process.cwd(), ".tmp", `progress-${id}.json`)
	try {
		const data = await fs.readFile(progressPath, "utf-8")
		return new Response(data, {
			status: 200,
			headers: {"Content-Type": "application/json"},
		})
	} catch {
		return new Response(JSON.stringify({status: "missing"}), {
			status: 200,
			headers: {"Content-Type": "application/json"},
		})
	}
}
