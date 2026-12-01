from pathlib import Path
import socket
import threading
import time
import webbrowser

import uvicorn
from fastapi.staticfiles import StaticFiles

from main import app

frontend = Path(__file__).resolve().parents[1] / "frontend" / "dist"
app.mount("/", StaticFiles(directory=frontend, html=True), name="frontend")


def open_when_ready(server, url):
    while not server.started and not server.should_exit:
        time.sleep(0.1)
    if server.started:
        webbrowser.open(url)


if __name__ == "__main__":
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        port = listener.getsockname()[1]
        url = f"http://127.0.0.1:{port}/"
        server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=port))
        print(f"Fashion Loft preview: {url}", flush=True)
        threading.Thread(target=open_when_ready, args=(server, url), daemon=True).start()
        server.run(sockets=[listener])
