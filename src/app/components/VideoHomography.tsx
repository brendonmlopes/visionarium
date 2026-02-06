"use client"

import {forwardRef, useCallback, useEffect, useMemo, useRef, useState} from "react"
import type {PointerEvent, SyntheticEvent} from "react"

type Point = {x: number; y: number}

type VideoHomographyProps = {
	source: string | null
	points: Point[]
	onPointsChange: (points: Point[]) => void
	onVideoMeta: (meta: {width: number; height: number}) => void
	displayWidth?: number
	displayHeight?: number
}

function clamp(value: number, min: number, max: number) {
	return Math.min(max, Math.max(min, value))
}

const VideoHomography = forwardRef<HTMLVideoElement, VideoHomographyProps>(function VideoHomography(
	{
		source,
		points,
		onPointsChange,
		onVideoMeta,
		displayWidth = 800,
		displayHeight = 600,
	},
	ref,
) {
	const canvasRef = useRef<HTMLCanvasElement | null>(null)
	const [videoSize, setVideoSize] = useState<{width: number; height: number} | null>(null)
	const [dragIndex, setDragIndex] = useState<number | null>(null)

	const size = useMemo(() => {
		const width = videoSize?.width ?? displayWidth
		const height = videoSize?.height ?? displayHeight
		return {width, height}
	}, [videoSize, displayWidth, displayHeight])

	const toDisplay = useCallback(
		(point: Point) => {
			return {
				x: (point.x / size.width) * displayWidth,
				y: (point.y / size.height) * displayHeight,
			}
		},
		[size.width, size.height, displayWidth, displayHeight],
	)

	const toVideo = useCallback(
		(point: Point) => {
			return {
				x: (point.x / displayWidth) * size.width,
				y: (point.y / displayHeight) * size.height,
			}
		},
		[size.width, size.height, displayWidth, displayHeight],
	)

	const handleLoadedMetadata = (event: SyntheticEvent<HTMLVideoElement>) => {
		const video = event.currentTarget
		if (video.videoWidth && video.videoHeight) {
			const meta = {width: video.videoWidth, height: video.videoHeight}
			setVideoSize(meta)
			onVideoMeta(meta)
		}
	}

	const getPointerPosition = (event: PointerEvent<HTMLCanvasElement>) => {
		const canvas = canvasRef.current
		if (!canvas) {
			return {x: 0, y: 0}
		}
		const rect = canvas.getBoundingClientRect()
		return {
			x: clamp(event.clientX - rect.left, 0, rect.width),
			y: clamp(event.clientY - rect.top, 0, rect.height),
		}
	}

	const findClosestPoint = (pos: {x: number; y: number}) => {
		const threshold = 14
		for (let i = 0; i < points.length; i += 1) {
			const displayPoint = toDisplay(points[i])
			const dx = displayPoint.x - pos.x
			const dy = displayPoint.y - pos.y
			if (Math.hypot(dx, dy) <= threshold) {
				return i
			}
		}
		return null
	}

	const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
		if (!source) {
			return
		}
		const pos = getPointerPosition(event)
		const existingIndex = findClosestPoint(pos)
		if (existingIndex !== null) {
			setDragIndex(existingIndex)
			event.currentTarget.setPointerCapture(event.pointerId)
			return
		}
		if (points.length >= 4) {
			return
		}
		const nextPoints = [...points, toVideo(pos)]
		onPointsChange(nextPoints)
	}

	const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
		if (dragIndex === null) {
			return
		}
		const pos = getPointerPosition(event)
		const updated = [...points]
		updated[dragIndex] = toVideo(pos)
		onPointsChange(updated)
	}

	const handlePointerUp = (event: PointerEvent<HTMLCanvasElement>) => {
		if (dragIndex === null) {
			return
		}
		setDragIndex(null)
		event.currentTarget.releasePointerCapture(event.pointerId)
	}

	useEffect(() => {
		const canvas = canvasRef.current
		if (!canvas) {
			return
		}
		canvas.width = displayWidth
		canvas.height = displayHeight
		const context = canvas.getContext("2d")
		if (!context) {
			return
		}
		context.clearRect(0, 0, displayWidth, displayHeight)
		if (points.length === 0) {
			return
		}
		context.lineWidth = 2
		context.strokeStyle = "#22c55e"
		context.fillStyle = "#16a34a"
		context.font = "14px monospace"
		context.beginPath()
		points.forEach((point, index) => {
			const displayPoint = toDisplay(point)
			if (index === 0) {
				context.moveTo(displayPoint.x, displayPoint.y)
			} else {
				context.lineTo(displayPoint.x, displayPoint.y)
			}
		})
		if (points.length === 4) {
			const first = toDisplay(points[0])
			context.lineTo(first.x, first.y)
		}
		context.stroke()
		points.forEach((point, index) => {
			const displayPoint = toDisplay(point)
			context.beginPath()
			context.arc(displayPoint.x, displayPoint.y, 6, 0, Math.PI * 2)
			context.fill()
			context.fillStyle = "#e2e8f0"
			context.fillText(String(index + 1), displayPoint.x + 8, displayPoint.y - 8)
			context.fillStyle = "#16a34a"
		})
	}, [points, displayWidth, displayHeight, toDisplay])

	return (
		<div className="relative">
			<video
				ref={ref}
				className="border-4 border-blue-500 rounded-lg"
				width={displayWidth}
				height={displayHeight}
				src={source ?? undefined}
				autoPlay
				muted
				style={{objectFit: "cover"}}
				controls
				onLoadedMetadata={handleLoadedMetadata}
			/>
			<canvas
				ref={canvasRef}
				className="absolute inset-0 cursor-crosshair"
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerUp}
			/>
		</div>
	)
})

export default VideoHomography
