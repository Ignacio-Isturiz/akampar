from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import db

app = FastAPI(title="AKAMPAR API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",  # web (Vite dev)
        "https://localhost",  # app Android (Capacitor)
        "capacitor://localhost",  # app iOS (Capacitor)
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "database": "ok" if db.ping() else "error"}
