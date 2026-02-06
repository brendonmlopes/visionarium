import argparse
import json
import os

import cv2  # type: ignore[import-not-found]
import numpy as np
from ultralytics import YOLO  # type: ignore[import-not-found]


def parse_args():
	parser = argparse.ArgumentParser()
	parser.add_argument("--input", required=True)
	parser.add_argument("--output", required=True)
	parser.add_argument("--points", required=True)
	parser.add_argument("--width", type=int, required=True)
	parser.add_argument("--height", type=int, required=True)
	parser.add_argument("--model", required=True)
	parser.add_argument("--output-size", type=int, default=500)
	parser.add_argument("--palette", default="red")
	parser.add_argument("--stride", type=int, default=1)
	parser.add_argument("--progress", required=True)
	parser.add_argument("--conf", type=float, default=0.3)
	parser.add_argument("--device", default="cpu")
	return parser.parse_args()


def write_progress(path, status, processed, total, note=None):
	payload = {
		"status": status,
		"processed": int(processed),
		"total": int(total),
		"percent": 0 if total == 0 else int(min(100, (processed / total) * 100)),
	}
	if note:
		payload["note"] = note
	with open(path, "w", encoding="utf-8") as handle:
		handle.write(json.dumps(payload))


def main():
	args = parse_args()
	if not os.path.exists(args.input):
		raise FileNotFoundError(f"Input video not found: {args.input}")
	if not os.path.exists(args.model):
		raise FileNotFoundError(f"Model not found: {args.model}")

	points = json.loads(args.points)
	if not isinstance(points, list) or len(points) != 4:
		raise ValueError("Expected 4 points for homography")
	grid_size = 100
	output_size = max(10, int(args.output_size))
	stride = max(1, int(args.stride))

	src = np.array([[p["x"], p["y"]] for p in points], dtype=np.float32)
	dst = np.array(
		[
			[0, 0],
			[grid_size - 1, 0],
			[grid_size - 1, grid_size - 1],
			[0, grid_size - 1],
		],
		dtype=np.float32,
	)

	h = cv2.getPerspectiveTransform(src, dst)
	model = YOLO(args.model)

	cap = cv2.VideoCapture(args.input)
	if not cap.isOpened():
		raise RuntimeError(f"Could not open video: {args.input}")

	heatmap = np.zeros((grid_size, grid_size), dtype=np.float32)
	frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
	if frame_count > 0:
		total = int(np.ceil(frame_count / stride))
	else:
		total = 0
	processed = 0
	write_progress(args.progress, "running", processed, total)

	frame_index = 0
	while True:
		ret, frame = cap.read()
		if not ret:
			break
		frame_index += 1
		if frame_index % stride != 0:
			continue
		processed += 1
		if processed == 1 or processed % 10 == 0:
			write_progress(args.progress, "running", processed, total)
		results = model(frame, conf=args.conf, device=args.device)
		for result in results:
			boxes = result.boxes
			if boxes is None:
				continue
			xyxy = boxes.xyxy.cpu().numpy() if hasattr(boxes.xyxy, "cpu") else np.array(boxes.xyxy)
			classes = boxes.cls.cpu().numpy() if hasattr(boxes.cls, "cpu") else np.array(boxes.cls)
			for box, cls in zip(xyxy, classes):
				if int(cls) != 0:
					continue
				x1, y1, x2, y2 = map(float, box)
				foot = np.array([[[ (x1 + x2) / 2.0, y2 ]]], dtype=np.float32)
				projected = cv2.perspectiveTransform(foot, h)[0][0]
				px, py = int(round(projected[0])), int(round(projected[1]))
				if 0 <= px < grid_size and 0 <= py < grid_size:
					heatmap[py, px] += 1.0

	cap.release()
	write_progress(args.progress, "rendering", processed, total)

	max_value = float(np.max(heatmap))
	if max_value == 0.0:
		normalized = heatmap
	else:
		normalized = heatmap / max_value

	image = np.uint8(normalized * 255.0)
	palette = args.palette.lower().strip()
	if palette == "red":
		colored = np.zeros((grid_size, grid_size, 3), dtype=np.uint8)
		colored[:, :, 2] = image
	else:
		colormaps = {
			"inferno": cv2.COLORMAP_INFERNO,
			"magma": cv2.COLORMAP_MAGMA,
			"viridis": cv2.COLORMAP_VIRIDIS,
			"plasma": cv2.COLORMAP_PLASMA,
			"turbo": cv2.COLORMAP_TURBO,
		}
		colored = cv2.applyColorMap(image, colormaps.get(palette, cv2.COLORMAP_INFERNO))
	colored = cv2.resize(colored, (output_size, output_size), interpolation=cv2.INTER_NEAREST)
	cv2.imwrite(args.output, colored)
	write_progress(args.progress, "done", processed, total)


if __name__ == "__main__":
	main()
