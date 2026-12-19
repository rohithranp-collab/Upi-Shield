"""
Vercel Python Serverless Function entrypoint for UPI Shield.

Routes all /api/* requests to the FastAPI application defined in backend/main.py.
"""

from backend.main import app
