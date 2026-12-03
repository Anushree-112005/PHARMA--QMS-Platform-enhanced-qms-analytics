import httpx
import numpy as np
from typing import List, Optional
from backend.app.core.config import settings

class EmbeddingService:
    """
    Ollama-backed Dense Vector Embedding Service using nomic-embed-text (768 dimensions).
    Features:
    - 8,192 token context window
    - Vectorized NumPy cosine similarity
    - Batch embedding computation for document ingestion
    """
    def __init__(self, model_name: str = "nomic-embed-text"):
        self.model_name = model_name
        self.base_url = settings.OLLAMA_API_BASE.replace("/api", "") if "/api" in settings.OLLAMA_API_BASE else settings.OLLAMA_API_BASE
        if not self.base_url.endswith("/api"):
            self.api_url = f"{self.base_url}/api/embed"
        else:
            self.api_url = f"{self.base_url}/embed"

    async def get_embedding(self, text: str) -> Optional[List[float]]:
        """Generate a single 768-dim float vector for the given text."""
        if not text or not text.strip():
            return None
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                res = await client.post(self.api_url, json={
                    "model": self.model_name,
                    "input": text.strip()
                })
                if res.status_code == 200:
                    data = res.json()
                    embeddings = data.get("embeddings", [])
                    if embeddings and len(embeddings) > 0:
                        return embeddings[0]
        except Exception:
            pass
        return None

    async def get_embeddings_batch(self, texts: List[str]) -> List[Optional[List[float]]]:
        """Generate embeddings for a list of text chunks."""
        results: List[Optional[List[float]]] = []
        if not texts:
            return results
            
        try:
            async with httpx.AsyncClient(timeout=45.0) as client:
                res = await client.post(self.api_url, json={
                    "model": self.model_name,
                    "input": [t.strip() for t in texts]
                })
                if res.status_code == 200:
                    data = res.json()
                    embeddings = data.get("embeddings", [])
                    if len(embeddings) == len(texts):
                        return embeddings
        except Exception:
            pass
            
        # Fallback to sequential calls if batch call is unhandled
        for t in texts:
            emb = await self.get_embedding(t)
            results.append(emb)
        return results

    @staticmethod
    def cosine_similarity(vec_a: List[float], vec_b: List[float]) -> float:
        """Compute cosine similarity between two float vectors."""
        if not vec_a or not vec_b or len(vec_a) != len(vec_b):
            return 0.0
        a = np.array(vec_a, dtype=np.float32)
        b = np.array(vec_b, dtype=np.float32)
        norm_a = np.linalg.norm(a)
        norm_b = np.linalg.norm(b)
        if norm_a == 0.0 or norm_b == 0.0:
            return 0.0
        return float(np.dot(a, b) / (norm_a * norm_b))

embedding_service = EmbeddingService()
