"""
Remuz - remove background music from your own videos and audio.

Run with the launcher for your system, or:  uv run app.py
Then open the address it prints (normally http://localhost:7860).
Everything runs on this computer. Files are never sent anywhere.
"""
import os
import queue
import shutil
import socket
import subprocess
import sys
import threading
import time
import uuid
import webbrowser

from flask import Flask, abort, jsonify, render_template, request, send_file

import separator

__version__ = "2.0.0"

HERE = os.path.dirname(os.path.abspath(__file__))
OUTPUTS = os.environ.get("REMUZ_OUTPUT", os.path.join(HERE, "output"))
CACHE = os.path.join(HERE, ".cache")          # uploads + previews, emptied on start
shutil.rmtree(CACHE, ignore_errors=True)
os.makedirs(CACHE, exist_ok=True)
os.makedirs(OUTPUTS, exist_ok=True)

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 8 * 1024 ** 3  # 8 GB

jobs = {}                 # id -> job dict
order = []                # ids in the order they were added
lock = threading.Lock()
work_queue = queue.Queue()


@app.before_request
def local_only():
    """Blocks other websites open in the same browser from using this local
    server (cross-site requests and DNS-rebinding)."""
    host = (request.host or "").split(":")[0]
    if host not in ("localhost", "127.0.0.1"):
        abort(403)
    origin = request.headers.get("Origin")
    if origin and origin.split("://")[-1].split(":")[0] not in ("localhost", "127.0.0.1"):
        abort(403)


def public(job):
    keys = ("id", "name", "status", "stage", "progress", "eta", "error_code",
            "error_detail", "is_video", "output_name", "duration")
    return {k: job.get(k) for k in keys}


def worker():
    """Processes one file at a time: the AI already uses all CPU/GPU power."""
    while True:
        job_id = work_queue.get()
        job = jobs.get(job_id)
        if not job or job["status"] != "queued":
            continue
        job["status"] = "running"

        def progress(stage, frac, eta=None):
            job["stage"] = stage
            job["progress"] = round(frac * 100)
            job["eta"] = round(eta) if eta is not None else None

        try:
            res = separator.process_file(
                job["path"], OUTPUTS, os.path.join(CACHE, job_id, "preview"),
                original_name=job["name"], quality=job["quality"],
                audio_format=job["format"], progress=progress,
                cancelled=lambda: job["cancel"])
            job.update(status="done", stage="done", progress=100, eta=None,
                       result=res, is_video=res["is_video"], duration=res["duration"],
                       output_name=os.path.basename(res["output"]))
        except separator.Cancelled:
            job.update(status="cancelled", stage="cancelled", eta=None)
        except separator.UserError as e:
            job.update(status="error", stage="error", error_code=e.code,
                       error_detail=e.detail, eta=None)
        except Exception as e:
            job.update(status="error", stage="error", error_code="failed",
                       error_detail=str(e)[-400:], eta=None)
        finally:
            try:
                os.remove(job["path"])
            except OSError:
                pass


@app.route("/")
def index():
    return render_template("index.html", device=separator.device_label(),
                           version=__version__)


@app.route("/api/jobs", methods=["GET"])
def list_jobs():
    with lock:
        return jsonify([public(jobs[i]) for i in order if i in jobs])


@app.route("/api/jobs", methods=["POST"])
def add_job():
    f = request.files.get("file")
    if not f or not f.filename:
        return jsonify(error="no_file"), 400
    job_id = uuid.uuid4().hex[:12]
    folder = os.path.join(CACHE, job_id)
    os.makedirs(folder, exist_ok=True)
    ext = os.path.splitext(f.filename)[1].lower()[:8]
    path = os.path.join(folder, "input" + ext)
    f.save(path)
    job = {"id": job_id, "name": os.path.basename(f.filename), "path": path,
           "quality": request.form.get("quality", "fast"),
           "format": request.form.get("format", "mp3"),
           "status": "queued", "stage": "waiting", "progress": 0, "cancel": False}
    with lock:
        jobs[job_id] = job
        order.append(job_id)
    work_queue.put(job_id)
    return jsonify(public(job))


@app.route("/api/jobs/<job_id>/cancel", methods=["POST"])
def cancel(job_id):
    job = jobs.get(job_id) or abort(404)
    job["cancel"] = True
    if job["status"] == "queued":
        job.update(status="cancelled", stage="cancelled")
    return jsonify(public(job))


@app.route("/api/jobs/clear", methods=["POST"])
def clear_finished():
    """Removes finished items from the list. Saved files stay in the output folder."""
    with lock:
        for i in list(order):
            if jobs[i]["status"] in ("done", "error", "cancelled"):
                shutil.rmtree(os.path.join(CACHE, i), ignore_errors=True)
                order.remove(i)
                jobs.pop(i, None)
    return jsonify(ok=True)


@app.route("/api/jobs/<job_id>/file/<kind>")
def get_file(job_id, kind):
    job = jobs.get(job_id)
    if not job or job["status"] != "done":
        abort(404)
    key = {"output": "output", "original": "preview_original",
           "voice": "preview_voice"}.get(kind) or abort(404)
    path = job["result"][key]
    if not os.path.exists(path):
        abort(404)
    return send_file(path, as_attachment=request.args.get("download") == "1",
                     download_name=os.path.basename(path), conditional=True)


@app.route("/api/open-folder", methods=["POST"])
def open_folder():
    try:
        if sys.platform.startswith("win"):
            os.startfile(OUTPUTS)  # noqa
        elif sys.platform == "darwin":
            subprocess.Popen(["open", OUTPUTS])
        else:
            subprocess.Popen(["xdg-open", OUTPUTS])
        return jsonify(ok=True)
    except Exception as e:
        return jsonify(ok=False, path=OUTPUTS, error=str(e)), 500


def free_port(preferred):
    for port in [preferred] + list(range(7861, 7900)):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("127.0.0.1", port))
                return port
            except OSError:
                continue
    raise SystemExit("No free port found between 7860 and 7900.")


if __name__ == "__main__":
    threading.Thread(target=worker, daemon=True).start()
    port = free_port(int(os.environ.get("PORT", 7860)))
    url = f"http://localhost:{port}"
    print(f"\n  Remuz {__version__} is running:  {url}\n"
          f"  AI runs on: {separator.device_label()}\n"
          f"  Cleaned files are saved in: {OUTPUTS}\n"
          f"  Keep this window open while you use it. Close it to stop.\n")
    if os.environ.get("REMUZ_NO_BROWSER") != "1":
        threading.Timer(1.5, lambda: webbrowser.open(url)).start()
    app.run(host="127.0.0.1", port=port, threaded=True)
